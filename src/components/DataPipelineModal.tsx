import { useEffect } from 'react';
import {
  CheckCircle2,
  Cloud,
  Database,
  ExternalLink,
  HardDrive,
  RefreshCw,
  Terminal,
  X,
} from 'lucide-react';
import type { DashboardPayload } from '../types';
import { formatUtcTimestamp, getFreshnessMeta } from '../utils/format';

interface DataPipelineModalProps {
  open: boolean;
  data: DashboardPayload;
  onClose: () => void;
}

export function DataPipelineModal({ open, data, onClose }: DataPipelineModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const { meta, localConnectors, series, industries } = data;
  const activeLocalCount = localConnectors.filter((c) => c.active).length;
  const industryNameMap = new Map(industries.map((i) => [i.id, i.shortName]));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Data Pipeline & Feed Freshness"
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-200 sm:hidden" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-blue-600" />
              <h2 className="font-display text-lg font-extrabold text-slate-900 sm:text-xl">
                Data Pipeline & Official Feed Status
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              100% real published official & exchange feeds — zero estimated or interpolated figures.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close Data Pipeline modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="space-y-5 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
          {/* 1. 4 Summary Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              <p className="text-[11px] font-semibold text-slate-500">Last Refreshed</p>
              <p className="mt-1 text-xs font-bold text-slate-900 sm:text-sm">
                {formatUtcTimestamp(meta.generatedAt)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              <p className="text-[11px] font-semibold text-slate-500">ETL Mode</p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 uppercase sm:text-sm">
                {meta.etlMode === 'cloud' ? (
                  <Cloud className="h-3.5 w-3.5 text-blue-600" />
                ) : (
                  <HardDrive className="h-3.5 w-3.5 text-emerald-600" />
                )}
                {meta.etlMode}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              <p className="text-[11px] font-semibold text-slate-500">Total Series</p>
              <p className="mt-1 text-base font-extrabold text-slate-900">
                {meta.totalSeries}{' '}
                <span className="text-xs font-medium text-slate-500">active</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              <p className="text-[11px] font-semibold text-slate-500">Local Drops Active</p>
              <p className="mt-1 text-base font-extrabold text-slate-900">
                {activeLocalCount}{' '}
                <span className="text-xs font-medium text-slate-500">
                  / {localConnectors.length}
                </span>
              </p>
            </div>
          </div>

          {/* 2. Latest New Data Updates Banner */}
          {meta.newDataUpdates.length > 0 && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>
                  Latest Run Refreshed {meta.newDataUpdates.length} Indicator(s)
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {meta.newDataUpdates.slice(0, 14).map((u) => (
                  <span
                    key={u.id}
                    className="inline-flex items-center rounded-lg bg-white/90 px-2 py-0.5 text-[11px] font-medium text-emerald-900 ring-1 ring-emerald-200"
                  >
                    {u.title} → <strong className="ml-1">{u.latestDate}</strong>
                  </span>
                ))}
                {meta.newDataUpdates.length > 14 && (
                  <span className="inline-flex items-center rounded-lg bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                    +{meta.newDataUpdates.length - 14} more
                  </span>
                )}
              </div>
            </div>
          )}

          {/* 3. Hybrid Automation Guidance */}
          <div className="rounded-xl border border-blue-200/80 bg-blue-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
              <RefreshCw className="h-4 w-4 text-blue-600" />
              <span>Hybrid GitHub Actions + Local ETL Automation</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-blue-950/90 sm:text-sm">
              GitHub Actions automatically runs <code className="rounded bg-blue-100 px-1 py-0.5 font-mono text-[11px]">--mode cloud</code>{' '}
              every Monday and on the 1st/16th following monthly NBS & PBOC releases—requiring zero API keys. If a
              domestic portal blocks cloud bots or you want to enrich bulletin-only metrics via{' '}
              <code className="rounded bg-blue-100 px-1 py-0.5 font-mono text-[11px]">data/local_drop/*.csv</code>, run:
            </p>
            <div className="mt-2.5 flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100">
              <Terminal className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <code>./scripts/run_local_etl.sh --push</code>
            </div>
          </div>

          {/* 4. Optional Local ETL Connectors */}
          <div>
            <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
              Optional Local ETL CSV Connectors ({localConnectors.length})
            </h3>
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {localConnectors.map((lc) => (
                <div
                  key={lc.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-slate-200/80 bg-white p-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">{lc.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {industryNameMap.get(lc.industry) ?? lc.industry} ·{' '}
                      <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px]">
                        data/local_drop/{lc.filename}
                      </code>
                    </p>
                    <a
                      href={lc.portalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline"
                    >
                      {lc.sourceName}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      lc.active
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                        : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                    }`}
                  >
                    {lc.active ? `Active (${lc.latestDate})` : 'Template Ready'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 5. All Tracked Series Freshness Table */}
          <div>
            <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
              All Tracked Official & Market Series ({series.length})
            </h3>
            <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200/80">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Indicator</th>
                    <th className="px-3 py-2">Origin</th>
                    <th className="px-3 py-2">Latest</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {series.map((s) => {
                    const fm = getFreshnessMeta(s.freshness);
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900">{s.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {industryNameMap.get(s.industry) ?? s.industry} · {s.sourceName}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-slate-600">{s.origin}</td>
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-700">
                          {s.latestDate ?? '—'}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-flex items-center gap-1.5 font-semibold ${fm.textClass}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${fm.dotClass}`} />
                            {fm.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
