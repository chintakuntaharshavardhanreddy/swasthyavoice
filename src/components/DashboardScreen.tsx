import {
  ArrowRight,
  ClipboardCheck,
  Clock,
  Globe,
  Info,
  Search,
  Users,
  Video,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { getLanguageShortName, SUPPORTED_LANGUAGES } from '../data/languages.ts';
import type {
  AppSettings,
  ConsultationMode,
  ConsultationSession,
  LanguageCode,
  ServerHealthStatus,
} from '../types/consultation.ts';

interface DashboardScreenProps {
  sessions: ConsultationSession[];
  settings: AppSettings;
  serverHealth: ServerHealthStatus;
  onStartConsultationWithMode: (
    mode: ConsultationMode,
    patientLang?: LanguageCode,
    doctorLang?: LanguageCode,
  ) => void;
  onOpenSessionRoom: (sessionId: string) => void;
  onOpenSessionHistory: (sessionId: string) => void;
  onOpenSessionSummary: (sessionId: string) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function DashboardScreen({
  sessions,
  settings,
  serverHealth,
  onStartConsultationWithMode,
  onOpenSessionRoom,
  onOpenSessionHistory,
  onOpenSessionSummary,
  onUpdateSettings,
}: DashboardScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | ConsultationMode>('all');
  const [quickPatientLang, setQuickPatientLang] = useState<LanguageCode>(
    settings.defaultPatientLanguage,
  );
  const [quickDoctorLang, setQuickDoctorLang] = useState<LanguageCode>(
    settings.defaultDoctorLanguage,
  );

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (modeFilter !== 'all' && s.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.referenceCode.toLowerCase().includes(q) ||
        s.messages.some(
          (m) =>
            m.originalText.toLowerCase().includes(q) ||
            m.translatedText.toLowerCase().includes(q),
        )
      );
    });
  }, [sessions, searchQuery, modeFilter]);

  const approvedCount = sessions.filter((s) => s.summary?.approved).length;
  const totalMessages = sessions.reduce((acc, s) => acc + s.messages.length, 0);

  return (
    <div className="space-y-8">
      {/* Hero / Workspace Focal Anchor */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <p className="text-sm font-medium text-teal-700">
              Voice-First Multilingual Clinical Communication
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              Bridge Telugu and English consultations with verified voice translation
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Capture patient speech in Telugu, verify clinical details like dosages, allergies, and negations before delivery, and play translated doctor responses aloud.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                onStartConsultationWithMode('online', quickPatientLang, quickDoctorLang)
              }
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap"
            >
              Start Consultation
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                onStartConsultationWithMode('face-to-face', quickPatientLang, quickDoctorLang)
              }
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              Face-to-Face Mode
            </button>
          </div>
        </div>

        {/* Honest AI Engine & Demo Mode Notice */}
        <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 text-sm">
          <div className="flex items-start gap-2.5 text-slate-600">
            <Info className="w-4 h-4 text-sky-700 mt-0.5 shrink-0" />
            <div>
              {serverHealth.geminiConfigured ? (
                <span>
                  <strong className="font-semibold text-slate-900">Server Gemini AI is ready</strong>{' '}
                  for live transcription, clinical translation, and Telugu audio playback. You can also test sample conversations in Demo Mode.
                </span>
              ) : (
                <span>
                  <strong className="font-semibold text-slate-900">
                    Gemini API key not configured on server.
                  </strong>{' '}
                  Demo Mode is ready with sample Telugu-English clinical consultations and full editable transcripts without requiring any API keys.
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0 self-start md:self-auto">
            <button
              type="button"
              onClick={() => onUpdateSettings({ preferredProcessingMode: 'demo' })}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                settings.preferredProcessingMode === 'demo'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Demo Mode
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ preferredProcessingMode: 'cloud' })}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                settings.preferredProcessingMode === 'cloud'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Cloud Gemini
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ preferredProcessingMode: 'offline-local' })}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                settings.preferredProcessingMode === 'offline-local'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Offline Local
            </button>
          </div>
        </div>
      </section>

      {/* Consultation Modes & Language Quick Setup */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center">
              <Video className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">Online Consultation</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Remote telehealth workflow with live voice transcription, confirmation staging before sending to the clinician, and Telugu speech playback.
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-500">
              {getLanguageShortName(quickPatientLang)} ↔ {getLanguageShortName(quickDoctorLang)}
            </span>
            <button
              type="button"
              onClick={() =>
                onStartConsultationWithMode('online', quickPatientLang, quickDoctorLang)
              }
              className="text-sm font-semibold text-sky-700 hover:text-sky-900 inline-flex items-center gap-1 whitespace-nowrap"
            >
              Configure Online
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">Face-to-Face Consultation</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              In-clinic and rural outreach shared-device mode with dedicated Patient and Doctor perspectives plus local offline draft preservation.
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-500">Shared-device bedside layout</span>
            <button
              type="button"
              onClick={() =>
                onStartConsultationWithMode('face-to-face', quickPatientLang, quickDoctorLang)
              }
              className="text-sm font-semibold text-teal-700 hover:text-teal-900 inline-flex items-center gap-1 whitespace-nowrap"
            >
              Configure In-Person
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-slate-900">
              <Globe className="w-4 h-4 text-sky-700" />
              <h2 className="text-base font-semibold">Language Pair</h2>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="dash-patient-lang"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Patient Language
                </label>
                <select
                  id="dash-patient-lang"
                  value={quickPatientLang}
                  onChange={(e) => {
                    const val = e.target.value as LanguageCode;
                    setQuickPatientLang(val);
                    onUpdateSettings({ defaultPatientLanguage: val });
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.name} ({lang.nativeName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="dash-doctor-lang"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Doctor Language
                </label>
                <select
                  id="dash-doctor-lang"
                  value={quickDoctorLang}
                  onChange={(e) => {
                    const val = e.target.value as LanguageCode;
                    setQuickDoctorLang(val);
                    onUpdateSettings({ defaultDoctorLanguage: val });
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.name} ({lang.nativeName})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 tabular-nums">
            <span>{sessions.length} stored sessions</span>
            <span>{approvedCount} approved summaries</span>
          </div>
        </div>
      </section>

      {/* Clean Single-Row Summary Metrics (unboxed hairline strip, no nested cards) */}
      <section className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Consultations Stored Locally</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{sessions.length}</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Translated Exchanges</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{totalMessages}</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Doctor-Approved Summaries</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{approvedCount}</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Active Processing Engine</p>
          <p className="mt-1 text-base font-semibold text-slate-900">
            {settings.preferredProcessingMode === 'cloud'
              ? serverHealth.geminiConfigured
                ? 'Gemini Cloud'
                : 'Cloud (Key Required)'
              : settings.preferredProcessingMode === 'demo'
                ? 'Demo Mode'
                : 'Offline Local'}
          </p>
        </div>
      </section>

      {/* Recent Consultations Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Recent Consultations</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Resume an active session, inspect full bilingual transcripts, or edit doctor summaries.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search symptom or ID..."
                className="pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600 w-52"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'online', 'face-to-face'] as const).map((filterId) => (
                <button
                  key={filterId}
                  type="button"
                  onClick={() => setModeFilter(filterId)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    modeFilter === filterId
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {filterId === 'all'
                    ? 'All'
                    : filterId === 'online'
                      ? 'Online'
                      : 'Face-to-Face'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900">No consultations match your filter</p>
            <p className="text-xs text-slate-500">
              Start a new Telugu-English consultation or clear the search input.
            </p>
            <button
              type="button"
              onClick={() =>
                onStartConsultationWithMode('online', quickPatientLang, quickDoctorLang)
              }
              className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg"
            >
              Start New Consultation
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-6">Consultation</th>
                  <th className="py-3 px-4">Mode & Languages</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Turns</th>
                  <th className="py-3 px-4">Updated</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredSessions.map((session) => (
                  <tr key={session.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-6">
                      <div className="font-semibold text-slate-900">{session.title}</div>
                      <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5 tabular-nums">
                        <span className="font-mono">{session.referenceCode}</span>
                        {session.isDemoSample && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Demo Sample</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      <div className="font-medium text-slate-800">
                        {session.mode === 'online' ? 'Online' : 'Face-to-Face'}
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        {getLanguageShortName(session.patientLanguage)} ↔{' '}
                        {getLanguageShortName(session.doctorLanguage)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      <span
                        className={`font-medium ${
                          session.summary?.approved
                            ? 'text-teal-700'
                            : session.status === 'active'
                              ? 'text-sky-700'
                              : 'text-slate-600'
                        }`}
                      >
                        {session.summary?.approved
                          ? 'Summary Approved'
                          : session.status === 'active'
                            ? 'In Progress'
                            : 'Pending Summary'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {session.messages.length}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTime(session.updatedAt)}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onOpenSessionRoom(session.id)}
                          className="text-xs font-semibold text-sky-700 hover:text-sky-900"
                        >
                          Open Room
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenSessionHistory(session.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          History
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenSessionSummary(session.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          Summary
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
