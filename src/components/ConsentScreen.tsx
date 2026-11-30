import { ArrowRight, CheckCircle2, ShieldCheck, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { BILINGUAL_CONSENT_COPY } from '../data/demoScenarios.ts';
import { getLanguageLabel } from '../data/languages.ts';
import { speakWithBrowserSynthesis, stopActiveSpeechPlayback } from '../services/audioService.ts';
import type { ConsentRecord, ConsultationSession } from '../types/consultation.ts';

interface ConsentScreenProps {
  session: ConsultationSession;
  onConfirmConsent: (record: ConsentRecord) => void;
  onBackToSetup: () => void;
}

export function ConsentScreen({
  session,
  onConfirmConsent,
  onBackToSetup,
}: ConsentScreenProps) {
  const [audioCaptureAccepted, setAudioCaptureAccepted] = useState(false);
  const [localStorageAccepted, setLocalStorageAccepted] = useState(false);
  const [clinicalVerificationAccepted, setClinicalVerificationAccepted] = useState(false);
  const [confirmedBy, setConfirmedBy] = useState('Patient (Verbal + Digital Consent)');
  const [isReadingAloud, setIsReadingAloud] = useState(false);

  const patientCopy =
    BILINGUAL_CONSENT_COPY[session.patientLanguage] ?? BILINGUAL_CONSENT_COPY.te;
  const englishCopy = BILINGUAL_CONSENT_COPY.en;

  const canProceed =
    audioCaptureAccepted && localStorageAccepted && clinicalVerificationAccepted;

  const handleReadConsentAloud = async () => {
    if (isReadingAloud) {
      stopActiveSpeechPlayback();
      setIsReadingAloud(false);
      return;
    }
    setIsReadingAloud(true);
    try {
      await speakWithBrowserSynthesis(
        `${patientCopy.heading}. ${patientCopy.explanation} ${patientCopy.safetyNote}`,
        session.patientLanguage,
        0.92,
      );
    } catch {
      // Ignore if speech synthesis unavailable
    } finally {
      setIsReadingAloud(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canProceed) return;
    stopActiveSpeechPlayback();
    onConfirmConsent({
      audioCaptureAccepted,
      localStorageAccepted,
      clinicalVerificationAccepted,
      confirmedBy: confirmedBy.trim() || 'Patient',
      consentedAt: new Date().toISOString(),
      languagePresented: session.patientLanguage,
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Explicit Patient Audio & Translation Consent
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Explicit consent is required before activating the microphone or processing patient speech.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReadConsentAloud}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start"
        >
          <Volume2 className="w-4 h-4" />
          {isReadingAloud ? 'Stop Reading' : 'Read Aloud in Patient Language'}
        </button>
      </div>

      {/* Selected Consultation Configuration Summary */}
      <section className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-slate-900">{session.title}</span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span
            className={`font-semibold ${
              session.mode === 'online' ? 'text-sky-700' : 'text-teal-700'
            }`}
          >
            {session.mode === 'online' ? 'Online Consultation' : 'Face-to-Face Consultation'}
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span>
            Patient: <strong className="text-slate-800">{getLanguageLabel(session.patientLanguage)}</strong>
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ↔
          </span>
          <span>
            Doctor: <strong className="text-slate-800">{getLanguageLabel(session.doctorLanguage)}</strong>
          </span>
        </div>
        <span className="text-slate-500">Microphone remains off until consent is confirmed</span>
      </section>

      {/* Bilingual Consent Disclosure */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="text-xs font-semibold text-teal-700">
            Patient Language · {getLanguageLabel(session.patientLanguage)}
          </div>
          <h2
            className={`text-lg font-bold text-slate-900 ${
              session.patientLanguage === 'te' ? 'telugu-text' : ''
            }`}
          >
            {patientCopy.heading}
          </h2>
          <p
            className={`text-sm text-slate-700 leading-relaxed ${
              session.patientLanguage === 'te' ? 'telugu-text' : ''
            }`}
          >
            {patientCopy.explanation}
          </p>
          <p
            className={`text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3 ${
              session.patientLanguage === 'te' ? 'telugu-text' : ''
            }`}
          >
            {patientCopy.safetyNote}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="text-xs font-semibold text-sky-700">
            Clinician Reference · {getLanguageLabel(session.doctorLanguage)}
          </div>
          <h2 className="text-lg font-bold text-slate-900">{englishCopy.heading}</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            {englishCopy.explanation}
          </p>
          <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
            <p>
              <strong className="text-slate-900">Consultation Workflow:</strong>{' '}
              {session.mode === 'online'
                ? 'Online Telehealth Mode (side-by-side patient & clinician panels with translation confirmation).'
                : 'Face-to-Face Bedside Mode (shared-device turn-by-turn patient & clinician handoff).'}
            </p>
            <p>
              <strong className="text-slate-900">Processing Engine:</strong>{' '}
              {session.processingMode === 'cloud'
                ? 'Server-Side Gemini Cloud (audio sent to secure server route for transcription & translation).'
                : session.processingMode === 'demo'
                  ? 'Demo Mode (local sample translation, no external cloud AI transfer).'
                  : 'Offline Local Mode (local manual drafts stored on device only).'}
            </p>
            <p>
              <strong className="text-slate-900">Safety Boundary:</strong>{' '}
              {englishCopy.safetyNote}
            </p>
          </div>
        </div>
      </section>

      {/* Explicit Consent Checkboxes */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center gap-2 text-slate-900 font-semibold text-base">
          <ShieldCheck className="w-5 h-5 text-teal-700" />
          <span>Required Consent Acknowledgments</span>
        </div>

        <div className="space-y-3.5">
          <label className="flex items-start gap-3 p-3.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
            <input
              type="checkbox"
              checked={audioCaptureAccepted}
              onChange={(e) => setAudioCaptureAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
            />
            <span className="text-sm text-slate-700 leading-relaxed">
              <strong className="font-semibold text-slate-900">
                Audio Recording & Bilingual Translation:
              </strong>{' '}
              The patient consents to recording spoken statements for transcription and translation between{' '}
              {getLanguageLabel(session.patientLanguage)} and{' '}
              {getLanguageLabel(session.doctorLanguage)}.
            </span>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
            <input
              type="checkbox"
              checked={localStorageAccepted}
              onChange={(e) => setLocalStorageAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
            />
            <span className="text-sm text-slate-700 leading-relaxed">
              <strong className="font-semibold text-slate-900">
                Prototype Local Storage Notice:
              </strong>{' '}
              Consultation transcripts, consent timestamp, and clinician-approved summaries are saved locally in this browser for continuity and offline resilience.
            </span>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
            <input
              type="checkbox"
              checked={clinicalVerificationAccepted}
              onChange={(e) => setClinicalVerificationAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
            />
            <span className="text-sm text-slate-700 leading-relaxed">
              <strong className="font-semibold text-slate-900">
                Human Clinical Verification Required:
              </strong>{' '}
              Both parties understand that SwasthyaVoice is a communication assistant only — it does not diagnose illness or prescribe medicines, and all numbers, dosages, allergies, and negations must be verified.
            </span>
          </label>
        </div>

        <div className="pt-2">
          <label
            htmlFor="consent-confirmed-by"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Consent Confirmed By
          </label>
          <input
            id="consent-confirmed-by"
            type="text"
            value={confirmedBy}
            onChange={(e) => setConfirmedBy(e.target.value)}
            className="w-full sm:max-w-md rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
          />
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToSetup}
            className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            Back to Setup
          </button>

          <button
            type="submit"
            disabled={!canProceed}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4" />
            Record Consent & Enter Live Room
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
