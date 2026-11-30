export type LanguageCode = 'te' | 'en' | 'hi' | 'ta' | 'kn' | 'ml' | 'mr' | 'bn';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  bcp47: string;
  isPrimary?: boolean;
  sampleGreeting: string;
}

export type ConsultationMode = 'online' | 'face-to-face';

export type ProcessingMode = 'cloud' | 'demo' | 'offline-local';

export type SpeakerRole = 'patient' | 'doctor';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type MedicalHighlightCategory =
  | 'medicine'
  | 'dosage'
  | 'allergy'
  | 'negation'
  | 'number'
  | 'duration'
  | 'severity';

export interface MedicalHighlight {
  text: string;
  category: MedicalHighlightCategory;
  needsVerification: boolean;
  note: string;
  verified?: boolean;
}

export type MessageDeliveryStatus = 'confirmed' | 'queued-offline' | 'failed';

export type MessageProviderTag = 'gemini-cloud' | 'demo-mode' | 'offline-manual';

export interface ConsultationMessage {
  id: string;
  role: SpeakerRole;
  originalText: string;
  originalLanguage: LanguageCode;
  translatedText: string;
  translatedLanguage: LanguageCode;
  backTranslation?: string;
  timestamp: string;
  confidence: ConfidenceLevel;
  isCodeMixed: boolean;
  uncertaintyNotes: string[];
  audioWarnings: string[];
  medicalHighlights: MedicalHighlight[];
  editedManually: boolean;
  providerUsed: MessageProviderTag;
  status: MessageDeliveryStatus;
  errorMessage?: string;
}

export interface ConsentRecord {
  audioCaptureAccepted: boolean;
  localStorageAccepted: boolean;
  clinicalVerificationAccepted: boolean;
  confirmedBy: string;
  consentedAt: string;
  languagePresented: LanguageCode;
}

export interface ConsultationSummary {
  generatedAt: string;
  providerUsed: 'gemini-cloud' | 'demo-mode' | 'manual';
  patientReportedSymptoms: string[];
  durationAndSeverity: string[];
  relevantPatientResponses: string[];
  doctorObservations: string[];
  doctorProvidedAdvice: string[];
  unresolvedQuestions: string[];
  verificationFlags: string[];
  approved: boolean;
  approvedBy?: string;
  approvedAt?: string;
  doctorNotes?: string;
}

export interface ConsultationSession {
  id: string;
  referenceCode: string;
  title: string;
  mode: ConsultationMode;
  patientLanguage: LanguageCode;
  doctorLanguage: LanguageCode;
  processingMode: ProcessingMode;
  status: 'active' | 'completed' | 'approved';
  createdAt: string;
  updatedAt: string;
  consent: ConsentRecord | null;
  messages: ConsultationMessage[];
  summary: ConsultationSummary | null;
  isDemoSample?: boolean;
}

export interface AppSettings {
  defaultPatientLanguage: LanguageCode;
  defaultDoctorLanguage: LanguageCode;
  preferredProcessingMode: ProcessingMode;
  autoPlayDoctorTranslation: boolean;
  speechRate: number;
  showBackTranslation: boolean;
  noiseWarningSensitivity: 'standard' | 'high';
  clinicianName: string;
}

export interface ServerHealthStatus {
  reachable: boolean;
  geminiConfigured: boolean;
  cloudProviderName: string;
  models: {
    transcription: string;
    translation: string;
    tts: string;
    summary: string;
  };
  offlineProviders: {
    sttInstalled: boolean;
    translationInstalled: boolean;
    ttsInstalled: boolean;
    note: string;
  };
}

export type AppScreen =
  | 'dashboard'
  | 'setup'
  | 'consent'
  | 'room'
  | 'history'
  | 'summary'
  | 'settings';
