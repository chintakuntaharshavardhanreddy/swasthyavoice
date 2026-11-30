import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { getLanguageShortName } from '../data/languages.ts';
import { generateConsultationSummary, ServiceApiError } from '../services/aiService.ts';
import type {
  AppSettings,
  ConsultationSession,
  ConsultationSummary,
} from '../types/consultation.ts';

interface SummaryScreenProps {
  session: ConsultationSession;
  settings: AppSettings;
  isOnline: boolean;
  onSaveSummary: (summary: ConsultationSummary, markApproved?: boolean) => void;
  onSwitchToDemoAndGenerate: () => void;
  onBackToRoom: () => void;
}

type SummaryArrayField =
  | 'patientReportedSymptoms'
  | 'durationAndSeverity'
  | 'relevantPatientResponses'
  | 'doctorObservations'
  | 'doctorProvidedAdvice'
  | 'unresolvedQuestions';

const SUMMARY_SECTIONS: Array<{
  field: SummaryArrayField;
  title: string;
  placeholder: string;
}> = [
  {
    field: 'patientReportedSymptoms',
    title: '1. Patient-Reported Symptoms',
    placeholder: 'Add symptom reported by patient...',
  },
  {
    field: 'durationAndSeverity',
    title: '2. Symptom Duration & Severity',
    placeholder: 'Add onset duration, frequency, or pain scale...',
  },
  {
    field: 'relevantPatientResponses',
    title: '3. Relevant Patient Responses',
    placeholder: 'Add allergy disclosures, denials/negations, or prior self-medication...',
  },
  {
    field: 'doctorObservations',
    title: '4. Doctor Observations',
    placeholder: 'Add clinician observation or clarifying note...',
  },
  {
    field: 'doctorProvidedAdvice',
    title: '5. Doctor-Provided Advice',
    placeholder: 'Add clinician-stated guidance or follow-up instructions...',
  },
  {
    field: 'unresolvedQuestions',
    title: '6. Unresolved Questions',
    placeholder: 'Add open questions requiring follow-up...',
  },
];

function createEmptyManualSummary(): ConsultationSummary {
  return {
    generatedAt: new Date().toISOString(),
    providerUsed: 'manual',
    patientReportedSymptoms: [''],
    durationAndSeverity: [''],
    relevantPatientResponses: [''],
    doctorObservations: [''],
    doctorProvidedAdvice: [''],
    unresolvedQuestions: [''],
    verificationFlags: [],
    approved: false,
    doctorNotes: '',
  };
}

export function SummaryScreen({
  session,
  settings,
  isOnline,
  onSaveSummary,
  onSwitchToDemoAndGenerate,
  onBackToRoom,
}: SummaryScreenProps) {
  const [draftSummary, setDraftSummary] = useState<ConsultationSummary | null>(
    session.summary,
  );
  const [clinicianName, setClinicianName] = useState(
    session.summary?.approvedBy || settings.clinicianName || 'Dr. Ananya Rao',
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [copiedNotice, setCopiedNotice] = useState(false);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setError(null);
    try {
      const generated = await generateConsultationSummary({
        patientLanguage: session.patientLanguage,
        doctorLanguage: session.doctorLanguage,
        mode: session.mode,
        messages: session.messages,
        processingMode: session.processingMode,
        isOnline,
      });
      setDraftSummary(generated);
      onSaveSummary(generated, false);
    } catch (err) {
      const code = err instanceof ServiceApiError ? err.code : 'SUMMARY_ERROR';
      const message =
        err instanceof Error ? err.message : 'Unable to generate summary right now.';
      setError({ code, message });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpdateItem = (field: SummaryArrayField, index: number, value: string) => {
    if (!draftSummary) return;
    const nextList = [...draftSummary[field]];
    nextList[index] = value;
    const updated: ConsultationSummary = {
      ...draftSummary,
      [field]: nextList,
      approved: false,
    };
    setDraftSummary(updated);
    onSaveSummary(updated, false);
  };

  const handleAddItem = (field: SummaryArrayField) => {
    if (!draftSummary) return;
    const updated: ConsultationSummary = {
      ...draftSummary,
      [field]: [...draftSummary[field], ''],
      approved: false,
    };
    setDraftSummary(updated);
    onSaveSummary(updated, false);
  };

  const handleRemoveItem = (field: SummaryArrayField, index: number) => {
    if (!draftSummary) return;
    const updated: ConsultationSummary = {
      ...draftSummary,
      [field]: draftSummary[field].filter((_, i) => i !== index),
      approved: false,
    };
    setDraftSummary(updated);
    onSaveSummary(updated, false);
  };

  const handleApproveSummary = () => {
    if (!draftSummary) return;
    const cleaned: ConsultationSummary = {
      ...draftSummary,
      patientReportedSymptoms: draftSummary.patientReportedSymptoms.filter((s) => s.trim()),
      durationAndSeverity: draftSummary.durationAndSeverity.filter((s) => s.trim()),
      relevantPatientResponses: draftSummary.relevantPatientResponses.filter((s) => s.trim()),
      doctorObservations: draftSummary.doctorObservations.filter((s) => s.trim()),
      doctorProvidedAdvice: draftSummary.doctorProvidedAdvice.filter((s) => s.trim()),
      unresolvedQuestions: draftSummary.unresolvedQuestions.filter((s) => s.trim()),
      approved: true,
      approvedBy: clinicianName.trim() || 'Attending Clinician',
      approvedAt: new Date().toISOString(),
    };
    setDraftSummary(cleaned);
    onSaveSummary(cleaned, true);
  };

  const handleReopenForEdit = () => {
    if (!draftSummary) return;
    const reopened = { ...draftSummary, approved: false };
    setDraftSummary(reopened);
    onSaveSummary(reopened, false);
  };

  const buildPlainTextHandoff = (summary: ConsultationSummary) => {
    const lines = [
      `SwasthyaVoice Clinical Communication Summary`,
      `Reference: ${session.referenceCode} | Mode: ${session.mode} | Languages: ${getLanguageShortName(session.patientLanguage)} <-> ${getLanguageShortName(session.doctorLanguage)}`,
      `Status: ${summary.approved ? `Approved by ${summary.approvedBy} (${summary.approvedAt})` : 'Draft (Pending Doctor Approval)'}`,
      `Notice: Communication summary only — no AI diagnosis or automatic prescription generation.`,
      '',
      ...SUMMARY_SECTIONS.flatMap((sec) => [
        sec.title,
        ...summary[sec.field].map((item) => `  - ${item}`),
        '',
      ]),
    ];
    if (summary.doctorNotes?.trim()) {
      lines.push(`Clinician Notes: ${summary.doctorNotes.trim()}`);
    }
    return lines.join('\n');
  };

  const handleCopySummary = async () => {
    if (!draftSummary) return;
    try {
      await navigator.clipboard.writeText(buildPlainTextHandoff(draftSummary));
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2200);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleExportSummary = () => {
    if (!draftSummary) return;
    const blob = new Blob(
      [
        JSON.stringify(
          {
            referenceCode: session.referenceCode,
            title: session.title,
            mode: session.mode,
            patientLanguage: session.patientLanguage,
            doctorLanguage: session.doctorLanguage,
            summary: draftSummary,
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${session.referenceCode.toLowerCase()}-summary.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 tabular-nums">
            <span className="font-mono">{session.referenceCode}</span>
            <span aria-hidden="true">·</span>
            <span>{session.title}</span>
            <span aria-hidden="true">·</span>
            <span>{session.messages.length} conversation turns</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Consultation Summary & Doctor Approval
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onBackToRoom}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            Back to Live Room
          </button>
          <button
            type="button"
            disabled={isGenerating || session.messages.length === 0}
            onClick={handleGenerate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:bg-slate-300 rounded-lg transition-colors whitespace-nowrap"
          >
            {isGenerating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            {draftSummary ? 'Regenerate Summary' : 'Generate Summary'}
          </button>
        </div>
      </div>

      {/* Explicit Clinical Safety Boundary */}
      <div className="rounded-xl border border-sky-200 bg-sky-50/60 px-5 py-3.5 flex items-start gap-3 text-xs text-sky-950">
        <ShieldAlert className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="font-semibold">Clinical Documentation Scope:</strong> This summary organizes only statements spoken during the consultation. SwasthyaVoice does not generate medical diagnoses or prescriptions. Clinician review and explicit approval are required before saving or sharing.
        </p>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 space-y-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
            <p>{error.message}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {error.code === 'API_KEY_NOT_CONFIGURED' && (
              <button
                type="button"
                onClick={onSwitchToDemoAndGenerate}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Switch Session to Demo Mode
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const blank = createEmptyManualSummary();
                setDraftSummary(blank);
                setError(null);
              }}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
            >
              Create Manual Summary Draft
            </button>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!draftSummary ? (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            No consultation summary generated yet
          </h2>
          <p className="text-sm text-slate-600 max-w-lg mx-auto">
            Generate a structured summary from the {session.messages.length} recorded bilingual exchanges, or start an editable manual clinical summary.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              disabled={isGenerating || session.messages.length === 0}
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:bg-slate-300 rounded-lg"
            >
              {isGenerating && <Loader2 className="w-4 h-4 animate-spin" />}
              Generate Structured Summary
            </button>
            <button
              type="button"
              onClick={() => setDraftSummary(createEmptyManualSummary())}
              className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
            >
              Write Summary Manually
            </button>
          </div>
        </section>
      ) : (
        <div className="space-y-6">
          {/* Approval Banner if Approved */}
          {draftSummary.approved && (
            <div className="rounded-xl border border-teal-200 bg-teal-50/70 px-5 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-sm text-teal-950">
                <CheckCircle2 className="w-5 h-5 text-teal-700 shrink-0" />
                <div>
                  <p className="font-semibold">
                    Summary Approved by {draftSummary.approvedBy}
                  </p>
                  <p className="text-xs text-teal-800 tabular-nums">
                    Locked on{' '}
                    {draftSummary.approvedAt
                      ? new Intl.DateTimeFormat('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        }).format(new Date(draftSummary.approvedAt))
                      : 'just now'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleReopenForEdit}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-900 bg-white border border-teal-300 hover:bg-teal-100 rounded-lg"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Revision
                </button>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                >
                  {copiedNotice ? <Check className="w-3.5 h-3.5 text-teal-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedNotice ? 'Copied' : 'Copy Text'}
                </button>
                <button
                  type="button"
                  onClick={handleExportSummary}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export JSON
                </button>
              </div>
            </div>
          )}

          {/* Verification Flags */}
          {draftSummary.verificationFlags.length > 0 && (
            <section className="rounded-xl border border-amber-200 bg-amber-50/70 p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-950">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>High-Risk Medical Details to Verify Before Approval</span>
              </div>
              <ul className="list-disc pl-5 space-y-1 text-xs text-amber-950">
                {draftSummary.verificationFlags.map((flag, idx) => (
                  <li key={idx}>{flag}</li>
                ))}
              </ul>
            </section>
          )}

          {/* 6 Structured Editable Sections */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {SUMMARY_SECTIONS.map((sec) => {
              const items = draftSummary[sec.field];
              return (
                <section
                  key={sec.field}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-slate-900">{sec.title}</h2>
                    {!draftSummary.approved && (
                      <button
                        type="button"
                        onClick={() => handleAddItem(sec.field)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    )}
                  </div>

                  {items.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">No items recorded.</p>
                  ) : (
                    <div className="space-y-2">
                      {items.map((item, idx) =>
                        draftSummary.approved ? (
                          <p
                            key={idx}
                            className="text-sm text-slate-800 leading-relaxed pl-3 border-l border-slate-200"
                          >
                            {item}
                          </p>
                        ) : (
                          <div key={idx} className="flex items-start gap-2">
                            <input
                              type="text"
                              value={item}
                              onChange={(e) =>
                                handleUpdateItem(sec.field, idx, e.target.value)
                              }
                              placeholder={sec.placeholder}
                              className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(sec.field, idx)}
                              aria-label="Remove item"
                              className="p-2 text-slate-400 hover:text-rose-600 rounded-lg"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ),
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          {/* Clinician Notes & Approval Signature Bar */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <label
                htmlFor="summary-doctor-notes"
                className="block text-sm font-semibold text-slate-900 mb-1.5"
              >
                Additional Clinician Notes (Optional)
              </label>
              <textarea
                id="summary-doctor-notes"
                rows={2}
                disabled={draftSummary.approved}
                value={draftSummary.doctorNotes ?? ''}
                onChange={(e) => {
                  const updated = { ...draftSummary, doctorNotes: e.target.value };
                  setDraftSummary(updated);
                  onSaveSummary(updated, false);
                }}
                placeholder="Add clinical handoff context or verification notes..."
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 disabled:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>

            {!draftSummary.approved && (
              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="flex-1 max-w-sm">
                  <label
                    htmlFor="approving-clinician"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Approving Clinician Name
                  </label>
                  <input
                    id="approving-clinician"
                    type="text"
                    value={clinicianName}
                    onChange={(e) => setClinicianName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                  >
                    {copiedNotice ? <Check className="w-3.5 h-3.5 text-teal-700" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedNotice ? 'Copied Draft' : 'Copy Draft'}
                  </button>
                  <button
                    type="button"
                    onClick={handleApproveSummary}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Approve & Save Summary
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
