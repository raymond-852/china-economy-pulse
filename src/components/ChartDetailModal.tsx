import { useEffect } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  Database,
  ExternalLink,
  Lightbulb,
  X,
} from 'lucide-react';
import type { IndicatorDetail } from '../types';

interface ChartDetailModalProps {
  detail: IndicatorDetail | null;
  onClose: () => void;
}

export function ChartDetailModal({ detail, onClose }: ChartDetailModalProps) {
  useEffect(() => {
    if (!detail) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detail, onClose]);

  if (!detail) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Indicator methodology: ${detail.title}`}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-wider text-blue-600 uppercase">
              Indicator Methodology & Reference
            </p>
            <h2 className="mt-0.5 font-display text-lg font-extrabold text-slate-900">
              {detail.title}
            </h2>
            {detail.subtitle && (
              <p className="mt-0.5 text-xs text-slate-500">{detail.subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close methodology modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
          {/* 1. What It Measures */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <BookOpen className="h-4 w-4 text-blue-600" />
              <span>What It Measures</span>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
              {detail.whatItMeasures}
            </p>
          </div>

          {/* 2. Calculation Method */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <Calculator className="h-4 w-4 text-indigo-600" />
              <span>Calculation Method</span>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
              {detail.calculationMethod}
            </p>
            {detail.formula && (
              <pre className="mt-2.5 overflow-x-auto rounded-lg bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100">
                {detail.formula}
              </pre>
            )}
          </div>

          {/* 3. Business Prospect Implication */}
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
              <Lightbulb className="h-4 w-4 text-emerald-600" />
              <span>Business Prospect Implication</span>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-emerald-950/90">
              {detail.businessImplication}
            </p>
            {detail.keyThreshold && (
              <div className="mt-2.5 inline-flex items-center rounded-lg bg-white/90 px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
                Key Benchmark: {detail.keyThreshold}
              </div>
            )}
          </div>

          {/* 4. Optional Special Data Note */}
          {detail.specialNote && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>Special Data Note</span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-amber-950/90">
                {detail.specialNote}
              </p>
            </div>
          )}

          {/* 5. Official Source & Reference */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <Database className="h-4 w-4 text-slate-600" />
              <span>Official Source & Reference</span>
            </div>
            <dl className="mt-2.5 grid grid-cols-1 gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
              <div>
                <dt className="font-semibold text-slate-500">Publisher</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{detail.sourceName}</dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-500">Series Code</dt>
                <dd className="mt-0.5 font-mono text-[11px] text-slate-800">
                  {detail.seriesCode}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-500">Frequency & Feed</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {detail.frequency} · {detail.origin}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-500">Scorecard Role</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{detail.scoringRole}</dd>
              </div>
            </dl>

            {detail.sourceLinks && detail.sourceLinks.length > 0 && (
              <div className="mt-3 border-t border-slate-200/80 pt-3">
                <p className="text-[11px] font-semibold text-slate-500">
                  Direct Source Links
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {detail.sourceLinks.map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-blue-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800"
                    >
                      <span>{link.label}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
