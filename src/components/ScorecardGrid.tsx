import { ArrowRight } from 'lucide-react';
import type { Scorecard } from '../types';
import { formatDelta, formatValue, getStatusBadgeStyle } from '../utils/format';
import { IndustryIcon } from './IndustryIcon';
import { Sparkline } from './Sparkline';

interface ScorecardGridProps {
  scorecards: Scorecard[];
  onSelectIndustry: (industryId: string) => void;
}

export function ScorecardGrid({ scorecards, onSelectIndustry }: ScorecardGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {scorecards.map((sc) => {
        const badge = getStatusBadgeStyle(sc.status);
        const kpi = sc.primaryKpi;
        const scoreSign = sc.prospectScore > 0 ? '+' : '';

        return (
          <button
            key={sc.industryId}
            type="button"
            onClick={() => onSelectIndustry(sc.industryId)}
            className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md sm:p-5"
          >
            <div>
              {/* Top Row: Icon + Name + Status Badge */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
                    style={{ backgroundColor: sc.accent }}
                  >
                    <IndustryIcon icon={sc.icon} className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-sm font-bold text-slate-900 group-hover:text-blue-700">
                      {sc.name}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {sc.seriesCount} tracked charts
                    </p>
                  </div>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.badge}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                  {sc.status}
                </span>
              </div>

              {/* Primary KPI */}
              {kpi && (
                <div className="mt-3.5 rounded-xl bg-slate-50/90 px-3 py-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-[11px] font-medium text-slate-500">
                      {kpi.label}
                    </p>
                    <span className="shrink-0 font-mono text-[10px] text-slate-400">
                      {kpi.date}
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span className="font-display text-lg font-extrabold tracking-tight text-slate-900">
                      {formatValue(kpi.value, kpi.unit)}
                      {kpi.unit !== '%' && (
                        <span className="ml-1 text-[11px] font-semibold text-slate-500">
                          {kpi.unit}
                        </span>
                      )}
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        (kpi.yoy ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {formatDelta(kpi.yoy, kpi.isRate)} YoY
                    </span>
                  </div>
                </div>
              )}

              {/* Sparkline */}
              <div className="mt-3">
                <Sparkline
                  points={sc.sparkline}
                  color={sc.accent}
                  id={sc.industryId}
                />
              </div>

              {/* Executive Takeaway */}
              <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                {sc.takeaway}
              </p>
            </div>

            {/* Footer */}
            <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
              <span className="font-semibold text-slate-500">
                Score:{' '}
                <strong className="text-slate-900">
                  {scoreSign}
                  {sc.prospectScore.toFixed(1)}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-blue-600 transition group-hover:translate-x-0.5">
                Explore {sc.shortName}
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
