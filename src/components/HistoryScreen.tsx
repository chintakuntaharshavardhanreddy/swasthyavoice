import {
  ClipboardCheck,
  Download,
  ExternalLink,
  Search,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { getLanguageShortName } from '../data/languages.ts';
import { playTranslatedSpeech } from '../services/aiService.ts';
import { stopActiveSpeechPlayback } from '../services/audioService.ts';
import type { AppSettings, ConsultationSession } from '../types/consultation.ts';
import { MedicalHighlightBar } from './MedicalHighlightBar.tsx';

interface HistoryScreenProps {
  sessions: ConsultationSession[];
  initialSelectedSessionId: string | null;
  settings: AppSettings;
  isOnline: boolean;
  onResumeSession: (sessionId: string) => void;
  onOpenSummary: (sessionId: string) => void;
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function HistoryScreen({
  sessions,
  initialSelectedSessionId,
  settings,
  isOnline,
  onResumeSession,
  onOpenSummary,
}: HistoryScreenProps) {
  const [selectedId, setSelectedId] = useState<string>(
    initialSelectedSessionId || sessions[0]?.id || '',
  );
  const [search, setSearch] = useState('');
  const [playingMsgId, setPlayingMsgId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.referenceCode.toLowerCase().includes(q) ||
        s.messages.some(
          (m) =>
            m.originalText.toLowerCase().includes(q) ||
            m.translatedText.toLowerCase().includes(q),
        ),
    );
  }, [sessions, search]);

  const selectedSession =
    sessions.find((s) => s.id === selectedId) ?? filtered[0] ?? null;

  const handlePlay = async (
    msgId: string,
    text: string,
    lang: ConsultationSession['patientLanguage'],
    role: 'patient' | 'doctor',
    processingMode: ConsultationSession['processingMode'],
  ) => {
    if (playingMsgId === msgId) {
      stopActiveSpeechPlayback();
      setPlayingMsgId(null);
      return;
    }
    setPlayingMsgId(msgId);
    try {
      await playTranslatedSpeech({
        text,
        language: lang,
        speakerRole: role,
        processingMode,
        isOnline,
        speechRate: settings.speechRate,
      });
    } catch {
      // Ignore playback interruption
    } finally {
      setPlayingMsgId(null);
    }
  };

  const handleExportJson = (session: ConsultationSession) => {
    const blob = new Blob([JSON.stringify(session, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${session.referenceCode.toLowerCase()}-transcript.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Conversation History & Bilingual Archive
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Inspect chronological patient and doctor transcripts, consent timestamps, and clinical verification highlights.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Session List */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search transcripts or IDs..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">
                No consultations match your search.
              </p>
            ) : (
              filtered.map((s) => {
                const isSelected = selectedSession?.id === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedId(s.id)}
                    className={`w-full text-left p-4 transition-colors ${
                      isSelected ? 'bg-sky-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-slate-900 truncate">
                        {s.title}
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                        {s.messages.length} turns
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono">{s.referenceCode}</span>
                      <span aria-hidden="true">·</span>
                      <span>{s.mode === 'online' ? 'Online' : 'Face-to-Face'}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {getLanguageShortName(s.patientLanguage)} ↔{' '}
                        {getLanguageShortName(s.doctorLanguage)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Detailed Transcript Panel */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          {!selectedSession ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Select a consultation from the list to view its full bilingual conversation history.
            </div>
          ) : (
            <>
              <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <h2 className="text-lg font-bold text-slate-900">
                    {selectedSession.title}
                  </h2>
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 tabular-nums">
                    <span className="font-mono">{selectedSession.referenceCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {selectedSession.mode === 'online'
                        ? 'Online Consultation'
                        : 'Face-to-Face Consultation'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDateTime(selectedSession.createdAt)}</span>
                  </div>
                  {selectedSession.consent && (
                    <div className="text-xs text-teal-700 flex items-center gap-1.5 pt-1">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Consent confirmed by {selectedSession.consent.confirmedBy} on{' '}
                        {formatDateTime(selectedSession.consent.consentedAt)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleExportJson(selectedSession)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSummary(selectedSession.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg whitespace-nowrap"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    Summary
                  </button>
                  <button
                    type="button"
                    onClick={() => onResumeSession(selectedSession.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Room
                  </button>
                </div>
              </div>

              {selectedSession.messages.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  No messages have been recorded in this consultation yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {selectedSession.messages.map((msg) => (
                    <article key={msg.id} className="p-5 sm:p-6 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-bold ${
                              msg.role === 'patient' ? 'text-sky-800' : 'text-teal-800'
                            }`}
                          >
                            {msg.role === 'patient' ? 'Patient' : 'Doctor'}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {formatDateTime(msg.timestamp)}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-500">
                            {getLanguageShortName(msg.originalLanguage)} →{' '}
                            {getLanguageShortName(msg.translatedLanguage)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handlePlay(
                              msg.id,
                              msg.translatedText,
                              msg.translatedLanguage,
                              msg.role,
                              selectedSession.processingMode,
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          {playingMsgId === msg.id ? 'Stop' : 'Play Translation'}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <p className="text-xs font-medium text-slate-500">
                            Original ({getLanguageShortName(msg.originalLanguage)})
                          </p>
                          <p
                            className={`text-sm text-slate-900 ${
                              msg.originalLanguage === 'te' ? 'telugu-text' : ''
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
                            className={`text-sm font-medium text-slate-900 ${
                              msg.translatedLanguage === 'te' ? 'telugu-text' : ''
                            }`}
                          >
                            {msg.translatedText}
                          </p>
                        </div>
                      </div>

                      {msg.medicalHighlights.length > 0 && (
                        <MedicalHighlightBar highlights={msg.medicalHighlights} compact />
                      )}
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
