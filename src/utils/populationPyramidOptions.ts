import * as echarts from 'echarts';
import type { PyramidYearSnapshot } from '../types';

export type PyramidUnit = 'millions' | 'percent';

export function computeGlobalPyramidBounds(
  byYear: Record<string, PyramidYearSnapshot>
): { fixedBoundM: number; intervalM: number; fixedBoundPct: number; intervalPct: number } {
  let maxM = 1;
  let maxPct = 1;
  for (const snap of Object.values(byYear)) {
    for (const b of snap.brackets) {
      maxM = Math.max(maxM, b.maleM, b.femaleM);
      maxPct = Math.max(maxPct, b.malePct, b.femalePct);
    }
  }
  // Round cleanly to nice symmetric bounds for China's ~70M cohort scale
  const fixedBoundM = Math.ceil((maxM * 1.12) / 10) * 10;
  const intervalM = fixedBoundM >= 60 ? 20 : fixedBoundM >= 30 ? 10 : 5;
  const fixedBoundPct = Math.ceil(maxPct * 1.15);
  const intervalPct = fixedBoundPct >= 8 ? 2 : 1;
  return { fixedBoundM, intervalM, fixedBoundPct, intervalPct };
}

export function buildPopulationPyramidOption(params: {
  snapshot: PyramidYearSnapshot;
  selectedYear: string;
  baselineSnapshot?: PyramidYearSnapshot;
  baselineYear: string;
  compareBaseline: boolean;
  unit: PyramidUnit;
  isCompact: boolean;
  fixedBoundM: number;
  intervalM: number;
  fixedBoundPct: number;
  intervalPct: number;
}): echarts.EChartsOption {
  const {
    snapshot,
    selectedYear,
    baselineSnapshot,
    baselineYear,
    compareBaseline,
    unit,
    isCompact,
    fixedBoundM,
    intervalM,
    fixedBoundPct,
    intervalPct,
  } = params;

  const ageLabels = snapshot.brackets.map((b) => b.ageGroup);
  const maleVals = snapshot.brackets.map((b) =>
    unit === 'millions' ? -b.maleM : -b.malePct
  );
  const femaleVals = snapshot.brackets.map((b) =>
    unit === 'millions' ? b.femaleM : b.femalePct
  );

  const showCompare = Boolean(
    compareBaseline && baselineSnapshot && selectedYear !== baselineYear
  );
  const baseMaleVals = showCompare
    ? baselineSnapshot!.brackets.map((b) =>
        unit === 'millions' ? -b.maleM : -b.malePct
      )
    : [];
  const baseFemaleVals = showCompare
    ? baselineSnapshot!.brackets.map((b) =>
        unit === 'millions' ? b.femaleM : b.femalePct
      )
    : [];

  const axisBound = unit === 'millions' ? fixedBoundM : fixedBoundPct;
  const axisInterval = unit === 'millions' ? intervalM : intervalPct;

  const seriesList: echarts.SeriesOption[] = [
    {
      name: `Male (${selectedYear})`,
      type: 'bar',
      stack: 'current',
      barMaxWidth: isCompact ? 12 : 16,
      itemStyle: { color: '#2563eb', borderRadius: [4, 0, 0, 4] },
      data: maleVals,
    },
    {
      name: `Female (${selectedYear})`,
      type: 'bar',
      stack: 'current',
      barMaxWidth: isCompact ? 12 : 16,
      itemStyle: { color: '#e11d48', borderRadius: [0, 4, 4, 0] },
      data: femaleVals,
    },
  ];

  if (showCompare) {
    seriesList.push(
      {
        name: `Male (${baselineYear})`,
        type: 'line',
        symbol: 'none',
        smooth: 0.25,
        lineStyle: { color: '#93c5fd', width: 1.75, type: 'dashed' },
        data: baseMaleVals,
        z: 5,
      },
      {
        name: `Female (${baselineYear})`,
        type: 'line',
        symbol: 'none',
        smooth: 0.25,
        lineStyle: { color: '#fda4af', width: 1.75, type: 'dashed' },
        data: baseFemaleVals,
        z: 5,
      }
    );
  }

  return {
    animationDuration: 350,
    grid: {
      top: 32,
      right: isCompact ? 12 : 28,
      bottom: 28,
      left: isCompact ? 12 : 28,
      containLabel: true,
    },
    legend: {
      top: 0,
      itemWidth: 12,
      itemHeight: 8,
      textStyle: { color: '#475569', fontSize: isCompact ? 10 : 11 },
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      confine: true,
      backgroundColor: 'rgba(15, 23, 42, 0.94)',
      borderWidth: 0,
      textStyle: { color: '#f8fafc', fontSize: isCompact ? 11 : 12 },
      formatter: (tipParams: unknown) => {
        const arr = Array.isArray(tipParams) ? tipParams : [tipParams];
        const first = arr[0] as { dataIndex?: number } | undefined;
        if (!first || first.dataIndex === undefined) return '';
        const b = snapshot.brackets[first.dataIndex];
        if (!b) return '';
        const totBracket = (b.maleM + b.femaleM).toFixed(2);
        const totPct = (b.malePct + b.femalePct).toFixed(1);
        const baseB = showCompare ? baselineSnapshot!.brackets[first.dataIndex] : null;
        const compareLine = baseB
          ? `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.25);color:#cbd5e1;font-size:11px">${baselineYear}: M ${baseB.maleM.toFixed(2)}M (${baseB.malePct}%) · F ${baseB.femaleM.toFixed(2)}M (${baseB.femalePct}%)</div>`
          : '';
        return [
          `<div style="font-weight:700;margin-bottom:4px;color:#e2e8f0">Age ${b.ageGroup} (${selectedYear})</div>`,
          `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:#e2e8f0"><span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:#2563eb;border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>Male:</span><strong>${b.maleM.toFixed(2)}M (${b.malePct}%)</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:#e2e8f0"><span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:#e11d48;border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>Female:</span><strong>${b.femaleM.toFixed(2)}M (${b.femalePct}%)</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:2px"><span style="color:#e2e8f0">Group Total:</span><strong>${totBracket}M (${totPct}%)</strong></div>`,
          compareLine,
        ].join('');
      },
    },
    xAxis: {
      type: 'value',
      min: -axisBound,
      max: axisBound,
      interval: axisInterval,
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: {
        color: '#64748b',
        fontSize: isCompact ? 10 : 11,
        formatter: (v: number) => {
          const abs = Math.abs(v);
          return unit === 'millions' ? `${abs.toFixed(abs % 1 === 0 ? 0 : 1)}M` : `${abs}%`;
        },
      },
    },
    yAxis: {
      type: 'category',
      data: ageLabels,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: '#cbd5e1' } },
      axisLabel: {
        color: '#334155',
        fontWeight: 600,
        fontSize: isCompact ? 10 : 11,
      },
    },
    series: seriesList,
  };
}
