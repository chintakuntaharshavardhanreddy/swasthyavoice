import {
  DEMO_DOCTOR_SAMPLES,
  DEMO_PATIENT_SAMPLES,
} from '../data/demoScenarios.ts';
import { LANGUAGE_MAP } from '../data/languages.ts';
import type {
  ConfidenceLevel,
  ConsultationMessage,
  ConsultationSummary,
  LanguageCode,
  MedicalHighlight,
  MessageProviderTag,
  ProcessingMode,
  ServerHealthStatus,
  SpeakerRole,
} from '../types/consultation.ts';
import {
  detectCodeMixing,
  extractLocalMedicalHighlights,
  mergeMedicalHighlights,
} from '../utils/medicalSafety.ts';
import {
  getBrowserVoiceAvailability,
  playBase64WavAudio,
  speakWithBrowserSynthesis,
} from './audioService.ts';

export class ServiceApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 500) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export interface TranslationOutcome {
  translatedText: string;
  backTranslation: string;
  confidence: ConfidenceLevel;
  isCodeMixed: boolean;
  uncertaintyNotes: string[];
  medicalHighlights: MedicalHighlight[];
  providerUsed: MessageProviderTag;
}

export interface TranscriptionOutcome {
  transcript: string;
  confidence: ConfidenceLevel;
  isCodeMixed: boolean;
  warnings: string[];
  providerUsed: MessageProviderTag;
}

export interface OfflineProviderRegistryStatus {
  sttModelInstalled: boolean;
  translationModelInstalled: boolean;
  ttsBrowserSupported: boolean;
  teluguBrowserVoiceInstalled: boolean;
  architectureNote: string;
}

export function getLocalOfflineProviderStatus(): OfflineProviderRegistryStatus {
  const teVoices = getBrowserVoiceAvailability('te');
  return {
    sttModelInstalled: false,
    translationModelInstalled: false,
    ttsBrowserSupported: teVoices.supported,
    teluguBrowserVoiceInstalled: teVoices.hasMatchingLanguageVoice,
    architectureNote:
      'Replaceable local adapters (LocalSpeechRecognitionAdapter, LocalTranslationAdapter, LocalTtsAdapter) are wired for future on-device Whisper/IndicConformer + IndicTrans2 model packs. Currently no local ASR/NMT pack is installed.',
  };
}

export async function fetchServerHealth(): Promise<ServerHealthStatus> {
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as ServerHealthStatus;
  } catch {
    return {
      reachable: false,
      geminiConfigured: false,
      cloudProviderName: 'Google Gemini (Server-Side Cloud)',
      models: {
        transcription: 'gemini-3.5-transcribe',
        translation: 'gemini-4-hydrogen',
        tts: 'gemini-3.8-flash-lite-tts',
        summary: 'gemini-4-hydrogen',
      },
      offlineProviders: {
        sttInstalled: false,
        translationInstalled: false,
        ttsInstalled: false,
        note: 'Server unreachable. Local offline speech and translation models are not installed.',
      },
    };
  }
}

// Local Demo Mode phrase dictionary for common Telugu <-> English clinical expressions
const DEMO_PHRASE_PAIRS: Array<{
  te: string;
  en: string;
  backTe: string;
}> = [
  {
    te: 'నాకు మూడు రోజులుగా కడుపు నొప్పిగా ఉంది.',
    en: 'I have had stomach pain for three days.',
    backTe: 'నాకు మూడు రోజులుగా కడుపులో నొప్పి ఉంది.',
  },
  {
    te: 'నాకు జ్వరం ఉంది',
    en: 'I have a fever.',
    backTe: 'నాకు జ్వరం ఉంది.',
  },
  {
    te: 'నాకు తలనొప్పిగా ఉంది',
    en: 'I have a headache.',
    backTe: 'నాకు తలనొప్పి ఉంది.',
  },
  {
    te: 'నాకు దగ్గు మరియు జలుబు ఉంది',
    en: 'I have a cough and cold.',
    backTe: 'నాకు దగ్గు, జలుబు ఉన్నాయి.',
  },
  {
    te: 'నాకు ఛాతీ నొప్పి లేదు',
    en: 'I do not have chest pain.',
    backTe: 'నాకు ఛాతీలో నొప్పి లేదు.',
  },
];

function demoTranslateUtterance(params: {
  text: string;
  sourceLanguage: LanguageCode;
  targetLanguage: LanguageCode;
  speakerRole: SpeakerRole;
}): TranslationOutcome {
  const normalized = params.text.trim();
  const lower = normalized.toLowerCase();
  const isCodeMixed = detectCodeMixing(normalized);

  // 1. Check exact or close match in curated clinical demo samples
  const allSamples = [...DEMO_PATIENT_SAMPLES, ...DEMO_DOCTOR_SAMPLES];
  const matchedSample = allSamples.find(
    (s) =>
      s.originalText.trim().toLowerCase() === lower ||
      normalized.includes(s.originalText.trim().slice(0, 24)),
  );

  if (matchedSample && matchedSample.sourceLang === params.sourceLanguage && matchedSample.targetLang === params.targetLanguage) {
    return {
      translatedText: matchedSample.translatedText,
      backTranslation: matchedSample.backTranslation,
      confidence: matchedSample.confidence,
      isCodeMixed: matchedSample.isCodeMixed || isCodeMixed,
      uncertaintyNotes: [
        ...matchedSample.uncertaintyNotes,
        'Demo Mode sample translation (no external AI API key required).',
      ],
      medicalHighlights: mergeMedicalHighlights(
        matchedSample.medicalHighlights,
        extractLocalMedicalHighlights(normalized, matchedSample.translatedText),
      ),
      providerUsed: 'demo-mode',
    };
  }

  // 2. Check phrase pairs
  const matchedPair = DEMO_PHRASE_PAIRS.find(
    (pair) =>
      (params.sourceLanguage === 'te' && normalized.includes(pair.te.replace(/\.$/, ''))) ||
      (params.sourceLanguage === 'en' && lower.includes(pair.en.toLowerCase().replace(/\.$/, ''))),
  );

  if (matchedPair) {
    const translatedText = params.targetLanguage === 'en' ? matchedPair.en : matchedPair.te;
    const backTranslation = params.sourceLanguage === 'te' ? matchedPair.backTe : matchedPair.en;
    return {
      translatedText,
      backTranslation,
      confidence: 'high',
      isCodeMixed,
      uncertaintyNotes: ['Demo Mode phrase translation. Verify details before clinical use.'],
      medicalHighlights: extractLocalMedicalHighlights(normalized, translatedText),
      providerUsed: 'demo-mode',
    };
  }

  // 3. Honest fallback in Demo Mode when arbitrary free-form text is entered
  const sourceName = LANGUAGE_MAP[params.sourceLanguage].name;
  const targetName = LANGUAGE_MAP[params.targetLanguage].name;

  // Lightweight clinical keyword glossary for Demo Mode illustration
  let demoTranslation = '';
  if (params.sourceLanguage === 'te' && params.targetLanguage === 'en') {
    const cues: string[] = [];
    if (/కడుపు\s*నొప్పి/.test(normalized)) cues.push('stomach pain');
    if (/జ్వరం/.test(normalized)) cues.push('fever');
    if (/దగ్గు/.test(normalized)) cues.push('cough');
    if (/తలనొప్పి/.test(normalized)) cues.push('headache');
    if (/వాంతులు/.test(normalized)) cues.push('vomiting');
    if (/అలర్జీ|allergy/i.test(normalized)) cues.push('allergy');
    if (/మూడు\s*రోజులు/.test(normalized)) cues.push('for three days');
    if (/రెండు\s*రోజులు/.test(normalized)) cues.push('for two days');
    if (/లేదు|లేవు/.test(normalized)) cues.push('(contains negation — verify carefully)');

    demoTranslation =
      cues.length > 0
        ? `[Demo Mode Draft — ${targetName}] Patient statement mentions: ${cues.join(', ')}. Source: "${normalized}"`
        : `[Demo Mode — Free-text translation requires server Gemini API] Original ${sourceName}: "${normalized}"`;
  } else if (params.sourceLanguage === 'en' && params.targetLanguage === 'te') {
    if (/water|fluids/i.test(lower) && /spicy/i.test(lower)) {
      demoTranslation =
        'దయచేసి కారం ఆహారాన్ని మానండి మరియు తగినంత నీరు త్రాగండి. (Demo Mode approximation)';
    } else if (/pain|hurt/i.test(lower) && /days|long/i.test(lower)) {
      demoTranslation = 'మీకు ఈ నొప్పి ఎన్ని రోజులుగా ఉంది? (Demo Mode approximation)';
    } else if (/allergy|allergies/i.test(lower)) {
      demoTranslation = 'మీకు ఏవైనా మందుల అలర్జీ ఉందా? (Demo Mode approximation)';
    } else {
      demoTranslation = `[Demo Mode — తెలుగు అనువాదానికి Gemini API అవసరం] "${normalized}"`;
    }
  } else {
    demoTranslation = `[Demo Mode — ${sourceName} to ${targetName} live translation requires server Gemini API] "${normalized}"`;
  }

  return {
    translatedText: demoTranslation,
    backTranslation: normalized,
    confidence: 'low',
    isCodeMixed,
    uncertaintyNotes: [
      'Demo Mode uses a built-in Telugu-English sample set. Use the Demo Quick Phrases or configure server GEMINI_API_KEY for full unconstrained multilingual translation.',
    ],
    medicalHighlights: extractLocalMedicalHighlights(normalized, demoTranslation),
    providerUsed: 'demo-mode',
  };
}

export async function transcribeAudioUtterance(params: {
  audioBase64: string;
  mimeType: string;
  interimTranscript: string;
  browserConfidence: number | null;
  audioWarnings: string[];
  expectedLanguage: LanguageCode;
  speakerRole: SpeakerRole;
  processingMode: ProcessingMode;
  isOnline: boolean;
}): Promise<TranscriptionOutcome> {
  // Honest Offline Local Engine handling
  if (params.processingMode === 'offline-local' || !params.isOnline) {
    if (params.interimTranscript.trim().length > 0) {
      return {
        transcript: params.interimTranscript.trim(),
        confidence: 'low',
        isCodeMixed: detectCodeMixing(params.interimTranscript),
        warnings: [
          ...params.audioWarnings,
          'Local offline speech model is not installed. Captured browser interim text only — please verify and edit manually.',
        ],
        providerUsed: 'offline-manual',
      };
    }
    throw new ServiceApiError(
      'OFFLINE_MODEL_UNAVAILABLE',
      'Local offline speech recognition model is not installed on this device. Please type or edit the transcript manually to queue it locally.',
      503,
    );
  }

  // Demo Mode handling
  if (params.processingMode === 'demo') {
    if (params.interimTranscript.trim().length > 0) {
      const lowConf = params.browserConfidence !== null && params.browserConfidence < 0.75;
      return {
        transcript: params.interimTranscript.trim(),
        confidence: lowConf ? 'low' : 'medium',
        isCodeMixed: detectCodeMixing(params.interimTranscript),
        warnings: [
          ...params.audioWarnings,
          'Transcribed using browser speech recognition in Demo Mode. Review and edit before translating.',
        ],
        providerUsed: 'demo-mode',
      };
    }
    const fallbackSample =
      params.speakerRole === 'patient' ? DEMO_PATIENT_SAMPLES[0] : DEMO_DOCTOR_SAMPLES[0];
    return {
      transcript: fallbackSample.originalText,
      confidence: 'medium',
      isCodeMixed: fallbackSample.isCodeMixed,
      warnings: [
        ...params.audioWarnings,
        'Demo Mode: Browser speech recognition returned no text, so a sample clinical utterance was loaded for demonstration. You can edit it freely.',
      ],
      providerUsed: 'demo-mode',
    };
  }

  // Cloud Gemini Server-Side Transcription
  const response = await fetch('/api/ai/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audioBase64: params.audioBase64,
      mimeType: params.mimeType,
      expectedLanguage: params.expectedLanguage,
      speakerRole: params.speakerRole,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ServiceApiError(
      data.errorCode || 'TRANSCRIBE_FAILED',
      data.message || 'Server transcription failed. Please retry or edit manually.',
      response.status,
    );
  }

  return {
    transcript: data.transcript || params.interimTranscript || '',
    confidence: data.confidence || 'medium',
    isCodeMixed: Boolean(data.isCodeMixed),
    warnings: [...params.audioWarnings, ...(Array.isArray(data.warnings) ? data.warnings : [])],
    providerUsed: 'gemini-cloud',
  };
}

export async function translateUtterance(params: {
  text: string;
  sourceLanguage: LanguageCode;
  targetLanguage: LanguageCode;
  speakerRole: SpeakerRole;
  conversationContext: ConsultationMessage[];
  processingMode: ProcessingMode;
  isOnline: boolean;
}): Promise<TranslationOutcome> {
  if (params.processingMode === 'offline-local' || !params.isOnline) {
    throw new ServiceApiError(
      'OFFLINE_MODEL_UNAVAILABLE',
      'Local offline translation model is not installed. You can save this transcript to the local offline outbox and translate it once online.',
      503,
    );
  }

  if (params.processingMode === 'demo') {
    return demoTranslateUtterance({
      text: params.text,
      sourceLanguage: params.sourceLanguage,
      targetLanguage: params.targetLanguage,
      speakerRole: params.speakerRole,
    });
  }

  const response = await fetch('/api/ai/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: params.text,
      sourceLanguage: params.sourceLanguage,
      targetLanguage: params.targetLanguage,
      speakerRole: params.speakerRole,
      conversationContext: params.conversationContext.slice(-6).map((m) => ({
        role: m.role,
        originalText: m.originalText,
        translatedText: m.translatedText,
      })),
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ServiceApiError(
      data.errorCode || 'TRANSLATE_FAILED',
      data.message || 'Translation request failed. Please retry.',
      response.status,
    );
  }

  const localHighlights = extractLocalMedicalHighlights(params.text, data.translatedText || '');
  const aiHighlights: MedicalHighlight[] = Array.isArray(data.medicalHighlights)
    ? data.medicalHighlights
    : [];

  return {
    translatedText: data.translatedText || '',
    backTranslation: data.backTranslation || '',
    confidence: data.confidence || 'medium',
    isCodeMixed: Boolean(data.isCodeMixed) || detectCodeMixing(params.text),
    uncertaintyNotes: Array.isArray(data.uncertaintyNotes) ? data.uncertaintyNotes : [],
    medicalHighlights: mergeMedicalHighlights(aiHighlights, localHighlights),
    providerUsed: 'gemini-cloud',
  };
}

export async function playTranslatedSpeech(params: {
  text: string;
  language: LanguageCode;
  speakerRole: SpeakerRole;
  processingMode: ProcessingMode;
  isOnline: boolean;
  speechRate: number;
}): Promise<{ providerLabel: string; notice?: string }> {
  // Cloud Gemini TTS when in cloud mode & online
  if (params.processingMode === 'cloud' && params.isOnline) {
    try {
      const response = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: params.text,
          language: params.language,
          speakerRole: params.speakerRole,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.audioBase64) {
          await playBase64WavAudio(data.audioBase64, params.speechRate);
          return { providerLabel: 'Gemini Cloud Audio' };
        }
      }
    } catch {
      // Fall through to honest browser synthesis fallback
    }
  }

  // Browser Web Speech API fallback (used in Demo Mode, Offline Mode, or if Cloud TTS unavailable)
  const { usedFallbackVoice } = await speakWithBrowserSynthesis(
    params.text,
    params.language,
    params.speechRate,
  );

  return {
    providerLabel: 'Browser Speech Synthesis',
    notice: usedFallbackVoice
      ? `No dedicated ${LANGUAGE_MAP[params.language].name} voice pack was found on this browser; default system voice was used.`
      : undefined,
  };
}

function buildDemoSummary(messages: ConsultationMessage[]): ConsultationSummary {
  const patientMsgs = messages.filter((m) => m.role === 'patient');
  const doctorMsgs = messages.filter((m) => m.role === 'doctor');

  const symptoms: string[] = [];
  const durationSeverity: string[] = [];
  const patientResponses: string[] = [];
  const doctorObservations: string[] = [];
  const doctorAdvice: string[] = [];
  const unresolved: string[] = [];
  const verificationFlags: string[] = [];

  for (const m of patientMsgs) {
    const enText = m.originalLanguage === 'en' ? m.originalText : m.translatedText;
    if (/(pain|fever|cough|burning|headache|stomach|vomit)/i.test(enText)) {
      symptoms.push(enText);
    } else {
      patientResponses.push(enText);
    }

    for (const h of m.medicalHighlights) {
      if (h.category === 'duration' || h.category === 'severity') {
        durationSeverity.push(`${h.category === 'duration' ? 'Duration' : 'Severity'}: ${h.text} (${h.note})`);
      }
      if (
        h.category === 'allergy' ||
        h.category === 'medicine' ||
        h.category === 'dosage' ||
        h.category === 'negation'
      ) {
        verificationFlags.push(`${h.category.toUpperCase()}: "${h.text}" — ${h.note}`);
      }
    }
  }

  for (const m of doctorMsgs) {
    const enText = m.originalLanguage === 'en' ? m.originalText : m.translatedText;
    if (enText.includes('?')) {
      doctorObservations.push(`Clinician asked: ${enText}`);
    } else {
      doctorAdvice.push(enText);
    }
    for (const h of m.medicalHighlights) {
      if (h.category === 'medicine' || h.category === 'dosage' || h.category === 'negation') {
        verificationFlags.push(`Clinician ${h.category}: "${h.text}" — ${h.note}`);
      }
    }
  }

  if (messages.some((m) => m.status === 'queued-offline')) {
    unresolved.push('One or more offline-queued utterances have not yet been translated.');
  }
  if (messages.some((m) => m.confidence === 'low' || m.uncertaintyNotes.length > 0)) {
    unresolved.push('Review messages flagged with low confidence or Demo Mode approximation.');
  }
  if (unresolved.length === 0) {
    unresolved.push('Confirm whether patient takes any regular daily medications not mentioned above.');
  }

  return {
    generatedAt: new Date().toISOString(),
    providerUsed: 'demo-mode',
    patientReportedSymptoms:
      symptoms.length > 0 ? symptoms : ['No specific symptoms extracted — review full transcript.'],
    durationAndSeverity:
      durationSeverity.length > 0
        ? Array.from(new Set(durationSeverity))
        : ['Duration and severity not explicitly quantified in captured messages.'],
    relevantPatientResponses:
      patientResponses.length > 0
        ? patientResponses
        : patientMsgs.map((m) => (m.originalLanguage === 'en' ? m.originalText : m.translatedText)),
    doctorObservations:
      doctorObservations.length > 0
        ? doctorObservations
        : ['Bilingual communication completed; clinician review pending.'],
    doctorProvidedAdvice:
      doctorAdvice.length > 0
        ? doctorAdvice
        : ['No explicit care instructions recorded yet.'],
    unresolvedQuestions: unresolved,
    verificationFlags: Array.from(new Set(verificationFlags)),
    approved: false,
  };
}

export async function generateConsultationSummary(params: {
  patientLanguage: LanguageCode;
  doctorLanguage: LanguageCode;
  mode: 'online' | 'face-to-face';
  messages: ConsultationMessage[];
  processingMode: ProcessingMode;
  isOnline: boolean;
}): Promise<ConsultationSummary> {
  if (params.messages.length === 0) {
    throw new ServiceApiError(
      'NO_MESSAGES',
      'Record and confirm at least one conversation exchange before generating a summary.',
      400,
    );
  }

  if (params.processingMode === 'offline-local' || !params.isOnline) {
    throw new ServiceApiError(
      'OFFLINE_MODEL_UNAVAILABLE',
      'Local offline summarization model is not installed. You can create or edit the summary manually below, or connect online.',
      503,
    );
  }

  if (params.processingMode === 'demo') {
    return buildDemoSummary(params.messages);
  }

  const response = await fetch('/api/ai/summary', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      patientLanguage: params.patientLanguage,
      doctorLanguage: params.doctorLanguage,
      mode: params.mode,
      messages: params.messages.map((m) => ({
        role: m.role,
        originalText: m.originalText,
        translatedText: m.translatedText,
        timestamp: m.timestamp,
      })),
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ServiceApiError(
      data.errorCode || 'SUMMARY_FAILED',
      data.message || 'Could not generate consultation summary from the server.',
      response.status,
    );
  }

  return {
    generatedAt: new Date().toISOString(),
    providerUsed: 'gemini-cloud',
    patientReportedSymptoms: data.patientReportedSymptoms ?? [],
    durationAndSeverity: data.durationAndSeverity ?? [],
    relevantPatientResponses: data.relevantPatientResponses ?? [],
    doctorObservations: data.doctorObservations ?? [],
    doctorProvidedAdvice: data.doctorProvidedAdvice ?? [],
    unresolvedQuestions: data.unresolvedQuestions ?? [],
    verificationFlags: data.verificationFlags ?? [],
    approved: false,
  };
}
