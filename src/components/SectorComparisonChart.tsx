import { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Info, Maximize2 } from 'lucide-react';
import type { IndicatorDetail, Scorecard } from '../types';
import { STATIC_INDICATOR_DETAILS } from '../data/indicatorDetails';
import { downloadChartPng, downloadCsv } from '../utils/export';
import { ChartModalShell } from './ChartModalShell';

interface SectorComparisonChartProps {
  scorecards: Scorecard[];
  onSelectIndustry: (industryId: string) => void;
  onOpenDetail: (detail: IndicatorDetail) => void;
}

function buildOption(sorted: Scorecard[], isCompact: boolean): echarts.EChartsOption {
  const names = sorted.map((s) => (isCompact ? s.shortName : s.name));
  const vals = sorted.map((s) => s.prospectScore);
  const maxAbs = Math.max(...vals.map(Math.abs), 5);
  const bound = Math.ceil((maxAbs * 1.2) / 5) * 5;

  return {
    animationDuration: 350,
    grid: {
      top: 16,
      right: isCompact ? 34 : 52,
      bottom: 24,
      left: isCompact ? 96 : 168,
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      confine: true,
      backgroundColor: 'rgba(15, 23, 42, 0.94)',
      borderWidth: 0,
      textStyle: { color: '#f8fafc', fontSize: 12 },
      formatter: (params: unknown) => {
        const arr = Array.isArray(params) ? params : [params];
        const first = arr[0] as { dataIndex?: number } | undefined;
        if (!first || first.dataIndex === undefined) return '';
        const sc = sorted[first.dataIndex];
        if (!sc) return '';
        const sign = sc.prospectScore > 0 ? '+' : '';
        return [
          `<div style="font-weight:700;margin-bottom:4px;color:#e2e8f0">${sc.name}</div>`,
          `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:#e2e8f0">Prospect Score:</span><strong>${sign}${sc.prospectScore.toFixed(1)} (${sc.status})</strong></div>`,
          `<div style="margin-top:4px;max-width:260px;white-space:normal;color:#cbd5e1;font-size:11px">${sc.takeaway}</div>`,
          `<div style="margin-top:4px;color:#93c5fd;font-size:10px">Click bar to inspect sector →</div>`,
        ].join('');
      },
    },
    xAxis: {
      type: 'value',
      min: -bound,
      max: bound,
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: {
        color: '#64748b',
        fontSize: isCompact ? 10 : 11,
        formatter: (v: number) => (v > 0 ? `+${v}` : `${v}`),
      },
    },
    yAxis: {
      type: 'category',
      data: names,
      axisLine: { lineStyle: { color: '#cbd5e1' } },
      axisTick: { show: false },
      axisLabel: {
        color: '#334155',
        fontWeight: 600,
        fontSize: isCompact ? 11 : 12,
      },
    },
    series: [
      {
        name: 'Composite Prospect Score',
        type: 'bar',
        barMaxWidth: 20,
        cursor: 'pointer',
        label: {
          show: true,
          position: 'outside',
          formatter: (p: unknown) => {
            const val = Number((p as { value?: number }).value ?? 0);
            return `${val > 0 ? '+' : ''}${val.toFixed(1)}`;
          },
          color: '#334155',
          fontSize: 11,
          fontWeight: 700,
        },
        data: sorted.map((s) => ({
          value: s.prospectScore,
          itemStyle: {
            color:
              s.status === 'Expanding'
                ? '#10b981'
                : s.status === 'Contracting'
                  ? '#f43f5e'
                  : '#f59e0b',
            borderRadius: s.prospectScore >= 0 ? [0, 5, 5, 0] : [5, 0, 0, 5],
          },
        })),
      },
    ],
  };
}

export function SectorComparisonChart({
  scorecards,
  onSelectIndustry,
  onOpenDetail,
}: SectorComparisonChartProps) {
  const sorted = useMemo(
    () => [...scorecards].sort((a, b) => a.prospectScore - b.prospectScore),
    [scorecards]
  );

  const cardChartRef = useRef<HTMLDivElement>(null);
  const modalChartRef = useRef<HTMLDivElement>(null);
  const modalInstanceRef = useRef<echarts.ECharts | null>(null);
  const [isCompact, setIsCompact] = useState(false);
  const [enlarged, setEnlarged] = useState(false);

  useEffect(() => {
    const el = cardChartRef.current;
    if (!el) return;
    const chart = echarts.init(el);
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 600;
      setIsCompact(w < 460);
      chart.resize();
    });
    ro.observe(el);

    chart.on('click', (params) => {
      const idx = params.dataIndex;
      if (typeof idx === 'number' && sorted[idx]) {
        onSelectIndustry(sorted[idx].industryId);
      }
    });

    return () => {
      ro.disconnect();
      chart.dispose();
    };
  }, [sorted, onSelectIndustry]);

  useEffect(() => {
    const el = cardChartRef.current;
    if (!el) return;
    const chart = echarts.getInstanceByDom(el);
    if (chart) {
      chart.setOption(buildOption(sorted, isCompact), true);
    }
  }, [sorted, isCompact]);

  useEffect(() => {
    if (!enlarged) return;
    const el = modalChartRef.current;
    if (!el) return;
    const chart = echarts.init(el);
    modalInstanceRef.current = chart;
    chart.setOption(buildOption(sorted, false), true);
    chart.on('click', (params) => {
      const idx = params.dataIndex;
      if (typeof idx === 'number' && sorted[idx]) {
        setEnlarged(false);
        onSelectIndustry(sorted[idx].industryId);
      }
    });
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.dispose();
      modalInstanceRef.current = null;
    };
  }, [enlarged, sorted, onSelectIndustry]);

  const handleCsv = () => {
    downloadCsv(
      ['Sector', 'Status', 'Composite Score', 'Tracked Series', 'Takeaway'],
      [...sorted]
        .reverse()
        .map((s) => [s.name, s.status, s.prospectScore, s.seriesCount, s.takeaway]),
      'Cross-Sector Business Prospects Momentum'
    );
  };

  return (
    <>
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => onOpenDetail(STATIC_INDICATOR_DETAILS.composite_prospect_score)}
              className="group/title inline-flex items-center gap-1.5 text-left font-display text-base font-extrabold text-slate-900 hover:text-blue-700 sm:text-lg"
            >
              <span>Cross-Sector Business Prospects Momentum</span>
              <Info className="h-4 w-4 shrink-0 text-slate-400 transition group-hover/title:text-blue-600" />
            </button>
            <p className="mt-0.5 text-xs text-slate-500">
              Weighted directional YoY momentum across China’s 11 core sectors · Tap any bar to open its deep dive.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEnlarged(true)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
            aria-label="Enlarge Cross-Sector Business Prospects Momentum"
            title="Enlarge chart"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>

        <div ref={cardChartRef} className="mt-3 h-[340px] w-full sm:h-[380px]" />
      </section>

      <ChartModalShell
        open={enlarged}
        title="Cross-Sector Business Prospects Momentum"
        subtitle="Weighted directional YoY momentum across all 11 China sectors (click any bar to jump to that sector)"
        onClose={() => setEnlarged(false)}
        onOpenMethodology={() =>
          onOpenDetail(STATIC_INDICATOR_DETAILS.composite_prospect_score)
        }
        onDownloadPng={() =>
          downloadChartPng(
            modalInstanceRef.current,
            'Cross-Sector Business Prospects Momentum'
          )
        }
        onDownloadCsv={handleCsv}
      >
        <div ref={modalChartRef} className="h-[48vh] min-h-[360px] w-full sm:h-[56vh]" />
      </ChartModalShell>
    </>
  );
}
