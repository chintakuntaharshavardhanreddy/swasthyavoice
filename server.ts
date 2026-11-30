import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { isValidLanguageCode } from './src/data/languages.ts';
import { getActiveCloudProvider, getProviderHealthSnapshot } from './server/providers/registry.ts';
import type { SpeakerRole } from './src/types/consultation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/wav',
  'audio/mp3',
  'audio/mpeg',
  'audio/mp4',
  'audio/ogg',
  'audio/x-m4a',
]);

const MAX_TEXT_LENGTH = 4000;
const MAX_AUDIO_BASE64_LENGTH = 14 * 1024 * 1024; // ~10MB audio ceiling

function isValidSpeakerRole(role: unknown): role is SpeakerRole {
  return role === 'patient' || role === 'doctor';
}

function classifyProviderError(err: unknown): { status: number; errorCode: string; message: string } {
  const raw = err instanceof Error ? err.message : String(err);

  if (raw.includes('API_KEY_NOT_CONFIGURED')) {
    return {
      status: 503,
      errorCode: 'API_KEY_NOT_CONFIGURED',
      message:
        'Gemini API key is not configured on the server. Switch to Demo Mode to explore full Telugu-English consultations, or configure GEMINI_API_KEY in server secrets.',
    };
  }

  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      errorCode: 'API_KEY_INVALID',
      message:
        'The configured Gemini API key was rejected by the upstream service. Verify GEMINI_API_KEY in Settings > Secrets, or switch to Demo Mode.',
    };
  }

  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      errorCode: 'RATE_LIMITED',
      message:
        'Upstream AI quota or rate limit was reached. Please wait a moment and retry, or switch to Demo Mode.',
    };
  }

  if (raw.includes('TTS_EMPTY_AUDIO')) {
    return {
      status: 502,
      errorCode: 'TTS_EMPTY_AUDIO',
      message: 'Speech synthesis did not return audio data. Browser speech fallback can be used instead.',
    };
  }

  return {
    status: 502,
    errorCode: 'UPSTREAM_AI_ERROR',
    message:
      'Could not complete the cloud AI request right now. Your transcript is preserved locally — please retry or use manual confirmation.',
  };
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '16mb' }));

  // Health & Provider Capabilities
  app.get('/api/health', (_req, res) => {
    res.json(getProviderHealthSnapshot());
  });

  // 1. Speech-to-Text Transcription (Server-Side Cloud)
  app.post('/api/ai/transcribe', async (req, res) => {
    const provider = getActiveCloudProvider();
    if (!provider.isConfigured()) {
      const classified = classifyProviderError(new Error('API_KEY_NOT_CONFIGURED'));
      res.status(classified.status).json(classified);
      return;
    }

    const { audioBase64, mimeType, expectedLanguage, speakerRole } = req.body ?? {};
    const normalizedMime = typeof mimeType === 'string' ? mimeType.split(';')[0].trim().toLowerCase() : '';

    if (
      typeof audioBase64 !== 'string' ||
      audioBase64.length === 0 ||
      audioBase64.length > MAX_AUDIO_BASE64_LENGTH
    ) {
      res.status(400).json({
        errorCode: 'INVALID_AUDIO_PAYLOAD',
        message: 'Audio recording is empty or exceeds the maximum upload size.',
      });
      return;
    }

    if (!ALLOWED_AUDIO_MIMES.has(normalizedMime)) {
      res.status(400).json({
        errorCode: 'UNSUPPORTED_AUDIO_FORMAT',
        message: `Unsupported audio format "${normalizedMime || 'unknown'}".`,
      });
      return;
    }

    if (!isValidLanguageCode(expectedLanguage) || !isValidSpeakerRole(speakerRole)) {
      res.status(400).json({
        errorCode: 'INVALID_PARAMETERS',
        message: 'Valid expectedLanguage and speakerRole are required.',
      });
      return;
    }

    try {
      const result = await provider.transcribe({
        audioBase64,
        mimeType: normalizedMime,
        expectedLanguage,
        speakerRole,
      });
      res.json(result);
    } catch (err) {
      const classified = classifyProviderError(err);
      res.status(classified.status).json(classified);
    }
  });

  // 2. Medical Bilingual Translation + Verification Highlights
  app.post('/api/ai/translate', async (req, res) => {
    const provider = getActiveCloudProvider();
    if (!provider.isConfigured()) {
      const classified = classifyProviderError(new Error('API_KEY_NOT_CONFIGURED'));
      res.status(classified.status).json(classified);
      return;
    }

    const { text, sourceLanguage, targetLanguage, speakerRole, conversationContext } = req.body ?? {};

    if (typeof text !== 'string' || text.trim().length === 0 || text.length > MAX_TEXT_LENGTH) {
      res.status(400).json({
        errorCode: 'INVALID_TEXT',
        message: 'A non-empty message under 4000 characters is required for translation.',
      });
      return;
    }

    if (
      !isValidLanguageCode(sourceLanguage) ||
      !isValidLanguageCode(targetLanguage) ||
      !isValidSpeakerRole(speakerRole)
    ) {
      res.status(400).json({
        errorCode: 'INVALID_PARAMETERS',
        message: 'Valid sourceLanguage, targetLanguage, and speakerRole are required.',
      });
      return;
    }

    const safeContext = Array.isArray(conversationContext)
      ? conversationContext
          .slice(-8)
          .filter(
            (item) =>
              item &&
              isValidSpeakerRole(item.role) &&
              typeof item.originalText === 'string' &&
              typeof item.translatedText === 'string',
          )
          .map((item) => ({
            role: item.role as SpeakerRole,
            originalText: item.originalText.slice(0, 600),
            translatedText: item.translatedText.slice(0, 600),
          }))
      : [];

    try {
      const result = await provider.translate({
        text: text.trim(),
        sourceLanguage,
        targetLanguage,
        speakerRole,
        conversationContext: safeContext,
      });
      res.json(result);
    } catch (err) {
      const classified = classifyProviderError(err);
      res.status(classified.status).json(classified);
    }
  });

  // 3. Text-to-Speech Playback Generation
  app.post('/api/ai/tts', async (req, res) => {
    const provider = getActiveCloudProvider();
    if (!provider.isConfigured()) {
      const classified = classifyProviderError(new Error('API_KEY_NOT_CONFIGURED'));
      res.status(classified.status).json(classified);
      return;
    }

    const { text, language, speakerRole } = req.body ?? {};

    if (typeof text !== 'string' || text.trim().length === 0 || text.length > 2000) {
      res.status(400).json({
        errorCode: 'INVALID_TEXT',
        message: 'Text for speech synthesis must be between 1 and 2000 characters.',
      });
      return;
    }

    if (!isValidLanguageCode(language) || !isValidSpeakerRole(speakerRole)) {
      res.status(400).json({
        errorCode: 'INVALID_PARAMETERS',
        message: 'Valid language and speakerRole are required.',
      });
      return;
    }

    try {
      const result = await provider.synthesizeSpeech({
        text: text.trim(),
        language,
        speakerRole,
      });
      res.json(result);
    } catch (err) {
      const classified = classifyProviderError(err);
      res.status(classified.status).json(classified);
    }
  });

  // 4. Structured Clinical Consultation Summary (No Diagnosis / No Prescriptions)
  app.post('/api/ai/summary', async (req, res) => {
    const provider = getActiveCloudProvider();
    if (!provider.isConfigured()) {
      const classified = classifyProviderError(new Error('API_KEY_NOT_CONFIGURED'));
      res.status(classified.status).json(classified);
      return;
    }

    const { patientLanguage, doctorLanguage, mode, messages } = req.body ?? {};

    if (!isValidLanguageCode(patientLanguage) || !isValidLanguageCode(doctorLanguage)) {
      res.status(400).json({
        errorCode: 'INVALID_PARAMETERS',
        message: 'Valid patientLanguage and doctorLanguage are required.',
      });
      return;
    }

    const safeMode = mode === 'face-to-face' ? 'face-to-face' : 'online';
    const safeMessages = Array.isArray(messages)
      ? messages
          .slice(0, 120)
          .filter(
            (m) =>
              m &&
              isValidSpeakerRole(m.role) &&
              typeof m.originalText === 'string' &&
              typeof m.translatedText === 'string',
          )
          .map((m) => ({
            role: m.role as SpeakerRole,
            originalText: m.originalText.slice(0, 1000),
            translatedText: m.translatedText.slice(0, 1000),
            timestamp: typeof m.timestamp === 'string' ? m.timestamp : new Date().toISOString(),
          }))
      : [];

    if (safeMessages.length === 0) {
      res.status(400).json({
        errorCode: 'NO_MESSAGES',
        message: 'At least one confirmed conversation message is needed to generate a summary.',
      });
      return;
    }

    try {
      const result = await provider.generateSummary({
        patientLanguage,
        doctorLanguage,
        mode: safeMode,
        messages: safeMessages,
      });
      res.json(result);
    } catch (err) {
      const classified = classifyProviderError(err);
      res.status(classified.status).json(classified);
    }
  });

  // Vite dev middleware or production static assets
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({
          errorCode: 'NOT_FOUND',
          message: 'Requested API endpoint does not exist.',
        });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    const health = getProviderHealthSnapshot();
    console.log(
      `[SwasthyaVoice] Server listening on http://0.0.0.0:${port} | Gemini cloud configured: ${health.geminiConfigured}`,
    );
  });
}

startServer().catch((error) => {
  console.error('[SwasthyaVoice] Fatal startup error:', error);
  process.exit(1);
});
