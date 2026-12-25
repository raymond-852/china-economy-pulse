import { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Cloud, Info, Maximize2 } from 'lucide-react';
import type {
  IndicatorDetail,
  NumberedPolicyEvent,
  VitalBirthDeathRateRow,
  VitalMarriageDivorceRow,
  VitalStatsData,
} from '../types';
import { STATIC_INDICATOR_DETAILS } from '../data/indicatorDetails';
import { resolvePeriodRange } from '../utils/events';
import { downloadChartPng, downloadCsv } from '../utils/export';
import { ChartModalShell } from './ChartModalShell';

interface VitalStatsCardsProps {
  data: VitalStatsData;
  events: NumberedPolicyEvent[];
  showEvents: boolean;
  onOpenDetail: (detail: IndicatorDetail) => void;
}

function buildPeriodMarkArea(
  dates: string[],
  events: NumberedPolicyEvent[],
  showEvents: boolean
) {
  if (!showEvents || events.length === 0) return undefined;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const areas: any[] = [];
  for (const ev of events) {
    if (ev.kind === 'period') {
      const r = resolvePeriodRange(ev, dates, 'annual');
      if (r) {
        areas.push([
          {
            name: ev.shortLabel,
            xAxis: r[0],
            itemStyle: { color: `${ev.color}14` },
            label: { show: true, position: 'insideTop', color: ev.color, fontSize: 10, fontWeight: 600 },
          },
          { xAxis: r[1] },
        ]);
      }
    }
  }
  return areas.length ? { silent: true, data: areas } : undefined;
}

function buildBirthDeathOption(
  rows: VitalBirthDeathRateRow[],
  events: NumberedPolicyEvent[],
  showEvents: boolean,
  isCompact: boolean
): echarts.EChartsOption {
  const years = rows.map((r) => r.year);
  const markArea = buildPeriodMarkArea(years, events, showEvents);

  return {
    animationDuration: 350,
    grid: { top: 38, right: isCompact ? 42 : 52, bottom: 28, left: isCompact ? 42 : 50 },
    legend: {
      top: 0,
      itemWidth: 12,
      itemHeight: 8,
      textStyle: { color: '#475569', fontSize: isCompact ? 10 : 11 },
    },
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: 'rgba(15, 23, 42, 0.94)',
      borderWidth: 0,
      textStyle: { color: '#f8fafc', fontSize: 12 },
      formatter: (params: unknown) => {
        const arr = Array.isArray(params) ? params : [params];
        const idx = (arr[0] as { dataIndex?: number } | undefined)?.dataIndex;
        if (idx === undefined || !rows[idx]) return '';
        const r = rows[idx];
        const ngColor = r.naturalGrowthRate >= 0 ? '#34d399' : '#fb7185';
        return [
          `<div style="font-weight:700;margin-bottom:4px;color:#e2e8f0">${r.year}</div>`,
          `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:#e2e8f0"><span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:#0284c7;border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>Birth Rate:</span><strong>${r.birthRate.toFixed(2)}‰</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:#e2e8f0"><span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:#64748b;border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>Death Rate:</span><strong>${r.deathRate.toFixed(2)}‰</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:2px"><span style="color:#e2e8f0"><span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:#059669;border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>Natural Growth:</span><strong style="color:${ngColor}">${r.naturalGrowthRate > 0 ? '+' : ''}${r.naturalGrowthRate.toFixed(2)}‰</strong></div>`,
        ].join('');
      },
    },
    xAxis: {
      type: 'category',
      data: years,
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: { color: '#64748b', fontSize: 11 },
    },
    yAxis: [
      {
        type: 'value',
        name: 'Rate (‰)',
        nameTextStyle: { color: '#475569', fontSize: 10, fontWeight: 600 },
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLabel: { color: '#64748b', fontSize: 10, formatter: (v: number) => `${v}‰` },
      },
      {
        type: 'value',
        name: 'Net (‰)',
        nameTextStyle: { color: '#475569', fontSize: 10, fontWeight: 600 },
        splitLine: { show: false },
        axisLabel: {
          color: '#64748b',
          fontSize: 10,
          formatter: (v: number) => `${v > 0 ? '+' : ''}${v}‰`,
        },
      },
    ],
    series: [
      {
        name: 'Birth Rate (‰)',
        type: 'bar',
        barMaxWidth: 18,
        itemStyle: { color: '#0284c7', borderRadius: [3, 3, 0, 0] },
        markArea,
        data: rows.map((r) => r.birthRate),
      },
      {
        name: 'Death Rate (‰)',
        type: 'bar',
        barMaxWidth: 18,
        itemStyle: { color: '#64748b', borderRadius: [3, 3, 0, 0] },
        data: rows.map((r) => r.deathRate),
      },
      {
        name: 'Natural Growth (‰)',
        type: 'line',
        yAxisIndex: 1,
        smooth: 0.2,
        symbolSize: 6,
        lineStyle: { width: 2.5, color: '#059669' },
        itemStyle: { color: '#059669' },
        markLine: {
          silent: true,
          symbol: ['none', 'none'],
          data: [
            {
              yAxis: 0,
              lineStyle: { color: '#94a3b8', type: 'dotted', width: 1.5 },
              label: { show: false },
            },
          ],
        },
        data: rows.map((r) => r.naturalGrowthRate),
      },
    ],
  };
}

function buildMarriageDivorceOption(
  rows: VitalMarriageDivorceRow[],
  events: NumberedPolicyEvent[],
  showEvents: boolean,
  isCompact: boolean
): echarts.EChartsOption {
  const years = rows.map((r) => r.year);
  const markArea = buildPeriodMarkArea(years, events, showEvents);

  return {
    animationDuration: 350,
    grid: { top: 38, right: isCompact ? 42 : 52, bottom: 28, left: isCompact ? 42 : 50 },
    legend: {
      top: 0,
      itemWidth: 12,
      itemHeight: 8,
      textStyle: { color: '#475569', fontSize: isCompact ? 10 : 11 },
    },
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: 'rgba(15, 23, 42, 0.94)',
      borderWidth: 0,
      textStyle: { color: '#f8fafc', fontSize: 12 },
      formatter: (params: unknown) => {
        const arr = Array.isArray(params) ? params : [params];
        const idx = (arr[0] as { dataIndex?: number } | undefined)?.dataIndex;
        if (idx === undefined || !rows[idx]) return '';
        const r = rows[idx];
        return [
          `<div style="font-weight:700;margin-bottom:4px;color:#e2e8f0">${r.year}</div>`,
          `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:#e2e8f0"><span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:#0f766e;border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>Marriages:</span><strong>${r.marriages.toFixed(2)}M</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:#e2e8f0"><span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:#e11d48;border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>Divorces:</span><strong>${r.divorces.toFixed(2)}M</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:2px"><span style="color:#e2e8f0"><span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:#d97706;border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>Divorce / Marriage:</span><strong style="color:#fbbf24">${r.divorceToMarriagePct.toFixed(1)}%</strong></div>`,
        ].join('');
      },
    },
    xAxis: {
      type: 'category',
      data: years,
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: { color: '#64748b', fontSize: 11 },
    },
    yAxis: [
      {
        type: 'value',
        name: 'Millions',
        nameTextStyle: { color: '#475569', fontSize: 10, fontWeight: 600 },
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLabel: { color: '#64748b', fontSize: 10, formatter: (v: number) => `${v}M` },
      },
      {
        type: 'value',
        name: 'Ratio (%)',
        nameTextStyle: { color: '#475569', fontSize: 10, fontWeight: 600 },
        splitLine: { show: false },
        axisLabel: { color: '#64748b', fontSize: 10, formatter: (v: number) => `${v}%` },
      },
    ],
    series: [
      {
        name: 'Marriages (M)',
        type: 'bar',
        barMaxWidth: 18,
        itemStyle: { color: '#0f766e', borderRadius: [3, 3, 0, 0] },
        markArea,
        data: rows.map((r) => r.marriages),
      },
      {
        name: 'Divorces (M)',
        type: 'bar',
        barMaxWidth: 18,
        itemStyle: { color: '#e11d48', borderRadius: [3, 3, 0, 0] },
        data: rows.map((r) => r.divorces),
      },
      {
        name: 'Divorce / Marriage %',
        type: 'line',
        yAxisIndex: 1,
        smooth: 0.2,
        symbolSize: 6,
        lineStyle: { width: 2.5, color: '#d97706' },
        itemStyle: { color: '#d97706' },
        data: rows.map((r) => r.divorceToMarriagePct),
      },
    ],
  };
}

export function VitalStatsCards({
  data,
  events,
  showEvents,
  onOpenDetail,
}: VitalStatsCardsProps) {
  const bdRef = useRef<HTMLDivElement>(null);
  const mdRef = useRef<HTMLDivElement>(null);
  const modalBdRef = useRef<HTMLDivElement>(null);
  const modalMdRef = useRef<HTMLDivElement>(null);
  const modalBdInst = useRef<echarts.ECharts | null>(null);
  const modalMdInst = useRef<echarts.ECharts | null>(null);

  const [isCompact, setIsCompact] = useState(false);
  const [enlargedCard, setEnlargedCard] = useState<'bd' | 'md' | null>(null);

  const latestBd = data.birthDeathRates[data.birthDeathRates.length - 1];
  const latestMd = data.marriagesDivorces[data.marriagesDivorces.length - 1];

  useEffect(() => {
    const el1 = bdRef.current;
    const el2 = mdRef.current;
    const c1 = el1 ? echarts.init(el1) : null;
    const c2 = el2 ? echarts.init(el2) : null;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 500;
      setIsCompact(w < 420);
      c1?.resize();
      c2?.resize();
    });
    if (el1) ro.observe(el1);
    if (el2) ro.observe(el2);
    return () => {
      ro.disconnect();
      c1?.dispose();
      c2?.dispose();
    };
  }, []);

  useEffect(() => {
    const c1 = bdRef.current ? echarts.getInstanceByDom(bdRef.current) : null;
    if (c1 && data.birthDeathRates.length > 0) {
      c1.setOption(
        buildBirthDeathOption(data.birthDeathRates, events, showEvents, isCompact),
        true
      );
    }
    const c2 = mdRef.current ? echarts.getInstanceByDom(mdRef.current) : null;
    if (c2 && data.marriagesDivorces.length > 0) {
      c2.setOption(
        buildMarriageDivorceOption(data.marriagesDivorces, events, showEvents, isCompact),
        true
      );
    }
  }, [data, events, showEvents, isCompact]);

  useEffect(() => {
    if (enlargedCard === 'bd' && modalBdRef.current) {
      const chart = echarts.init(modalBdRef.current);
      modalBdInst.current = chart;
      chart.setOption(
        buildBirthDeathOption(data.birthDeathRates, events, showEvents, false),
        true
      );
      const ro = new ResizeObserver(() => chart.resize());
      ro.observe(modalBdRef.current);
      return () => {
        ro.disconnect();
        chart.dispose();
        modalBdInst.current = null;
      };
    }
    if (enlargedCard === 'md' && modalMdRef.current) {
      const chart = echarts.init(modalMdRef.current);
      modalMdInst.current = chart;
      chart.setOption(
        buildMarriageDivorceOption(data.marriagesDivorces, events, showEvents, false),
        true
      );
      const ro = new ResizeObserver(() => chart.resize());
      ro.observe(modalMdRef.current);
      return () => {
        ro.disconnect();
        chart.dispose();
        modalMdInst.current = null;
      };
    }
  }, [enlargedCard, data, events, showEvents]);

  return (
    <>
      <div className="grid grid-cols-1 gap-4 lg:col-span-2 lg:grid-cols-2">
        {/* Card 1: Birth Rate, Death Rate & Natural Growth */}
        {latestBd && (
          <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenDetail(STATIC_INDICATOR_DETAILS.vital_birth_death)}
                    className="group/title inline-flex items-start gap-1.5 text-left font-display text-sm font-bold text-slate-900 hover:text-teal-700 sm:text-[15px]"
                  >
                    <span>Birth Rate, Death Rate & Natural Growth</span>
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover/title:text-teal-600" />
                  </button>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Official NBS annual vital rates per 1,000 population (‰)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEnlargedCard('bd')}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
                  aria-label="Enlarge Birth Rate, Death Rate & Natural Growth"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-sky-50/80 px-2.5 py-2">
                  <p className="text-[10px] font-semibold text-sky-700">
                    Birth Rate ({latestBd.year})
                  </p>
                  <p className="font-display text-sm font-extrabold text-slate-900 sm:text-base">
                    {latestBd.birthRate.toFixed(2)}‰
                  </p>
                </div>
                <div className="rounded-xl bg-slate-100/80 px-2.5 py-2">
                  <p className="text-[10px] font-semibold text-slate-600">
                    Death Rate ({latestBd.year})
                  </p>
                  <p className="font-display text-sm font-extrabold text-slate-900 sm:text-base">
                    {latestBd.deathRate.toFixed(2)}‰
                  </p>
                </div>
                <div
                  className={`rounded-xl px-2.5 py-2 ${
                    latestBd.naturalGrowthRate >= 0 ? 'bg-emerald-50/80' : 'bg-rose-50/80'
                  }`}
                >
                  <p className="text-[10px] font-semibold text-slate-600">Natural Growth</p>
                  <p
                    className={`font-display text-sm font-extrabold sm:text-base ${
                      latestBd.naturalGrowthRate >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {latestBd.naturalGrowthRate > 0 ? '+' : ''}
                    {latestBd.naturalGrowthRate.toFixed(2)}‰
                  </p>
                </div>
              </div>

              <div ref={bdRef} className="mt-3 h-[240px] w-full sm:h-[260px]" />
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <Cloud className="h-3.5 w-3.5 text-slate-400" />
                {data.origin} • NBS Statistical Yearbook
              </span>
              <span className="font-mono text-[10px]">Latest: {latestBd.year}</span>
            </div>
          </article>
        )}

        {/* Card 2: Registered Marriages vs. Divorces */}
        {latestMd && (
          <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenDetail(STATIC_INDICATOR_DETAILS.vital_marriage_divorce)
                    }
                    className="group/title inline-flex items-start gap-1.5 text-left font-display text-sm font-bold text-slate-900 hover:text-teal-700 sm:text-[15px]"
                  >
                    <span>Registered Marriages vs. Divorces</span>
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover/title:text-teal-600" />
                  </button>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Annual civil registrations (Millions of couples) & Divorce/Marriage ratio
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEnlargedCard('md')}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
                  aria-label="Enlarge Registered Marriages vs. Divorces"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-teal-50/80 px-2.5 py-2">
                  <p className="text-[10px] font-semibold text-teal-800">
                    Marriages ({latestMd.year})
                  </p>
                  <p className="font-display text-sm font-extrabold text-slate-900 sm:text-base">
                    {latestMd.marriages.toFixed(2)}M
                  </p>
                </div>
                <div className="rounded-xl bg-rose-50/80 px-2.5 py-2">
                  <p className="text-[10px] font-semibold text-rose-700">
                    Divorces ({latestMd.year})
                  </p>
                  <p className="font-display text-sm font-extrabold text-slate-900 sm:text-base">
                    {latestMd.divorces.toFixed(2)}M
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50/80 px-2.5 py-2">
                  <p className="text-[10px] font-semibold text-amber-800">Divorce Ratio</p>
                  <p className="font-display text-sm font-extrabold text-amber-900 sm:text-base">
                    {latestMd.divorceToMarriagePct.toFixed(1)}%
                  </p>
                </div>
              </div>

              <div ref={mdRef} className="mt-3 h-[240px] w-full sm:h-[260px]" />
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <Cloud className="h-3.5 w-3.5 text-slate-400" />
                {data.origin} • NBS & Ministry of Civil Affairs
              </span>
              <span className="font-mono text-[10px]">Latest: {latestMd.year}</span>
            </div>
          </article>
        )}
      </div>

      {/* Enlarged Modal: Birth / Death Rates */}
      <ChartModalShell
        open={enlargedCard === 'bd'}
        title="China Birth Rate, Death Rate & Natural Growth (‰)"
        subtitle="Official NBS annual vital rates per 1,000 population"
        onClose={() => setEnlargedCard(null)}
        onOpenMethodology={() => onOpenDetail(STATIC_INDICATOR_DETAILS.vital_birth_death)}
        onDownloadPng={() =>
          downloadChartPng(modalBdInst.current, 'China Birth and Death Rates')
        }
        onDownloadCsv={() =>
          downloadCsv(
            ['Year', 'Birth Rate (per 1,000)', 'Death Rate (per 1,000)', 'Natural Growth Rate (per 1,000)'],
            data.birthDeathRates.map((r) => [r.year, r.birthRate, r.deathRate, r.naturalGrowthRate]),
            'China Birth and Death Rates'
          )
        }
      >
        <div ref={modalBdRef} className="h-[46vh] min-h-[340px] w-full sm:h-[54vh]" />
      </ChartModalShell>

      {/* Enlarged Modal: Marriages / Divorces */}
      <ChartModalShell
        open={enlargedCard === 'md'}
        title="China Registered Marriages vs. Divorces"
        subtitle="Official NBS / Ministry of Civil Affairs annual registrations (Millions) & Divorce Ratio (%)"
        onClose={() => setEnlargedCard(null)}
        onOpenMethodology={() =>
          onOpenDetail(STATIC_INDICATOR_DETAILS.vital_marriage_divorce)
        }
        onDownloadPng={() =>
          downloadChartPng(modalMdInst.current, 'China Marriages vs Divorces')
        }
        onDownloadCsv={() =>
          downloadCsv(
            ['Year', 'Marriages (Millions)', 'Divorces (Millions)', 'Divorce / Marriage (%)'],
            data.marriagesDivorces.map((r) => [
              r.year,
              r.marriages,
              r.divorces,
              r.divorceToMarriagePct,
            ]),
            'China Marriages vs Divorces'
          )
        }
      >
        <div ref={modalMdRef} className="h-[46vh] min-h-[340px] w-full sm:h-[54vh]" />
      </ChartModalShell>
    </>
  );
}
