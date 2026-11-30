import { createInitialDemoConsultations } from '../data/demoScenarios.ts';
import { isValidLanguageCode } from '../data/languages.ts';
import type {
  AppSettings,
  ConsultationMode,
  ConsultationSession,
  LanguageCode,
  ProcessingMode,
} from '../types/consultation.ts';

const SESSIONS_STORAGE_KEY = 'swasthyavoice.sessions.v1';
const SETTINGS_STORAGE_KEY = 'swasthyavoice.settings.v1';
const DRAFT_STORAGE_KEY = 'swasthyavoice.unsent_drafts.v1';
const SETUP_DRAFT_STORAGE_KEY = 'swasthyavoice.setup_draft.v1';

export const DEFAULT_SETTINGS: AppSettings = {
  defaultPatientLanguage: 'te',
  defaultDoctorLanguage: 'en',
  preferredProcessingMode: 'cloud',
  autoPlayDoctorTranslation: false,
  speechRate: 0.95,
  showBackTranslation: true,
  noiseWarningSensitivity: 'standard',
  clinicianName: 'Dr. Ananya Rao',
};

export interface UnsentDraft {
  sessionId: string;
  role: 'patient' | 'doctor';
  originalText: string;
  updatedAt: string;
}

export interface ConsultationSetupDraft {
  mode: ConsultationMode;
  patientLanguage: LanguageCode;
  doctorLanguage: LanguageCode;
  title: string;
  processingMode: ProcessingMode;
  editingSessionId: string | null;
}

export function createDefaultSetupDraft(
  settings: AppSettings,
  overrides?: Partial<ConsultationSetupDraft>,
): ConsultationSetupDraft {
  return {
    mode: 'online',
    patientLanguage: settings.defaultPatientLanguage || 'te',
    doctorLanguage: settings.defaultDoctorLanguage || 'en',
    title: 'General Outpatient Consultation',
    processingMode: settings.preferredProcessingMode || 'demo',
    editingSessionId: null,
    ...overrides,
  };
}

export function loadSetupDraft(settings: AppSettings): ConsultationSetupDraft {
  const fallback = createDefaultSetupDraft(settings);
  try {
    const raw = window.localStorage.getItem(SETUP_DRAFT_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ConsultationSetupDraft>;
    const mode: ConsultationMode =
      parsed.mode === 'face-to-face' || parsed.mode === 'online' ? parsed.mode : fallback.mode;
    const patientLanguage: LanguageCode = isValidLanguageCode(parsed.patientLanguage)
      ? parsed.patientLanguage
      : fallback.patientLanguage;
    const doctorLanguage: LanguageCode = isValidLanguageCode(parsed.doctorLanguage)
      ? parsed.doctorLanguage
      : fallback.doctorLanguage;
    const processingMode: ProcessingMode =
      parsed.processingMode === 'cloud' ||
      parsed.processingMode === 'demo' ||
      parsed.processingMode === 'offline-local'
        ? parsed.processingMode
        : fallback.processingMode;
    return {
      mode,
      patientLanguage,
      doctorLanguage,
      title: typeof parsed.title === 'string' ? parsed.title : fallback.title,
      processingMode,
      editingSessionId:
        typeof parsed.editingSessionId === 'string' ? parsed.editingSessionId : null,
    };
  } catch {
    return fallback;
  }
}

export function saveSetupDraft(draft: ConsultationSetupDraft): void {
  try {
    window.localStorage.setItem(SETUP_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage errors gracefully
  }
}

export function clearSetupDraft(): void {
  try {
    window.localStorage.removeItem(SETUP_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors gracefully
  }
}

export function loadSessions(): ConsultationSession[] {
  try {
    const raw = window.localStorage.getItem(SESSIONS_STORAGE_KEY);
    if (!raw) {
      const seeded = createInitialDemoConsultations();
      saveSessions(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return createInitialDemoConsultations();
    }
    return parsed as ConsultationSession[];
  } catch {
    return createInitialDemoConsultations();
  }
}

export function saveSessions(sessions: ConsultationSession[]): void {
  try {
    window.localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessions));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors gracefully
  }
}

export function loadUnsentDrafts(): Record<string, UnsentDraft> {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, UnsentDraft>;
  } catch {
    return {};
  }
}

export function saveUnsentDraft(draft: UnsentDraft): void {
  try {
    const current = loadUnsentDrafts();
    current[`${draft.sessionId}:${draft.role}`] = draft;
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage errors
  }
}

export function clearUnsentDraft(sessionId: string, role: 'patient' | 'doctor'): void {
  try {
    const current = loadUnsentDrafts();
    delete current[`${sessionId}:${role}`];
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage errors
  }
}

export function resetAllLocalData(): ConsultationSession[] {
  try {
    window.localStorage.removeItem(SESSIONS_STORAGE_KEY);
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore
  }
  const seeded = createInitialDemoConsultations();
  saveSessions(seeded);
  return seeded;
}

export function generateReferenceCode(): string {
  const random = Math.floor(1000 + Math.random() * 9000);
  return `SV-${new Date().getFullYear()}-${random}`;
}
