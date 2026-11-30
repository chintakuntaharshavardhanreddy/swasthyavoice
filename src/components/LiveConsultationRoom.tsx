import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Cloud,
  HardDrive,
  Languages,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  DEMO_DOCTOR_SAMPLES,
  DEMO_PATIENT_SAMPLES,
  type DemoUtteranceSample,
} from '../data/demoScenarios.ts';
import { getLanguageLabel, getLanguageShortName } from '../data/languages.ts';
import {
  playTranslatedSpeech,
  ServiceApiError,
  transcribeAudioUtterance,
  translateUtterance,
} from '../services/aiService.ts';
import {
  ConsultationAudioRecorder,
  queryMicrophonePermission,
  stopActiveSpeechPlayback,
  type MicPermissionState,
} from '../services/audioService.ts';
import {
  clearUnsentDraft,
  loadUnsentDrafts,
  saveUnsentDraft,
} from '../services/storage.ts';
import type {
  AppSettings,
  ConfidenceLevel,
  ConsultationMessage,
  ConsultationSession,
  MedicalHighlight,
  MessageProviderTag,
  ProcessingMode,
  ServerHealthStatus,
  SpeakerRole,
} from '../types/consultation.ts';
import { extractLocalMedicalHighlights } from '../utils/medicalSafety.ts';
import { MedicalHighlightBar } from './MedicalHighlightBar.tsx';

interface LiveConsultationRoomProps {
  session: ConsultationSession;
  settings: AppSettings;
  serverHealth: ServerHealthStatus;
  isOnline: boolean;
  onAddMessage: (message: ConsultationMessage) => void;
  onUpdateMessage: (messageId: string, patch: Partial<ConsultationMessage>) => void;
  onUpdateSession: (patch: Partial<ConsultationSession>) => void;
  onGoToSummary: () => void;
}

interface DraftUtteranceState {
  originalText: string;
  translatedText: string;
  backTranslation: string;
  confidence: ConfidenceLevel;
  isCodeMixed: boolean;
  uncertaintyNotes: string[];
  audioWarnings: string[];
  medicalHighlights: MedicalHighlight[];
  editedManually: boolean;
  providerUsed: MessageProviderTag;
  isTranscribing: boolean;
  isTranslating: boolean;
  error: { code: string; message: string } | null;
}

function createEmptyDraft(): DraftUtteranceState {
  return {
    originalText: '',
    translatedText: '',
    backTranslation: '',
    confidence: 'high',
    isCodeMixed: false,
    uncertaintyNotes: [],
    audioWarnings: [],
    medicalHighlights: [],
    editedManually: false,
    providerUsed: 'demo-mode',
    isTranscribing: false,
    isTranslating: false,
    error: null,
  };
}

function formatClockTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function LiveConsultationRoom({
  session,
  settings,
  serverHealth,
  isOnline,
  onAddMessage,
  onUpdateMessage,
  onUpdateSession,
  onGoToSummary,
}: LiveConsultationRoomProps) {
  const [perspective, setPerspective] = useState<'dual' | 'patient' | 'doctor'>(() =>
    session.mode === 'face-to-face' ? 'patient' : 'dual',
  );
  const [micPermission, setMicPermission] = useState<MicPermissionState>('prompt');
  const [recordingRole, setRecordingRole] = useState<SpeakerRole | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [liveAudioLevel, setLiveAudioLevel] = useState(0);
  const [liveNoisyWarning, setLiveNoisyWarning] = useState(false);

  const [patientDraft, setPatientDraft] = useState<DraftUtteranceState>(() => createEmptyDraft());
  const [doctorDraft, setDoctorDraft] = useState<DraftUtteranceState>(() => createEmptyDraft());

  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [playbackNotice, setPlaybackNotice] = useState<string | null>(null);
  const [retryingMessageId, setRetryingMessageId] = useState<string | null>(null);

  const recorderRef = useRef<ConsultationAudioRecorder | null>(null);
  const timerRef = useRef<number | null>(null);

  // Restore any locally persisted unsent drafts for this session
  useEffect(() => {
    const drafts = loadUnsentDrafts();
    const patSaved = drafts[`${session.id}:patient`];
    const docSaved = drafts[`${session.id}:doctor`];
    if (patSaved?.originalText) {
      setPatientDraft((prev) => ({
        ...prev,
        originalText: patSaved.originalText,
        medicalHighlights: extractLocalMedicalHighlights(patSaved.originalText, ''),
      }));
    }
    if (docSaved?.originalText) {
      setDoctorDraft((prev) => ({
        ...prev,
        originalText: docSaved.originalText,
        medicalHighlights: extractLocalMedicalHighlights(docSaved.originalText, ''),
      }));
    }
  }, [session.id]);

  // Query initial microphone permission & cleanup on unmount
  useEffect(() => {
    queryMicrophonePermission().then(setMicPermission);
    return () => {
      recorderRef.current?.cancel();
      if (timerRef.current) window.clearInterval(timerRef.current);
      stopActiveSpeechPlayback();
    };
  }, []);

  const getDraftSetter = (role: SpeakerRole) =>
    role === 'patient' ? setPatientDraft : setDoctorDraft;

  const getDraftValue = (role: SpeakerRole) =>
    role === 'patient' ? patientDraft : doctorDraft;

  const getRoleLanguages = (role: SpeakerRole) => ({
    sourceLanguage: role === 'patient' ? session.patientLanguage : session.doctorLanguage,
    targetLanguage: role === 'patient' ? session.doctorLanguage : session.patientLanguage,
  });

  const runTranslation = async (
    role: SpeakerRole,
    sourceText: string,
    existingWarnings: string[] = [],
    editedManually = false,
  ) => {
    const trimmed = sourceText.trim();
    const setDraft = getDraftSetter(role);
    if (!trimmed) {
      setDraft((prev) => ({
        ...prev,
        translatedText: '',
        error: { code: 'EMPTY_TEXT', message: 'Enter or record speech before translating.' },
      }));
      return;
    }

    const { sourceLanguage, targetLanguage } = getRoleLanguages(role);

    setDraft((prev) => ({
      ...prev,
      originalText: trimmed,
      editedManually: editedManually || prev.editedManually,
      isTranslating: true,
      error: null,
      audioWarnings: existingWarnings.length > 0 ? existingWarnings : prev.audioWarnings,
    }));

    try {
      const outcome = await translateUtterance({
        text: trimmed,
        sourceLanguage,
        targetLanguage,
        speakerRole: role,
        conversationContext: session.messages,
        processingMode: session.processingMode,
        isOnline,
      });

      setDraft((prev) => ({
        ...prev,
        translatedText: outcome.translatedText,
        backTranslation: outcome.backTranslation,
        confidence: outcome.confidence,
        isCodeMixed: outcome.isCodeMixed,
        uncertaintyNotes: outcome.uncertaintyNotes,
        medicalHighlights: outcome.medicalHighlights,
        providerUsed: outcome.providerUsed,
        isTranslating: false,
        error: null,
      }));
    } catch (err) {
      const code = err instanceof ServiceApiError ? err.code : 'TRANSLATION_ERROR';
      const message =
        err instanceof Error
          ? err.message
          : 'Could not translate this statement. Your original text is preserved.';
      setDraft((prev) => ({
        ...prev,
        isTranslating: false,
        medicalHighlights: extractLocalMedicalHighlights(trimmed, prev.translatedText),
        error: { code, message },
      }));
    }
  };

  const handleToggleRecording = async (role: SpeakerRole) => {
    const setDraft = getDraftSetter(role);

    // Stop active recording
    if (recordingRole === role && recorderRef.current) {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setRecordingRole(null);
      setLiveAudioLevel(0);
      setLiveNoisyWarning(false);

      setDraft((prev) => ({ ...prev, isTranscribing: true, error: null }));

      try {
        const captured = await recorderRef.current.stop();
        recorderRef.current = null;

        const { sourceLanguage } = getRoleLanguages(role);
        const transcription = await transcribeAudioUtterance({
          audioBase64: captured.audioBase64,
          mimeType: captured.mimeType,
          interimTranscript: captured.interimTranscript,
          browserConfidence: captured.browserConfidence,
          audioWarnings: captured.diagnostics.warnings,
          expectedLanguage: sourceLanguage,
          speakerRole: role,
          processingMode: session.processingMode,
          isOnline,
        });

        saveUnsentDraft({
          sessionId: session.id,
          role,
          originalText: transcription.transcript,
          updatedAt: new Date().toISOString(),
        });

        setDraft((prev) => ({
          ...prev,
          originalText: transcription.transcript,
          confidence: transcription.confidence,
          isCodeMixed: transcription.isCodeMixed,
          audioWarnings: transcription.warnings,
          providerUsed: transcription.providerUsed,
          isTranscribing: false,
          error: null,
        }));

        if (transcription.transcript.trim()) {
          if (session.processingMode === 'offline-local' || !isOnline) {
            setDraft((prev) => ({
              ...prev,
              medicalHighlights: extractLocalMedicalHighlights(transcription.transcript, ''),
              error: {
                code: 'OFFLINE_MODEL_UNAVAILABLE',
                message:
                  'Local offline translation model is not installed. You can edit this transcript and save it to the offline outbox.',
              },
            }));
          } else {
            await runTranslation(role, transcription.transcript, transcription.warnings, false);
          }
        }
      } catch (err) {
        const code = err instanceof ServiceApiError ? err.code : 'TRANSCRIBE_ERROR';
        const message =
          err instanceof Error
            ? err.message
            : 'Audio transcription failed. You can retry or type the transcript manually.';
        setDraft((prev) => ({
          ...prev,
          isTranscribing: false,
          error: { code, message },
        }));
      }
      return;
    }

    // Cancel any other active recording before starting
    if (recordingRole && recorderRef.current) {
      recorderRef.current.cancel();
      recorderRef.current = null;
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }

    stopActiveSpeechPlayback();
    setSpeakingMessageId(null);

    const { sourceLanguage } = getRoleLanguages(role);
    const recorder = new ConsultationAudioRecorder();
    recorderRef.current = recorder;

    try {
      await recorder.start({
        language: sourceLanguage,
        noiseSensitivity: settings.noiseWarningSensitivity,
        onLevel: (level, noisy) => {
          setLiveAudioLevel(level);
          setLiveNoisyWarning(noisy);
        },
        onInterimTranscript: (interim) => {
          if (interim) {
            setDraft((prev) => ({
              ...prev,
              originalText: interim,
            }));
          }
        },
      });
      setMicPermission('granted');
      setRecordingRole(role);
      setRecordingSeconds(0);
      setDraft((prev) => ({ ...prev, error: null, audioWarnings: [] }));
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((sec) => sec + 1);
      }, 1000);
    } catch (err) {
      recorderRef.current = null;
      const errMsg = err instanceof Error ? err.message : '';
      if (errMsg === 'MIC_PERMISSION_DENIED') {
        setMicPermission('denied');
        setDraft((prev) => ({
          ...prev,
          error: {
            code: 'MIC_PERMISSION_DENIED',
            message:
              'Microphone access was blocked by the browser. Enable microphone permissions in your browser bar, or type / pick a Demo Mode utterance below.',
          },
        }));
      } else if (errMsg === 'MIC_UNSUPPORTED' || errMsg === 'MIC_NOT_FOUND') {
        setMicPermission('unsupported');
        setDraft((prev) => ({
          ...prev,
          error: {
            code: errMsg,
            message:
              'No working microphone was detected on this device. You can type directly or load a sample utterance below.',
          },
        }));
      } else {
        setDraft((prev) => ({
          ...prev,
          error: {
            code: 'MIC_ERROR',
            message:
              'Could not start audio capture. Check microphone settings or enter the transcript manually.',
          },
        }));
      }
    }
  };

  const handleLoadDemoSample = async (role: SpeakerRole, sample: DemoUtteranceSample) => {
    const setDraft = getDraftSetter(role);
    const { sourceLanguage, targetLanguage } = getRoleLanguages(role);
    saveUnsentDraft({
      sessionId: session.id,
      role,
      originalText: sample.originalText,
      updatedAt: new Date().toISOString(),
    });

    if (
      session.processingMode === 'demo' &&
      sample.sourceLang === sourceLanguage &&
      sample.targetLang === targetLanguage
    ) {
      setDraft({
        originalText: sample.originalText,
        translatedText: sample.translatedText,
        backTranslation: sample.backTranslation,
        confidence: sample.confidence,
        isCodeMixed: sample.isCodeMixed,
        uncertaintyNotes: [
          ...sample.uncertaintyNotes,
          'Demo Mode sample loaded — review highlights or edit text before confirming.',
        ],
        audioWarnings: [],
        medicalHighlights: sample.medicalHighlights.map((h) => ({ ...h })),
        editedManually: false,
        providerUsed: 'demo-mode',
        isTranscribing: false,
        isTranslating: false,
        error: null,
      });
    } else {
      // Run through active engine for Cloud, Offline, or other language pairs
      setDraft({
        ...createEmptyDraft(),
        originalText: sample.originalText,
      });
      await runTranslation(role, sample.originalText, [], false);
    }
  };

  const handleConfirmAndSend = async (role: SpeakerRole, queueOffline = false) => {
    const draft = getDraftValue(role);
    const setDraft = getDraftSetter(role);
    const trimmedOriginal = draft.originalText.trim();
    if (!trimmedOriginal) return;

    const { sourceLanguage, targetLanguage } = getRoleLanguages(role);

    const newMessage: ConsultationMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role,
      originalText: trimmedOriginal,
      originalLanguage: sourceLanguage,
      translatedText: queueOffline
        ? '[Queued offline — pending translation once online or local model installed]'
        : draft.translatedText.trim() || trimmedOriginal,
      translatedLanguage: targetLanguage,
      backTranslation: draft.backTranslation || undefined,
      timestamp: new Date().toISOString(),
      confidence: queueOffline ? 'low' : draft.confidence,
      isCodeMixed: draft.isCodeMixed,
      uncertaintyNotes: queueOffline
        ? ['Saved locally offline. Click Retry Translation once connected.']
        : draft.uncertaintyNotes,
      audioWarnings: draft.audioWarnings,
      medicalHighlights: draft.medicalHighlights,
      editedManually: draft.editedManually,
      providerUsed: queueOffline ? 'offline-manual' : draft.providerUsed,
      status: queueOffline ? 'queued-offline' : 'confirmed',
    };

    onAddMessage(newMessage);
    clearUnsentDraft(session.id, role);
    setDraft(createEmptyDraft());

    // Optional auto-play translated Telugu for patient when doctor sends a response
    if (
      role === 'doctor' &&
      !queueOffline &&
      settings.autoPlayDoctorTranslation &&
      newMessage.translatedText
    ) {
      await handleSpeakText(
        newMessage.id,
        newMessage.translatedText,
        newMessage.translatedLanguage,
        'doctor',
      );
    }
  };

  const handleSpeakText = async (
    keyId: string,
    text: string,
    language: ConsultationSession['patientLanguage'],
    role: SpeakerRole,
  ) => {
    if (!text.trim()) return;
    if (speakingMessageId === keyId) {
      stopActiveSpeechPlayback();
      setSpeakingMessageId(null);
      return;
    }

    setSpeakingMessageId(keyId);
    setPlaybackNotice(null);
    try {
      const result = await playTranslatedSpeech({
        text,
        language,
        speakerRole: role,
        processingMode: session.processingMode,
        isOnline,
        speechRate: settings.speechRate,
      });
      if (result.notice) {
        setPlaybackNotice(result.notice);
      }
    } catch (err) {
      setPlaybackNotice(
        err instanceof Error
          ? err.message
          : 'Audio playback could not start on this browser.',
      );
    } finally {
      setSpeakingMessageId(null);
    }
  };

  const handleRetryQueuedMessage = async (msg: ConsultationMessage) => {
    setRetryingMessageId(msg.id);
    try {
      const outcome = await translateUtterance({
        text: msg.originalText,
        sourceLanguage: msg.originalLanguage,
        targetLanguage: msg.translatedLanguage,
        speakerRole: msg.role,
        conversationContext: session.messages,
        processingMode: session.processingMode,
        isOnline,
      });

      onUpdateMessage(msg.id, {
        translatedText: outcome.translatedText,
        backTranslation: outcome.backTranslation,
        confidence: outcome.confidence,
        isCodeMixed: outcome.isCodeMixed,
        uncertaintyNotes: outcome.uncertaintyNotes,
        medicalHighlights: outcome.medicalHighlights,
        providerUsed: outcome.providerUsed,
        status: 'confirmed',
        errorMessage: undefined,
      });
    } catch (err) {
      onUpdateMessage(msg.id, {
        status: 'failed',
        errorMessage:
          err instanceof Error ? err.message : 'Retry failed. Please check connection.',
      });
    } finally {
      setRetryingMessageId(null);
    }
  };

  const handleSwitchProcessingMode = (nextMode: ProcessingMode) => {
    onUpdateSession({ processingMode: nextMode });
  };

  const toggleDraftHighlightVerify = (role: SpeakerRole, index: number) => {
    const setDraft = getDraftSetter(role);
    setDraft((prev) => ({
      ...prev,
      medicalHighlights: prev.medicalHighlights.map((h, i) =>
        i === index ? { ...h, verified: !h.verified } : h,
      ),
    }));
  };

  const renderSpeakerPanel = (role: SpeakerRole) => {
    const isPatient = role === 'patient';
    const draft = getDraftValue(role);
    const setDraft = getDraftSetter(role);
    const { sourceLanguage, targetLanguage } = getRoleLanguages(role);
    const isRecordingThis = recordingRole === role;
    const samples =
      sourceLanguage === 'te'
        ? DEMO_PATIENT_SAMPLES
        : sourceLanguage === 'en'
          ? DEMO_DOCTOR_SAMPLES
          : [];
    const isOfflineUnavailable = session.processingMode === 'offline-local' || !isOnline;

    return (
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col gap-4">
        {/* Panel Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isPatient ? 'Patient Speaking' : 'Doctor Responding'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Speaks {getLanguageLabel(sourceLanguage)} → Translates to{' '}
              {getLanguageShortName(targetLanguage)}
            </p>
          </div>
          <span
            className={`text-xs font-semibold ${
              isPatient ? 'text-sky-700' : 'text-teal-700'
            }`}
          >
            {isPatient ? 'Patient-to-Doctor' : 'Doctor-to-Patient'}
          </span>
        </div>

        {/* Large Accessible Microphone Control */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            type="button"
            onClick={() => handleToggleRecording(role)}
            disabled={draft.isTranscribing}
            className={`flex-1 min-h-[64px] px-5 py-3.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-3 transition-colors ${
              isRecordingThis
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : isPatient
                  ? 'bg-sky-700 hover:bg-sky-800 text-white'
                  : 'bg-teal-600 hover:bg-teal-700 text-white'
            } disabled:opacity-60`}
          >
            {isRecordingThis ? (
              <>
                <Square className="w-5 h-5 fill-current shrink-0" />
                <span>
                  Stop Recording ({String(Math.floor(recordingSeconds / 60)).padStart(2, '0')}:
                  {String(recordingSeconds % 60).padStart(2, '0')})
                </span>
              </>
            ) : draft.isTranscribing ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                <span>Transcribing {getLanguageShortName(sourceLanguage)} Audio...</span>
              </>
            ) : (
              <>
                {micPermission === 'denied' ? (
                  <MicOff className="w-5 h-5 shrink-0" />
                ) : (
                  <Mic className="w-5 h-5 shrink-0" />
                )}
                <span>
                  {isPatient
                    ? `Speak in ${getLanguageShortName(sourceLanguage)}`
                    : `Doctor Speak (${getLanguageShortName(sourceLanguage)})`}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Live Microphone Level & Background Noise Diagnostic */}
        {isRecordingThis && (
          <div className="space-y-2 rounded-lg bg-slate-50 border border-slate-200 p-3">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>Live Microphone Input Level</span>
              <span className="font-mono tabular-nums">
                {Math.round(liveAudioLevel * 100)}%
              </span>
            </div>
            <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${
                  liveNoisyWarning ? 'bg-amber-500' : isPatient ? 'bg-sky-600' : 'bg-teal-600'
                }`}
                style={{ width: `${Math.max(4, Math.min(100, Math.round(liveAudioLevel * 100)))}%` }}
              />
            </div>
            {liveNoisyWarning && (
              <div className="flex items-center gap-1.5 text-xs text-amber-800 font-medium">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Background noise or audio clipping detected — speak steadily and review transcript afterward.
                </span>
              </div>
            )}
          </div>
        )}

        {/* Quick Sample Clinical Phrases matched to speaker's selected language */}
        {samples.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-500">
              Quick {getLanguageShortName(sourceLanguage)}{' '}
              {isPatient ? 'Patient' : 'Doctor'} Sample Utterances
            </div>
            <div className="flex flex-wrap gap-1.5">
              {samples.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleLoadDemoSample(role, sample)}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-sky-50 hover:text-sky-800 border border-slate-200 rounded-lg transition-colors text-left"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Editable Transcript Box */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`transcript-${role}`}
              className="text-xs font-semibold text-slate-700"
            >
              Original {getLanguageShortName(sourceLanguage)} Transcript (Editable)
            </label>
            <button
              type="button"
              disabled={!draft.originalText.trim() || draft.isTranslating}
              onClick={() =>
                runTranslation(role, draft.originalText, draft.audioWarnings, true)
              }
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:text-sky-900 disabled:text-slate-300"
            >
              {draft.isTranslating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Languages className="w-3.5 h-3.5" />
              )}
              {draft.translatedText ? 'Re-translate' : 'Translate'}
            </button>
          </div>
          <textarea
            id={`transcript-${role}`}
            rows={3}
            value={draft.originalText}
            onChange={(e) => {
              const nextVal = e.target.value;
              setDraft((prev) => ({
                ...prev,
                originalText: nextVal,
                editedManually: true,
              }));
              saveUnsentDraft({
                sessionId: session.id,
                role,
                originalText: nextVal,
                updatedAt: new Date().toISOString(),
              });
            }}
            placeholder={
              sourceLanguage === 'te'
                ? 'Speak or type Telugu (e.g., నాకు మూడు రోజులుగా కడుపు నొప్పిగా ఉంది.)'
                : `Speak or type ${getLanguageShortName(sourceLanguage)} ${
                    isPatient ? 'patient statement' : 'clinician question or advice'
                  }...`
            }
            className={`w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600 ${
              sourceLanguage === 'te' ? 'telugu-text' : ''
            }`}
          />
        </div>

        {/* Error & Retry Box */}
        {draft.error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-900 space-y-2.5"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">{draft.error.message}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {draft.originalText.trim() && !isOfflineUnavailable && (
                <button
                  type="button"
                  onClick={() => runTranslation(role, draft.originalText, draft.audioWarnings, true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-rose-300 text-rose-900 font-semibold hover:bg-rose-100"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry Request
                </button>
              )}
              {draft.error.code === 'API_KEY_NOT_CONFIGURED' && (
                <button
                  type="button"
                  onClick={() => handleSwitchProcessingMode('demo')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sky-700 text-white font-semibold hover:bg-sky-800"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Switch to Demo Mode
                </button>
              )}
              {draft.originalText.trim() && isOfflineUnavailable && (
                <button
                  type="button"
                  onClick={() => handleConfirmAndSend(role, true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-white font-semibold hover:bg-slate-800"
                >
                  <HardDrive className="w-3.5 h-3.5" />
                  Save to Local Offline Outbox
                </button>
              )}
            </div>
          </div>
        )}

        {/* Audio & Confidence Warnings */}
        {(draft.audioWarnings.length > 0 ||
          draft.uncertaintyNotes.length > 0 ||
          draft.isCodeMixed ||
          draft.confidence === 'low') && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-950 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 font-semibold text-amber-900">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>
                Verification & Quality Notices
                {draft.confidence === 'low' && ' · Low Confidence'}
                {draft.isCodeMixed && ' · Mixed Language Detected'}
              </span>
            </div>
            <ul className="list-disc pl-5 space-y-1 text-amber-900">
              {draft.audioWarnings.map((w, i) => (
                <li key={`aw-${i}`}>{w}</li>
              ))}
              {draft.uncertaintyNotes.map((n, i) => (
                <li key={`un-${i}`}>{n}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Translated Staging Preview (Before Confirming & Sending) */}
        {(draft.translatedText || draft.isTranslating) && (
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800">
                Translated {getLanguageShortName(targetLanguage)} Preview (Verify before sending)
              </span>
              <span className="text-slate-500">
                Confidence: <strong className="text-slate-800 capitalize">{draft.confidence}</strong>
                {' · '}
                {draft.providerUsed === 'gemini-cloud'
                  ? 'Gemini Cloud'
                  : draft.providerUsed === 'demo-mode'
                    ? 'Demo Mode'
                    : 'Offline'}
              </span>
            </div>

            {draft.isTranslating ? (
              <div className="flex items-center gap-2 text-sm text-slate-600 py-2">
                <Loader2 className="w-4 h-4 animate-spin text-sky-700" />
                <span>Translating while preserving duration, severity, dosages & negations...</span>
              </div>
            ) : (
              <>
                <textarea
                  rows={2}
                  value={draft.translatedText}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      translatedText: e.target.value,
                      editedManually: true,
                    }))
                  }
                  aria-label={`Translated ${getLanguageShortName(targetLanguage)} preview`}
                  className={`w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600 ${
                    targetLanguage === 'te' ? 'telugu-text' : ''
                  }`}
                />

                {settings.showBackTranslation && draft.backTranslation && (
                  <p
                    className={`text-xs text-slate-600 ${
                      sourceLanguage === 'te' ? 'telugu-text' : ''
                    }`}
                  >
                    <strong className="text-slate-700">Back-translation check:</strong>{' '}
                    {draft.backTranslation}
                  </p>
                )}

                {!isPatient && draft.translatedText && (
                  <button
                    type="button"
                    onClick={() =>
                      handleSpeakText(
                        `draft-${role}`,
                        draft.translatedText,
                        targetLanguage,
                        'doctor',
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    {speakingMessageId === `draft-${role}`
                      ? 'Stop Audio Preview'
                      : `Play ${getLanguageShortName(targetLanguage)} Audio Preview`}
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {/* Medical Highlights Verification */}
        <MedicalHighlightBar
          highlights={draft.medicalHighlights}
          onToggleVerify={(idx) => toggleDraftHighlightVerify(role, idx)}
          compact
        />

        {/* Confirmation & Send Footer */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={!draft.originalText && !draft.translatedText}
            onClick={() => {
              setDraft(createEmptyDraft());
              clearUnsentDraft(session.id, role);
            }}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 disabled:opacity-40"
          >
            Clear Draft
          </button>

          <div className="flex items-center gap-2">
            {isOfflineUnavailable && draft.originalText.trim() && (
              <button
                type="button"
                onClick={() => handleConfirmAndSend(role, true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-lg transition-colors whitespace-nowrap"
              >
                <HardDrive className="w-3.5 h-3.5" />
                Queue Offline Draft
              </button>
            )}

            <button
              type="button"
              disabled={
                !draft.originalText.trim() ||
                !draft.translatedText.trim() ||
                draft.isTranslating ||
                draft.isTranscribing
              }
              onClick={() => handleConfirmAndSend(role, false)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white rounded-lg transition-colors whitespace-nowrap disabled:bg-slate-300 disabled:cursor-not-allowed ${
                isPatient
                  ? 'bg-sky-700 hover:bg-sky-800'
                  : 'bg-teal-600 hover:bg-teal-700'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              {isPatient ? 'Confirm & Send to Doctor' : 'Confirm & Send to Patient'}
            </button>
          </div>
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-6">
      {/* Consultation Room Control Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-900">
              {session.mode === 'online' ? 'Online Consultation' : 'Face-to-Face Bedside Mode'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {getLanguageShortName(session.patientLanguage)} ↔{' '}
              {getLanguageShortName(session.doctorLanguage)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{session.referenceCode}</span>
            {session.consent && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-teal-700 font-medium inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Consent Recorded
                </span>
              </>
            )}
          </div>
          <h1 className="text-lg font-bold text-slate-900">{session.title}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* View Perspective Switcher */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'dual', label: 'Dual View' },
                { id: 'patient', label: 'Patient View' },
                { id: 'doctor', label: 'Doctor View' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPerspective(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  perspective === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Processing Engine Selector */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => handleSwitchProcessingMode('cloud')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                session.processingMode === 'cloud'
                  ? 'bg-white text-sky-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" />
              Cloud Gemini
            </button>
            <button
              type="button"
              onClick={() => handleSwitchProcessingMode('demo')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                session.processingMode === 'demo'
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Demo Mode
            </button>
            <button
              type="button"
              onClick={() => handleSwitchProcessingMode('offline-local')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                session.processingMode === 'offline-local'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5" />
              Offline Local
            </button>
          </div>
        </div>
      </section>

      {/* Honest Processing Mode Contextual Notice */}
      {session.processingMode === 'cloud' && !serverHealth.geminiConfigured && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-950">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>Gemini API key not configured on server.</strong> Cloud AI translation will return an unavailable error until configured. Switch to Demo Mode for immediate end-to-end Telugu-English testing.
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleSwitchProcessingMode('demo')}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg whitespace-nowrap shrink-0"
          >
            Enable Demo Mode
          </button>
        </div>
      )}

      {session.processingMode === 'offline-local' && (
        <div className="rounded-xl border border-slate-300 bg-slate-100/80 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-800">
          <div className="flex items-center gap-2.5">
            <WifiOff className="w-4 h-4 text-slate-700 shrink-0" />
            <span>
              <strong>Local Offline Speech Models Not Installed:</strong> Cloud API calls are intentionally disabled in Offline Local mode. You can capture or type transcripts and queue them locally until online.
            </span>
          </div>
        </div>
      )}

      {playbackNotice && (
        <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-900 flex items-center justify-between gap-3">
          <span>{playbackNotice}</span>
          <button
            type="button"
            onClick={() => setPlaybackNotice(null)}
            className="font-semibold text-sky-800 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Face-to-Face Shared-Device Turn Handoff Bar */}
      {session.mode === 'face-to-face' && (
        <section className="rounded-xl border border-teal-200 bg-teal-50/50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-teal-950">
            <strong className="font-semibold">Face-to-Face Bedside Workflow:</strong>{' '}
            {perspective === 'patient'
              ? `Patient turn active (${getLanguageShortName(session.patientLanguage)}). Pass the device to the clinician after confirming.`
              : perspective === 'doctor'
                ? `Doctor turn active (${getLanguageShortName(session.doctorLanguage)}). Play translated audio or pass back to the patient.`
                : 'Viewing both panels together. Switch to single-speaker turn view for bedside handoff.'}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPerspective(perspective === 'patient' ? 'doctor' : 'patient')}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
            >
              {perspective === 'patient' ? 'Pass Device to Doctor' : 'Pass Device to Patient'}
            </button>
          </div>
        </section>
      )}

      {/* Voice Interaction Panels */}
      <div
        className={`grid gap-6 ${
          perspective === 'dual' ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1 max-w-3xl mx-auto'
        }`}
      >
        {(perspective === 'dual' || perspective === 'patient') && renderSpeakerPanel('patient')}
        {(perspective === 'dual' || perspective === 'doctor') && renderSpeakerPanel('doctor')}
      </div>

      {/* Live Chronological Bilingual Conversation History */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Live Conversation Transcript ({session.messages.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chronological bilingual record maintaining context across turns. Play audio in Telugu or English at any time.
            </p>
          </div>
          <button
            type="button"
            disabled={session.messages.length === 0}
            onClick={onGoToSummary}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            Generate Clinical Summary
          </button>
        </div>

        {session.messages.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-900">No confirmed messages yet</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Use the microphone button or select a Quick Sample Utterance above, verify the translation and medical highlights, and click Confirm & Send.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {session.messages.map((msg) => {
              const isPatientMsg = msg.role === 'patient';
              const isPlaying = speakingMessageId === msg.id;
              return (
                <article
                  key={msg.id}
                  className={`p-5 sm:p-6 space-y-3 ${
                    isPatientMsg ? 'bg-white' : 'bg-slate-50/50'
                  }`}
                >
                  {/* Message Meta Row (Unboxed typography with · separators) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-bold ${
                          isPatientMsg ? 'text-sky-800' : 'text-teal-800'
                        }`}
                      >
                        {isPatientMsg ? 'Patient' : 'Doctor'}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {formatClockTime(msg.timestamp)}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-500">
                        {getLanguageShortName(msg.originalLanguage)} →{' '}
                        {getLanguageShortName(msg.translatedLanguage)}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-500">
                        {msg.providerUsed === 'gemini-cloud'
                          ? 'Gemini Cloud'
                          : msg.providerUsed === 'demo-mode'
                            ? 'Demo Mode'
                            : 'Offline Outbox'}
                      </span>
                      {msg.editedManually && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-600 font-medium">Edited</span>
                        </>
                      )}
                      {msg.isCodeMixed && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-amber-700 font-medium">Mixed Language</span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {msg.status !== 'confirmed' && (
                        <button
                          type="button"
                          disabled={retryingMessageId === msg.id}
                          onClick={() => handleRetryQueuedMessage(msg)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 hover:bg-amber-100"
                        >
                          <RefreshCw
                            className={`w-3 h-3 ${
                              retryingMessageId === msg.id ? 'animate-spin' : ''
                            }`}
                          />
                          Retry Translation
                        </button>
                      )}

                      {msg.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSpeakText(
                              msg.id,
                              msg.translatedText,
                              msg.translatedLanguage,
                              msg.role,
                            )
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap ${
                            isPlaying
                              ? 'bg-teal-700 text-white border-teal-700'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          {isPlaying
                            ? 'Stop Audio'
                            : `Play ${getLanguageShortName(msg.translatedLanguage)}`}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Bilingual Side-by-Side Text */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-500">
                        Original ({getLanguageShortName(msg.originalLanguage)})
                      </p>
                      <p
                        className={`text-sm text-slate-900 leading-relaxed ${
                          msg.originalLanguage === 'te' ? 'telugu-text text-[15px]' : ''
                        }`}
                      >
                        {msg.originalText}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-500">
                        Translated ({getLanguageShortName(msg.translatedLanguage)})
                      </p>
                      <p
                        className={`text-sm font-medium text-slate-900 leading-relaxed ${
                          msg.translatedLanguage === 'te' ? 'telugu-text text-[15px]' : ''
                        }`}
                      >
                        {msg.translatedText}
                      </p>
                    </div>
                  </div>

                  {msg.errorMessage && (
                    <p className="text-xs text-rose-700 font-medium">{msg.errorMessage}</p>
                  )}

                  {msg.medicalHighlights.length > 0 && (
                    <MedicalHighlightBar
                      highlights={msg.medicalHighlights}
                      onToggleVerify={(idx) => {
                        const updated = msg.medicalHighlights.map((h, i) =>
                          i === idx ? { ...h, verified: !h.verified } : h,
                        );
                        onUpdateMessage(msg.id, { medicalHighlights: updated });
                      }}
                      compact
                    />
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
