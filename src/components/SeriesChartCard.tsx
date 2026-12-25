import { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Cloud, Database, Flag, HardDrive, Info, Maximize2 } from 'lucide-react';
import type {
  IndicatorDetail,
  NumberedPolicyEvent,
  SeriesItem,
  Timeframe,
  ViewMode,
} from '../types';
import { getIndicatorDetail } from '../data/indicatorDetails';
import { formatEventDateLabel } from '../utils/events';
import { downloadChartPng, downloadCsv } from '../utils/export';
import {
  formatDelta,
  formatValue,
  getDeltaColorClass,
  getFreshnessMeta,
  sliceObservationsByTimeframe,
} from '../utils/format';
import { buildSeriesChartOption } from '../utils/seriesChartOptions';
import { ChartModalShell } from './ChartModalShell';

interface SeriesChartCardProps {
  series: SeriesItem;
  accentColor: string;
  timeframe: Timeframe;
  viewMode: ViewMode;
  events: NumberedPolicyEvent[];
  showEvents: boolean;
  onOpenDetail: (detail: IndicatorDetail) => void;
  onOpenEvent: (ev: NumberedPolicyEvent) => void;
}

export function SeriesChartCard({
  series,
  accentColor,
  timeframe,
  viewMode,
  events,
  showEvents,
  onOpenDetail,
  onOpenEvent,
}: SeriesChartCardProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const modalContainerRef = useRef<HTMLDivElement>(null);
  const modalChartRef = useRef<echarts.ECharts | null>(null);

  const [isCompact, setIsCompact] = useState(false);
  const [enlarged, setEnlarged] = useState(false);
  const [modalTimeframe, setModalTimeframe] = useState<Timeframe>(timeframe);
  const [modalViewMode, setModalViewMode] = useState<ViewMode>(viewMode);
  const [modalShowEvents, setModalShowEvents] = useState<boolean>(showEvents);

  const openModal = () => {
    setModalTimeframe(timeframe);
    setModalViewMode(viewMode);
    setModalShowEvents(showEvents);
    setEnlarged(true);
  };

  const visibleObs = useMemo(
    () => sliceObservationsByTimeframe(series.observations, timeframe, series.frequency),
    [series.observations, timeframe, series.frequency]
  );

  const modalVisibleObs = useMemo(
    () =>
      sliceObservationsByTimeframe(series.observations, modalTimeframe, series.frequency),
    [series.observations, modalTimeframe, series.frequency]
  );

  // Card ECharts lifecycle
  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el) return;
    const chart = echarts.init(el);
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 500;
      setIsCompact(w < 420);
      chart.resize();
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.dispose();
    };
  }, []);

  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el) return;
    const chart = echarts.getInstanceByDom(el);
    if (!chart) return;
    const opt = buildSeriesChartOption({
      series,
      observations: visibleObs,
      accentColor,
      viewMode,
      events,
      showEvents,
      isCompact,
      enableDataZoom: false,
    });
    chart.setOption(opt, true);
  }, [series, visibleObs, accentColor, viewMode, events, showEvents, isCompact]);

  // Modal ECharts lifecycle
  useEffect(() => {
    if (!enlarged) return;
    const el = modalContainerRef.current;
    if (!el) return;
    const chart = echarts.init(el);
    modalChartRef.current = chart;
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.dispose();
      modalChartRef.current = null;
    };
  }, [enlarged]);

  useEffect(() => {
    if (!enlarged || !modalChartRef.current) return;
    const opt = buildSeriesChartOption({
      series,
      observations: modalVisibleObs,
      accentColor,
      viewMode: modalViewMode,
      events,
      showEvents: modalShowEvents,
      isCompact: false,
      enableDataZoom: true,
    });
    modalChartRef.current.setOption(opt, true);
  }, [
    enlarged,
    series,
    modalVisibleObs,
    accentColor,
    modalViewMode,
    events,
    modalShowEvents,
  ]);

  const popLabel =
    series.frequency === 'quarterly'
      ? 'QoQ'
      : series.frequency === 'annual'
        ? 'YoY'
        : 'MoM';
  const freshnessMeta = getFreshnessMeta(series.freshness);
  const yoyColor = getDeltaColorClass(series.latestYoy, series.polarity);
  const popColor = getDeltaColorClass(series.latestPop, series.polarity);

  const OriginIcon =
    series.origin === 'Local ETL'
      ? HardDrive
      : series.origin.includes('API')
        ? Cloud
        : Database;

  const handleDownloadCsv = () => {
    downloadCsv(
      [
        'Date',
        `${series.title} (${series.unit})`,
        series.isRate ? 'YoY Change (pp)' : 'YoY % Change',
        series.isRate ? `${popLabel} Change (pp)` : `${popLabel} % Change`,
      ],
      modalVisibleObs.map((o) => [o.date, o.value, o.yoy, o.pop]),
      series.title
    );
  };

  return (
    <>
      <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:shadow-md sm:p-5">
        <div>
          {/* Header Row */}
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <div className="flex items-start gap-2">
                <button
                  type="button"
                  onClick={() => onOpenDetail(getIndicatorDetail(series))}
                  className="group/title inline-flex items-start gap-1.5 text-left font-display text-sm font-bold text-slate-900 hover:text-blue-700 sm:text-[15px]"
                >
                  <span>{series.title}</span>
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover/title:text-blue-600" />
                </button>
              </div>
              <p className="mt-0.5 text-xs leading-snug text-slate-500">
                {series.subtitle}
              </p>
            </div>

            {/* KPI Pill + Expand Button */}
            <div className="flex items-start justify-between gap-2 sm:justify-end">
              <div className="rounded-xl bg-slate-50 px-3 py-2 text-right">
                <div className="font-display text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                  {formatValue(series.latestValue, series.unit)}
                  {series.unit !== '%' && (
                    <span className="ml-1 text-[11px] font-semibold text-slate-500">
                      {series.unit}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center justify-end gap-1 text-[11px] font-semibold">
                  <span
                    className={`${yoyColor} ${
                      viewMode === 'yoy'
                        ? 'rounded-md bg-white px-1.5 py-0.5 shadow-2xs ring-1 ring-slate-200/90'
                        : ''
                    }`}
                  >
                    YoY {formatDelta(series.latestYoy, series.isRate)}
                  </span>
                  {series.frequency !== 'annual' && (
                    <>
                      <span className="text-slate-300">·</span>
                      <span
                        className={`${popColor} ${
                          viewMode === 'pop'
                            ? 'rounded-md bg-white px-1.5 py-0.5 shadow-2xs ring-1 ring-slate-200/90'
                            : ''
                        }`}
                      >
                        {popLabel} {formatDelta(series.latestPop, series.isRate)}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={openModal}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                aria-label={`Enlarge ${series.title}`}
                title="Enlarge chart"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Chart Canvas */}
          <div
            ref={chartContainerRef}
            className="mt-3 h-[230px] w-full sm:h-[260px] lg:h-[280px]"
          />

          {/* Optional Blended China Equity Constituents Strip */}
          {series.constituents && series.constituents.length > 0 && (
            <div className="mt-2.5 rounded-xl bg-slate-50/80 px-3 py-2">
              <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                Tracked SSE / SZSE / HKEX Leaders (1Y YoY)
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {series.constituents.map((c) => {
                  const pos = (c.yoyPct ?? 0) >= 0;
                  return (
                    <span
                      key={c.symbol}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200/80"
                      title={`${c.ticker} (${c.symbol}) · Latest: ${c.latestPrice} (${c.latestDate})`}
                    >
                      <span className="font-semibold text-slate-900">{c.ticker}</span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {c.symbol}
                      </span>
                      <span
                        className={`font-bold ${
                          c.yoyPct === null
                            ? 'text-slate-400'
                            : pos
                              ? 'text-emerald-600'
                              : 'text-rose-600'
                        }`}
                      >
                        {c.yoyPct === null
                          ? 'N/A'
                          : `${c.yoyPct > 0 ? '+' : ''}${c.yoyPct.toFixed(1)}%`}
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Card Footer */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
          <div className="flex min-w-0 items-center gap-1.5">
            <OriginIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate font-medium text-slate-600">{series.origin}</span>
            <span className="text-slate-300">•</span>
            <span className="truncate">{series.sourceName}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="font-mono text-[10px] text-slate-500">
              Latest: {series.latestDate ?? '—'}
            </span>
            <span className={`inline-flex items-center gap-1 font-semibold ${freshnessMeta.textClass}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${freshnessMeta.dotClass}`} />
              {freshnessMeta.label}
            </span>
          </div>
        </div>
      </article>

      {/* Enlarged Lightbox Modal */}
      <ChartModalShell
        open={enlarged}
        title={series.title}
        subtitle={series.subtitle}
        onClose={() => setEnlarged(false)}
        onOpenMethodology={() => onOpenDetail(getIndicatorDetail(series))}
        onDownloadPng={() => downloadChartPng(modalChartRef.current, series.title)}
        onDownloadCsv={handleDownloadCsv}
      >
        {/* Independent Local Controls */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              {(['1Y', '3Y', '5Y', 'ALL'] as Timeframe[]).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setModalTimeframe(tf)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    modalTimeframe === tf
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tf === 'ALL' ? 'All' : tf}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              {(
                [
                  ['value', 'Actual Level'],
                  ['yoy', 'YoY % Change'],
                  ['pop', series.frequency === 'quarterly' ? 'QoQ %' : 'MoM / QoQ %'],
                ] as [ViewMode, string][]
              ).map(([vm, label]) => (
                <button
                  key={vm}
                  type="button"
                  onClick={() => setModalViewMode(vm)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    modalViewMode === vm
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {events.length > 0 && (
            <button
              type="button"
              onClick={() => setModalShowEvents((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                modalShowEvents
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              Events: {modalShowEvents ? 'ON' : 'OFF'}
            </button>
          )}
        </div>

        {/* Tappable Policy Pills inside Enlarged Modal */}
        {modalShowEvents && events.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            {events.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => onOpenEvent(ev)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-slate-300 hover:bg-white"
              >
                <span
                  className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
                  style={{ backgroundColor: ev.color }}
                >
                  #{ev.badgeIndex}
                </span>
                <span className="font-semibold text-slate-900">{ev.shortLabel}</span>
                <span className="text-slate-400">({formatEventDateLabel(ev)})</span>
              </button>
            ))}
          </div>
        )}

        <div
          ref={modalContainerRef}
          className="h-[46vh] min-h-[340px] w-full sm:h-[54vh]"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
          <span>
            Source: <strong className="text-slate-700">{series.sourceName}</strong> ({series.sourceCode})
          </span>
          <span>
            Latest: <strong className="font-mono text-slate-700">{series.latestDate ?? '—'}</strong> ·
            Drag slider or scroll to zoom
          </span>
        </div>
      </ChartModalShell>
    </>
  );
}
