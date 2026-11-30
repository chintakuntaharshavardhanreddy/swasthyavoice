import { AlertTriangle, Check } from 'lucide-react';
import type { MedicalHighlight } from '../types/consultation.ts';
import { getHighlightCategoryMeta } from '../utils/medicalSafety.ts';

interface MedicalHighlightBarProps {
  highlights: MedicalHighlight[];
  onToggleVerify?: (index: number) => void;
  compact?: boolean;
}

export function MedicalHighlightBar({
  highlights,
  onToggleVerify,
  compact = false,
}: MedicalHighlightBarProps) {
  if (!highlights || highlights.length === 0) return null;

  return (
    <div
      className={`rounded-lg border border-amber-200 bg-amber-50/60 ${
        compact ? 'p-2.5' : 'p-3.5'
      }`}
    >
      <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 mb-2">
        <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
        <span>Clinical Details Flagged for Verification</span>
      </div>
      <div className="space-y-1.5">
        {highlights.map((item, idx) => {
          const meta = getHighlightCategoryMeta(item.category);
          return (
            <div
              key={`${item.category}-${item.text}-${idx}`}
              className="flex flex-wrap items-center justify-between gap-2 text-xs bg-white border border-slate-200 rounded-md px-2.5 py-1.5"
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-semibold text-slate-700">{meta.label}:</span>
                <span className="font-mono font-semibold text-slate-900">{item.text}</span>
                <span className="text-slate-400" aria-hidden="true">
                  ·
                </span>
                <span className="text-slate-600">{item.note}</span>
              </div>
              {onToggleVerify ? (
                <button
                  type="button"
                  onClick={() => onToggleVerify(idx)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    item.verified
                      ? 'bg-teal-50 text-teal-800 border border-teal-200'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                  }`}
                >
                  <Check className="w-3 h-3" />
                  {item.verified ? 'Verified' : 'Mark Verified'}
                </button>
              ) : (
                <span
                  className={`text-xs font-medium whitespace-nowrap ${
                    item.verified ? 'text-teal-700' : 'text-amber-700'
                  }`}
                >
                  {item.verified ? 'Verified' : 'Check required'}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
