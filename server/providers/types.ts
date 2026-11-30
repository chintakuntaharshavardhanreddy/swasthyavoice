import type {
  ConfidenceLevel,
  LanguageCode,
  MedicalHighlight,
  SpeakerRole,
} from '../../src/types/consultation.ts';

export interface TranscribeInput {
  audioBase64: string;
  mimeType: string;
  expectedLanguage: LanguageCode;
  speakerRole: SpeakerRole;
}

export interface TranscribeResult {
  transcript: string;
  detectedLanguage: string;
  confidence: ConfidenceLevel;
  isCodeMixed: boolean;
  warnings: string[];
  provider: string;
}

export interface TranslateInput {
  text: string;
  sourceLanguage: LanguageCode;
  targetLanguage: LanguageCode;
  speakerRole: SpeakerRole;
  conversationContext: Array<{
    role: SpeakerRole;
    originalText: string;
    translatedText: string;
  }>;
}

export interface TranslateResult {
  translatedText: string;
  backTranslation: string;
  confidence: ConfidenceLevel;
  isCodeMixed: boolean;
  uncertaintyNotes: string[];
  medicalHighlights: MedicalHighlight[];
  provider: string;
}

export interface TtsInput {
  text: string;
  language: LanguageCode;
  speakerRole: SpeakerRole;
}

export interface TtsResult {
  audioBase64: string;
  mimeType: 'audio/wav';
  provider: string;
}

export interface SummaryInput {
  patientLanguage: LanguageCode;
  doctorLanguage: LanguageCode;
  mode: 'online' | 'face-to-face';
  messages: Array<{
    role: SpeakerRole;
    originalText: string;
    translatedText: string;
    timestamp: string;
  }>;
}

export interface SummaryResult {
  patientReportedSymptoms: string[];
  durationAndSeverity: string[];
  relevantPatientResponses: string[];
  doctorObservations: string[];
  doctorProvidedAdvice: string[];
  unresolvedQuestions: string[];
  verificationFlags: string[];
  provider: string;
}

export interface AiSpeechAndTranslationProvider {
  readonly id: string;
  readonly name: string;
  readonly executionLocation: 'cloud' | 'local';
  isConfigured(): boolean;
  transcribe(input: TranscribeInput): Promise<TranscribeResult>;
  translate(input: TranslateInput): Promise<TranslateResult>;
  synthesizeSpeech(input: TtsInput): Promise<TtsResult>;
  generateSummary(input: SummaryInput): Promise<SummaryResult>;
}
