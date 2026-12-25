import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Database,
  Flag,
  LayoutGrid,
} from 'lucide-react';
import type {
  DashboardPayload,
  IndicatorDetail,
  NumberedPolicyEvent,
  PolicyEventsPayload,
  Timeframe,
  ViewMode,
} from './types';
import { formatEventDateLabel, getEventsForIndustry } from './utils/events';
import { formatUtcTimestamp, getStatusBadgeStyle } from './utils/format';
import { IndustryIcon } from './components/IndustryIcon';
import { ScorecardGrid } from './components/ScorecardGrid';
import { SectorComparisonChart } from './components/SectorComparisonChart';
import { SeriesChartCard } from './components/SeriesChartCard';
import { PopulationPyramidCard } from './components/PopulationPyramidCard';
import { VitalStatsCards } from './components/VitalStatsCards';
import { ChartDetailModal } from './components/ChartDetailModal';
import { EventDetailModal } from './components/EventDetailModal';
import { DataPipelineModal } from './components/DataPipelineModal';

export default function App() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [eventsPayload, setEventsPayload] = useState<PolicyEventsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<string>('overview');
  const [timeframe, setTimeframe] = useState<Timeframe>('5Y');
  const [viewMode, setViewMode] = useState<ViewMode>('value');
  const [showEvents, setShowEvents] = useState<boolean>(true);

  const [selectedDetail, setSelectedDetail] = useState<IndicatorDetail | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<NumberedPolicyEvent | null>(null);
  const [pipelineOpen, setPipelineOpen] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('./data/dashboard.json').then((r) => {
        if (!r.ok) throw new Error(`Failed to load dashboard.json (${r.status})`);
        return r.json() as Promise<DashboardPayload>;
      }),
      fetch('./data/events.json').then((r) => {
        if (!r.ok) throw new Error(`Failed to load events.json (${r.status})`);
        return r.json() as Promise<PolicyEventsPayload>;
      }),
    ])
      .then(([dash, ev]) => {
        if (!cancelled) {
          setData(dash);
          setEventsPayload(ev);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const scorecardMap = useMemo(() => {
    const map = new Map<string, DashboardPayload['scorecards'][number]>();
    if (data) {
      for (const sc of data.scorecards) map.set(sc.industryId, sc);
    }
    return map;
  }, [data]);

  const activeIndustry = useMemo(() => {
    if (!data || activeTab === 'overview') return null;
    return data.industries.find((i) => i.id === activeTab) ?? null;
  }, [data, activeTab]);

  const activeSeries = useMemo(() => {
    if (!data || !activeIndustry) return [];
    return data.series.filter((s) => s.industry === activeIndustry.id);
  }, [data, activeIndustry]);

  const activeEvents = useMemo(() => {
    if (!eventsPayload || !activeIndustry) return [];
    return getEventsForIndustry(eventsPayload.events, activeIndustry.id);
  }, [eventsPayload, activeIndustry]);

  const handleSelectIndustry = (industryId: string) => {
    setActiveTab(industryId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs">
          <AlertCircle className="mx-auto h-8 w-8 text-rose-500" />
          <h1 className="mt-3 font-display text-lg font-bold text-slate-900">
            Unable to Load China Economy Data
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <span className="text-sm font-semibold text-slate-700">
            Loading China Economy Pulse…
          </span>
        </div>
      </div>
    );
  }

  const overallBadge = getStatusBadgeStyle(data.meta.overallStatus);
  const overallSign = data.meta.overallScore > 0 ? '+' : '';
  const activeScorecard = activeIndustry ? scorecardMap.get(activeIndustry.id) : null;
  const activeBadge = activeScorecard ? getStatusBadgeStyle(activeScorecard.status) : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Sticky Header & Dynamic Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8">
          {/* Top Brand Row */}
          <div className="flex items-center justify-between gap-3 py-3">
            <button
              type="button"
              onClick={() => handleSelectIndustry('overview')}
              className="flex min-w-0 items-center gap-2.5 text-left"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-xs sm:h-10 sm:w-10">
                <Activity className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate font-display text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                  China Economy Pulse
                </h1>
                <p className="hidden text-xs text-slate-500 sm:block">
                  Corporate Business Prospects across {data.meta.totalIndustries} Major Sectors
                </p>
              </div>
            </button>

            <div className="flex items-center gap-2">
              <span
                className={`hidden items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold md:inline-flex ${overallBadge.badge}`}
              >
                <span className={`h-2 w-2 rounded-full ${overallBadge.dot}`} />
                Overall: {data.meta.overallStatus} ({overallSign}
                {data.meta.overallScore.toFixed(1)})
              </span>

              <button
                type="button"
                onClick={() => setPipelineOpen(true)}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 sm:gap-2 sm:px-3"
              >
                <Database className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                <span>
                  <span className="hidden sm:inline">Data </span>Pipeline
                </span>
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                  {data.meta.totalSeries}
                </span>
              </button>
            </div>
          </div>

          {/* Navigation Tab Bar: Horizontal scroll on Mobile/iPad, full wrap on Desktop */}
          <nav
            aria-label="Dashboard sectors"
            className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-2.5 lg:flex-wrap lg:overflow-visible"
          >
            <button
              type="button"
              onClick={() => handleSelectIndustry('overview')}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'overview'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Overview</span>
            </button>

            {data.industries.map((ind) => {
              const isActive = activeTab === ind.id;
              const sc = scorecardMap.get(ind.id);
              const dotClass =
                sc?.status === 'Expanding'
                  ? 'bg-emerald-500'
                  : sc?.status === 'Contracting'
                    ? 'bg-rose-500'
                    : 'bg-amber-500';
              return (
                <button
                  key={ind.id}
                  type="button"
                  onClick={() => handleSelectIndustry(ind.id)}
                  style={isActive ? { backgroundColor: ind.accent } : undefined}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    isActive
                      ? 'text-white shadow-2xs'
                      : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                  }`}
                >
                  <IndustryIcon icon={ind.icon} className="h-3.5 w-3.5" />
                  <span>{ind.shortName}</span>
                  {!isActive && (
                    <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-5 px-3.5 py-5 sm:px-6 sm:py-6 lg:px-8">
        {activeTab === 'overview' ? (
          <>
            {/* Executive Summary Hero Banner */}
            <section className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 p-5 text-white shadow-sm sm:p-6">
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-100 ring-1 ring-white/15">
                    <span className={`h-2 w-2 rounded-full ${overallBadge.dot}`} />
                    China Corporate Outlook: {data.meta.overallStatus} ({overallSign}
                    {data.meta.overallScore.toFixed(1)})
                  </div>
                  <h2 className="mt-3 font-display text-xl font-extrabold tracking-tight sm:text-2xl lg:text-3xl">
                    Tracking China’s Economy & Corporate Business Prospects
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
                    Live official releases from NBS (国家统计局), PBOC (中国人民银行), GAC (海关总署),
                    SAFE, BIS, and World Bank / UN WPP paired with blended onshore A-share & HKEX sector
                    bellwethers across {data.meta.totalSeries} indicators.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2.5 sm:gap-3 lg:min-w-[320px]">
                  <div className="rounded-xl bg-white/10 p-3 text-center ring-1 ring-white/10">
                    <p className="text-[11px] font-semibold text-emerald-300">Expanding</p>
                    <p className="mt-1 font-display text-2xl font-extrabold">
                      {data.meta.statusCounts.expanding}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/10 p-3 text-center ring-1 ring-white/10">
                    <p className="text-[11px] font-semibold text-amber-300">Stable</p>
                    <p className="mt-1 font-display text-2xl font-extrabold">
                      {data.meta.statusCounts.stable}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/10 p-3 text-center ring-1 ring-white/10">
                    <p className="text-[11px] font-semibold text-rose-300">Contracting</p>
                    <p className="mt-1 font-display text-2xl font-extrabold">
                      {data.meta.statusCounts.contracting}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Sector Scorecard Grid */}
            <ScorecardGrid
              scorecards={data.scorecards}
              onSelectIndustry={handleSelectIndustry}
            />

            {/* Cross-Sector Momentum Chart */}
            <SectorComparisonChart
              scorecards={data.scorecards}
              onSelectIndustry={handleSelectIndustry}
              onOpenDetail={setSelectedDetail}
            />
          </>
        ) : activeIndustry ? (
          <>
            {/* Sector Header Banner & Controls */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-6">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                <div className="flex items-start gap-3.5">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs sm:h-12 sm:w-12"
                    style={{ backgroundColor: activeIndustry.accent }}
                  >
                    <IndustryIcon icon={activeIndustry.icon} className="h-5 w-5 sm:h-6 sm:w-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-lg font-extrabold text-slate-900 sm:text-xl">
                        {activeIndustry.name}
                      </h2>
                      {activeScorecard && activeBadge && (
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${activeBadge.badge}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${activeBadge.dot}`} />
                          {activeScorecard.status} (
                          {activeScorecard.prospectScore > 0 ? '+' : ''}
                          {activeScorecard.prospectScore.toFixed(1)})
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                      {activeIndustry.description}
                    </p>
                    {activeScorecard && (
                      <div className="mt-2.5 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
                        <strong className="font-semibold text-slate-900">
                          Prospect Takeaway:{' '}
                        </strong>
                        {activeScorecard.takeaway}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Controls Row */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  {/* Range Segmented Control */}
                  <div
                    className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold"
                    role="group"
                    aria-label="Timeframe range"
                  >
                    {(['1Y', '3Y', '5Y', 'ALL'] as Timeframe[]).map((tf) => (
                      <button
                        key={tf}
                        type="button"
                        onClick={() => setTimeframe(tf)}
                        className={`rounded-lg px-2.5 py-1 transition sm:px-3 ${
                          timeframe === tf
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tf === 'ALL' ? 'All' : tf}
                      </button>
                    ))}
                  </div>

                  {/* View Segmented Control */}
                  <div
                    className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold"
                    role="group"
                    aria-label="Chart view mode"
                  >
                    {(
                      [
                        ['value', 'Level', 'Actual Level'],
                        ['yoy', 'YoY %', 'YoY % Change'],
                        ['pop', 'MoM/QoQ', 'MoM / QoQ %'],
                      ] as [ViewMode, string, string][]
                    ).map(([vm, shortLbl, fullLbl]) => (
                      <button
                        key={vm}
                        type="button"
                        onClick={() => setViewMode(vm)}
                        className={`rounded-lg px-2.5 py-1 transition sm:px-3 ${
                          viewMode === vm
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <span className="sm:hidden">{shortLbl}</span>
                        <span className="hidden sm:inline">{fullLbl}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Events Toggle */}
                {activeEvents.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowEvents((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      showEvents
                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Events: {showEvents ? 'ON' : 'OFF'}
                  </button>
                )}
              </div>

              {/* Highlighted Policies & Events Strip */}
              {showEvents && activeEvents.length > 0 && (
                <div className="mt-3.5 border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                    <Flag className="h-3 w-3 text-amber-500" />
                    <span>Highlighted Policies & Events (Tap for Business Impact)</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {activeEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setSelectedEvent(ev)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50/90 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-slate-300 hover:bg-white hover:shadow-2xs"
                      >
                        <span
                          className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
                          style={{ backgroundColor: ev.color }}
                        >
                          #{ev.badgeIndex}
                        </span>
                        <span className="font-semibold text-slate-900">
                          {ev.shortLabel}
                        </span>
                        <span className="text-slate-400">
                          ({formatEventDateLabel(ev)})
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Metric Cards & Population Hero Grid */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {activeIndustry.id === 'population_labor' && data.populationPyramid && (
                <PopulationPyramidCard
                  data={data.populationPyramid}
                  onOpenDetail={setSelectedDetail}
                />
              )}

              {activeIndustry.id === 'population_labor' && data.vitalStats && (
                <VitalStatsCards
                  data={data.vitalStats}
                  events={activeEvents}
                  showEvents={showEvents}
                  onOpenDetail={setSelectedDetail}
                />
              )}

              {activeSeries.map((s) => (
                <SeriesChartCard
                  key={s.id}
                  series={s}
                  accentColor={activeIndustry.accent}
                  timeframe={timeframe}
                  viewMode={viewMode}
                  events={activeEvents}
                  showEvents={showEvents}
                  onOpenDetail={setSelectedDetail}
                  onOpenEvent={setSelectedEvent}
                />
              ))}
            </div>
          </>
        ) : null}
      </main>

      {/* Footer */}
      <footer className="mt-10 border-t border-slate-200/80 bg-white/80 py-5">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p>
            China Economy Pulse · Official feeds from NBS, PBOC, GAC, SAFE, BIS, World Bank & SSE/SZSE/HKEX.
          </p>
          <p className="font-mono text-[11px]">
            Refreshed {formatUtcTimestamp(data.meta.generatedAt)} ({data.meta.etlMode})
          </p>
        </div>
      </footer>

      {/* Modals (z-50 Pipeline, z-[60] Detail & Event stack cleanly above z-50 enlarged lightboxes) */}
      <DataPipelineModal
        open={pipelineOpen}
        data={data}
        onClose={() => setPipelineOpen(false)}
      />
      <ChartDetailModal
        detail={selectedDetail}
        onClose={() => setSelectedDetail(null)}
      />
      <EventDetailModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
      />
    </div>
  );
}
