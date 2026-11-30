import { GEMINI_MODELS, GeminiCloudProvider } from './geminiProvider.ts';
import type { AiSpeechAndTranslationProvider } from './types.ts';

/**
 * Modular Provider Registry
 *
 * Cloud providers (currently Gemini) can be swapped or augmented with other
 * hospital-approved endpoints without changing route handlers or UI components.
 * Local offline models are honestly reported as unavailable until local ASR/NMT
 * runtimes (e.g. Whisper/IndicConformer + IndicTrans2) are installed.
 */
const cloudProvider: AiSpeechAndTranslationProvider = new GeminiCloudProvider();

export function getActiveCloudProvider(): AiSpeechAndTranslationProvider {
  return cloudProvider;
}

export function getProviderHealthSnapshot() {
  const configured = cloudProvider.isConfigured();
  return {
    reachable: true,
    geminiConfigured: configured,
    cloudProviderName: cloudProvider.name,
    models: { ...GEMINI_MODELS },
    offlineProviders: {
      sttInstalled: false,
      translationInstalled: false,
      ttsInstalled: false,
      note: 'No local offline speech recognition or translation model pack is bundled on the server. Offline mode queues transcripts locally until connectivity returns or an on-device model is installed.',
    },
  };
}
