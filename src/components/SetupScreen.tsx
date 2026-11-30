import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Cloud,
  HardDrive,
  RotateCcw,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  isValidLanguageCode,
  LANGUAGE_MAP,
  SUPPORTED_LANGUAGES,
} from '../data/languages.ts';
import type { ConsultationSetupDraft } from '../services/storage.ts';
import type {
  ConsultationMode,
  LanguageCode,
  ProcessingMode,
  ServerHealthStatus,
} from '../types/consultation.ts';

interface SetupScreenProps {
  draft: ConsultationSetupDraft;
  serverHealth: ServerHealthStatus;
  isOnline: boolean;
  onDraftChange: (patch: Partial<ConsultationSetupDraft>) => void;
  onResetDefaults: () => void;
  onCreateDraftSession: (config: {
    title: string;
    mode: ConsultationMode;
    patientLanguage: LanguageCode;
    doctorLanguage: LanguageCode;
    processingMode: ProcessingMode;
  }) => void;
  onCancel: () => void;
}

interface SetupValidationErrors {
  mode?: string;
  languages?: string;
  title?: string;
}

const MAX_LABEL_LENGTH = 80;
const MIN_LABEL_LENGTH = 3;

function containsSensitiveIdentifier(label: string): string | null {
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(label)) {
    return 'Avoid entering email addresses in the consultation label. Use a brief non-identifying visit description instead.';
  }
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(label)) {
    return 'Avoid entering 12-digit national ID or Aadhaar numbers in the consultation label.';
  }
  if (/(?:\+?\d[\d\s-]{8,}\d)/.test(label)) {
    const digitCount = label.replace(/\D/g, '').length;
    if (digitCount >= 10) {
      return 'Avoid entering phone numbers or long numeric identifiers in the consultation label.';
    }
  }
  return null;
}

function validateConsultationLabel(rawTitle: string): string | undefined {
  const trimmed = rawTitle.trim();
  if (!trimmed) {
    return 'Please enter a short consultation label (e.g., General Outpatient Consultation).';
  }
  if (trimmed.length < MIN_LABEL_LENGTH) {
    return `Consultation label must be at least ${MIN_LABEL_LENGTH} characters.`;
  }
  if (trimmed.length > MAX_LABEL_LENGTH) {
    return `Consultation label must be ${MAX_LABEL_LENGTH} characters or fewer.`;
  }
  if (!/[\p{L}\p{N}]/u.test(trimmed)) {
    return 'Consultation label must include letters or numbers.';
  }
  const piiWarning = containsSensitiveIdentifier(trimmed);
  if (piiWarning) {
    return piiWarning;
  }
  return undefined;
}

function validateSetup(draft: ConsultationSetupDraft): SetupValidationErrors {
  const errors: SetupValidationErrors = {};

  if (draft.mode !== 'online' && draft.mode !== 'face-to-face') {
    errors.mode = 'Select either Online Consultation or Face-to-Face Consultation.';
  }

  if (!isValidLanguageCode(draft.patientLanguage) || !isValidLanguageCode(draft.doctorLanguage)) {
    errors.languages = 'Please select valid supported languages for both patient and doctor.';
  } else if (draft.patientLanguage === draft.doctorLanguage) {
    errors.languages =
      'Patient and Doctor languages cannot be identical. Select two different languages (such as Telugu and English) for bilingual translation.';
  }

  const labelError = validateConsultationLabel(draft.title);
  if (labelError) {
    errors.title = labelError;
  }

  return errors;
}

export function SetupScreen({
  draft,
  serverHealth,
  isOnline,
  onDraftChange,
  onResetDefaults,
  onCreateDraftSession,
  onCancel,
}: SetupScreenProps) {
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [labelTouched, setLabelTouched] = useState(false);
  const [swapAnnouncement, setSwapAnnouncement] = useState<string | null>(null);

  const patientSelectRef = useRef<HTMLSelectElement | null>(null);
  const labelInputRef = useRef<HTMLInputElement | null>(null);

  const validationErrors = validateSetup(draft);
  const showLabelError = (labelTouched || hasAttemptedSubmit) && Boolean(validationErrors.title);
  const showLanguageError = Boolean(validationErrors.languages);
  const hasAnyError = Object.keys(validationErrors).length > 0;

  const patientLangInfo = LANGUAGE_MAP[draft.patientLanguage] ?? LANGUAGE_MAP.te;
  const doctorLangInfo = LANGUAGE_MAP[draft.doctorLanguage] ?? LANGUAGE_MAP.en;

  const handleSwapLanguages = () => {
    const nextPatient = draft.doctorLanguage;
    const nextDoctor = draft.patientLanguage;
    onDraftChange({
      patientLanguage: nextPatient,
      doctorLanguage: nextDoctor,
    });
    const nextPatientName = LANGUAGE_MAP[nextPatient]?.name ?? nextPatient;
    const nextDoctorName = LANGUAGE_MAP[nextDoctor]?.name ?? nextDoctor;
    setSwapAnnouncement(
      `Swapped languages: Patient set to ${nextPatientName}, Doctor set to ${nextDoctorName}.`,
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setHasAttemptedSubmit(true);
    setLabelTouched(true);

    const errors = validateSetup(draft);
    if (Object.keys(errors).length > 0) {
      if (errors.languages) {
        patientSelectRef.current?.focus();
      } else if (errors.title) {
        labelInputRef.current?.focus();
      }
      return;
    }

    onCreateDraftSession({
      title: draft.title.trim(),
      mode: draft.mode,
      patientLanguage: draft.patientLanguage,
      doctorLanguage: draft.doctorLanguage,
      processingMode: draft.processingMode,
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Consultation Setup & Language Selection
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Configure consultation mode, spoken languages, and speech processing engine before obtaining patient consent.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* Step 1: Consultation Mode */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">1. Consultation Mode</h2>
            <span className="text-xs text-slate-500">
              Active selection:{' '}
              <strong className="text-slate-900">
                {draft.mode === 'online' ? 'Online Consultation' : 'Face-to-Face Consultation'}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" role="radiogroup" aria-label="Consultation mode">
            <button
              type="button"
              role="radio"
              aria-checked={draft.mode === 'online'}
              onClick={() => onDraftChange({ mode: 'online' })}
              className={`text-left p-4 rounded-xl border transition-colors ${
                draft.mode === 'online'
                  ? 'border-sky-600 bg-sky-50/50 ring-1 ring-sky-600'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 text-slate-900 font-semibold text-sm">
                  <Video className="w-4 h-4 text-sky-700 shrink-0" />
                  <span>Online Consultation</span>
                </div>
                {draft.mode === 'online' && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 whitespace-nowrap shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Selected
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Telehealth consultation with dual-panel staging, verification before sending to clinician, and audio playback.
              </p>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={draft.mode === 'face-to-face'}
              onClick={() => onDraftChange({ mode: 'face-to-face' })}
              className={`text-left p-4 rounded-xl border transition-colors ${
                draft.mode === 'face-to-face'
                  ? 'border-teal-600 bg-teal-50/50 ring-1 ring-teal-600'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 text-slate-900 font-semibold text-sm">
                  <Users className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>Face-to-Face Consultation</span>
                </div>
                {draft.mode === 'face-to-face' && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 whitespace-nowrap shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Selected
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                In-person bedside or clinic room workflow using a shared device with turn-by-turn Patient and Doctor controls.
              </p>
            </button>
          </div>

          {hasAttemptedSubmit && validationErrors.mode && (
            <p role="alert" className="text-xs font-medium text-rose-700">
              {validationErrors.mode}
            </p>
          )}
        </section>

        {/* Step 2: Languages & Consultation Label */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-slate-900">2. Spoken Languages</h2>
            <button
              type="button"
              onClick={handleSwapLanguages}
              aria-label="Swap patient and doctor languages"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-200 bg-sky-50/60 hover:bg-sky-100 text-xs font-semibold text-sky-800 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Swap Languages
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label
                htmlFor="setup-patient-lang"
                className="block text-sm font-medium text-slate-700"
              >
                Patient Language (Default: Telugu)
              </label>
              <select
                ref={patientSelectRef}
                id="setup-patient-lang"
                value={draft.patientLanguage}
                onChange={(e) => {
                  setSwapAnnouncement(null);
                  onDraftChange({ patientLanguage: e.target.value as LanguageCode });
                }}
                aria-invalid={showLanguageError}
                className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600 ${
                  showLanguageError ? 'border-amber-400' : 'border-slate-300'
                }`}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.name} — {lang.nativeName}
                  </option>
                ))}
              </select>
              <p
                className={`text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2 ${
                  draft.patientLanguage === 'te' ? 'telugu-text' : ''
                }`}
              >
                <span className="font-medium text-slate-500">
                  {patientLangInfo.name} ({patientLangInfo.nativeName}) preview:
                </span>{' '}
                {patientLangInfo.sampleGreeting}
              </p>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="setup-doctor-lang"
                className="block text-sm font-medium text-slate-700"
              >
                Doctor Language (Default: English)
              </label>
              <select
                id="setup-doctor-lang"
                value={draft.doctorLanguage}
                onChange={(e) => {
                  setSwapAnnouncement(null);
                  onDraftChange({ doctorLanguage: e.target.value as LanguageCode });
                }}
                aria-invalid={showLanguageError}
                className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600 ${
                  showLanguageError ? 'border-amber-400' : 'border-slate-300'
                }`}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.name} — {lang.nativeName}
                  </option>
                ))}
              </select>
              <p
                className={`text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2 ${
                  draft.doctorLanguage === 'te' ? 'telugu-text' : ''
                }`}
              >
                <span className="font-medium text-slate-500">
                  {doctorLangInfo.name} ({doctorLangInfo.nativeName}) preview:
                </span>{' '}
                {doctorLangInfo.sampleGreeting}
              </p>
            </div>
          </div>

          {swapAnnouncement && !showLanguageError && (
            <p role="status" className="text-xs text-teal-700 font-medium">
              {swapAnnouncement}
            </p>
          )}

          {showLanguageError && (
            <div
              role="alert"
              className="flex items-center gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5"
            >
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>{validationErrors.languages}</span>
            </div>
          )}

          <div className="pt-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="setup-title"
                className="block text-sm font-medium text-slate-700"
              >
                Consultation Label
              </label>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                {draft.title.trim().length} / {MAX_LABEL_LENGTH}
              </span>
            </div>
            <input
              ref={labelInputRef}
              id="setup-title"
              type="text"
              value={draft.title}
              onChange={(e) => onDraftChange({ title: e.target.value })}
              onBlur={() => setLabelTouched(true)}
              maxLength={MAX_LABEL_LENGTH}
              aria-invalid={showLabelError}
              aria-describedby="setup-title-help setup-title-error"
              placeholder="e.g., Abdominal Pain Outpatient Intake"
              className={`w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                showLabelError
                  ? 'border-rose-400 focus:ring-rose-500'
                  : 'border-slate-300 focus:ring-sky-600'
              }`}
            />
            <p id="setup-title-help" className="text-xs text-slate-500">
              No sensitive patient identifiers required. Use a brief non-identifying clinical topic (3–80 characters).
            </p>
            {showLabelError && (
              <div
                id="setup-title-error"
                role="alert"
                className="flex items-center gap-2 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
              >
                <AlertCircle className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                <span>{validationErrors.title}</span>
              </div>
            )}
          </div>
        </section>

        {/* Step 3: Speech & Translation Processing Engine */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            3. Speech & Translation Engine
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4" role="radiogroup" aria-label="Speech and translation engine">
            <button
              type="button"
              role="radio"
              aria-checked={draft.processingMode === 'cloud'}
              onClick={() => onDraftChange({ processingMode: 'cloud' })}
              className={`text-left p-4 rounded-xl border transition-colors ${
                draft.processingMode === 'cloud'
                  ? 'border-sky-600 bg-sky-50/50 ring-1 ring-sky-600'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
                  <Cloud className="w-4 h-4 text-sky-700 shrink-0" />
                  <span>Cloud AI (Gemini)</span>
                </div>
                {draft.processingMode === 'cloud' && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                )}
              </div>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Server-side Gemini transcription, clinical translation, and Telugu WAV playback.
              </p>
              <p
                className={`text-xs font-medium mt-2.5 ${
                  serverHealth.geminiConfigured && isOnline ? 'text-teal-700' : 'text-amber-700'
                }`}
              >
                {!isOnline
                  ? 'Requires internet connection'
                  : serverHealth.geminiConfigured
                    ? 'Configured on server'
                    : 'API key not configured'}
              </p>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={draft.processingMode === 'demo'}
              onClick={() => onDraftChange({ processingMode: 'demo' })}
              className={`text-left p-4 rounded-xl border transition-colors ${
                draft.processingMode === 'demo'
                  ? 'border-sky-600 bg-sky-50/50 ring-1 ring-sky-600'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
                  <Sparkles className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>Demo Mode</span>
                </div>
                {draft.processingMode === 'demo' && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                )}
              </div>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Sample Telugu-English clinical scenarios, browser audio playback, and editable workflow with zero API keys.
              </p>
              <p className="text-xs font-medium mt-2.5 text-teal-700">Ready offline or online</p>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={draft.processingMode === 'offline-local'}
              onClick={() => onDraftChange({ processingMode: 'offline-local' })}
              className={`text-left p-4 rounded-xl border transition-colors ${
                draft.processingMode === 'offline-local'
                  ? 'border-sky-600 bg-sky-50/50 ring-1 ring-sky-600'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
                  <HardDrive className="w-4 h-4 text-slate-700 shrink-0" />
                  <span>Offline Local Engine</span>
                </div>
                {draft.processingMode === 'offline-local' && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                )}
              </div>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                On-device provider interface. Preserves manual drafts locally in an offline outbox.
              </p>
              <p className="text-xs font-medium mt-2.5 text-amber-700">
                Local speech models not installed
              </p>
            </button>
          </div>
        </section>

        {/* Submit Validation Summary (shown only when submit attempted with errors) */}
        {hasAttemptedSubmit && hasAnyError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900 flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Please resolve the highlighted fields before starting:</p>
              <ul className="list-disc pl-4 mt-1 space-y-0.5">
                {validationErrors.mode && <li>{validationErrors.mode}</li>}
                {validationErrors.languages && <li>{validationErrors.languages}</li>}
                {validationErrors.title && <li>{validationErrors.title}</li>}
              </ul>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-lg whitespace-nowrap"
            >
              Back to Dashboard
            </button>
            <button
              type="button"
              onClick={() => {
                setHasAttemptedSubmit(false);
                setLabelTouched(false);
                setSwapAnnouncement(null);
                onResetDefaults();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-900 rounded-lg whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Defaults
            </button>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap"
          >
            Start Consultation — Review Consent
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
