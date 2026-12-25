import * as echarts from 'echarts';
import type {
  Frequency,
  NumberedPolicyEvent,
  Observation,
  ViewMode,
} from '../types';
import { mapEventDateToFrequency, resolvePeriodRange } from './events';
import { formatDelta, formatValue } from './format';

export interface SeriesConfigInput {
  title: string;
  unit: string;
  frequency: Frequency;
  chartType: 'line' | 'area' | 'bar' | 'step';
  isRate: boolean;
}

export function buildSeriesChartOption(params: {
  series: SeriesConfigInput;
  observations: Observation[];
  accentColor: string;
  viewMode: ViewMode;
  events: NumberedPolicyEvent[];
  showEvents: boolean;
  isCompact: boolean;
  enableDataZoom?: boolean;
  customThreshold?: { value: number; label: string } | null;
}): echarts.EChartsOption {
  const {
    series,
    observations,
    accentColor,
    viewMode,
    events,
    showEvents,
    isCompact,
    enableDataZoom = false,
    customThreshold,
  } = params;

  const dates = observations.map((o) => o.date);
  const values = observations.map((o) => {
    if (viewMode === 'yoy') return o.yoy;
    if (viewMode === 'pop') return o.pop;
    return o.value;
  });

  const isChangeMode = viewMode !== 'value';
  const popLabel =
    series.frequency === 'quarterly'
      ? 'QoQ'
      : series.frequency === 'annual'
        ? 'YoY'
        : 'MoM';
  const unitLabel = isChangeMode ? (series.isRate ? 'pp' : '%') : series.unit;
  const isBar = isChangeMode || series.chartType === 'bar';

  const hasNeutral50 = !isChangeMode && series.unit.includes('50=Neutral');
  const hasNeutral100 = !isChangeMode && series.unit.includes('100=Neutral');
  const hasReplacement21 = !isChangeMode && series.unit.includes('2.1=Replacement');
  const hasZeroTrend = !isChangeMode && series.unit.includes('0=Trend');

  const refLineValue = !isChangeMode
    ? (customThreshold?.value ??
      (hasNeutral50
        ? 50
        : hasNeutral100
          ? 100
          : hasReplacement21
            ? 2.1
            : hasZeroTrend
              ? 0
              : null))
    : null;
  const refLineLabel = !isChangeMode
    ? (customThreshold?.label ??
      (hasNeutral50
        ? '50 Neutral'
        : hasNeutral100
          ? '100 Neutral'
          : hasReplacement21
            ? '2.1 Replacement'
            : hasZeroTrend
              ? '0 Trend'
              : ''))
    : '';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markLineData: any[] = [];
  if (refLineValue !== null) {
    markLineData.push({
      yAxis: refLineValue,
      lineStyle: { color: '#64748b', width: 1.75, type: 'dotted' },
      label: {
        show: true,
        position: 'insideEndTop',
        formatter: refLineLabel,
        color: '#475569',
        fontSize: isCompact ? 10 : 11,
        fontWeight: 600,
        backgroundColor: 'rgba(255,255,255,0.88)',
        padding: [2, 5],
        borderRadius: 4,
      },
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markAreaData: any[] = [];
  const dateSet = new Set(dates);
  const eventsAtDate = new Map<string, NumberedPolicyEvent[]>();

  if (showEvents && events.length > 0 && dates.length > 0) {
    let placedVertical = 0;
    let placedPeriod = 0;
    for (const ev of events) {
      if (ev.kind === 'period') {
        const range = resolvePeriodRange(ev, dates, series.frequency);
        if (range) {
          const periodOffsetY = (placedPeriod % 2) * (isCompact ? 13 : 15);
          placedPeriod += 1;
          markAreaData.push([
            {
              name: isCompact ? `#${ev.badgeIndex}` : ev.shortLabel,
              xAxis: range[0],
              itemStyle: { color: `${ev.color}14` },
              label: {
                show: true,
                position: 'insideTop',
                offset: [0, periodOffsetY],
                color: ev.color,
                fontSize: isCompact ? 9 : 10,
                fontWeight: 600,
                padding: [2, 4],
              },
            },
            { xAxis: range[1] },
          ]);
        }
      } else if (ev.kind === 'point' && ev.date) {
        const mapped = mapEventDateToFrequency(ev.date, series.frequency);
        if (dateSet.has(mapped)) {
          const list = eventsAtDate.get(mapped) ?? [];
          list.push(ev);
          eventsAtDate.set(mapped, list);

          const staggerOffset = (placedVertical % 3) * (isCompact ? 14 : 16);
          placedVertical += 1;
          markLineData.push({
            xAxis: mapped,
            lineStyle: { color: ev.color, width: 1.25, type: 'dashed', opacity: 0.78 },
            label: {
              show: true,
              position: 'insideEndTop',
              distance: [0, staggerOffset],
              formatter: isCompact ? `#${ev.badgeIndex}` : ev.shortLabel,
              color: ev.color,
              fontSize: isCompact ? 9 : 10,
              fontWeight: 600,
              backgroundColor: 'rgba(255,255,255,0.9)',
              padding: [1, 4],
              borderRadius: 3,
            },
          });
        }
      }
    }
  }

  const combinedMarkLine = markLineData.length
    ? { silent: true, symbol: ['none', 'none'], data: markLineData }
    : undefined;
  const combinedMarkArea = markAreaData.length
    ? { silent: true, data: markAreaData }
    : undefined;

  const seriesOption: echarts.SeriesOption = isBar
    ? {
        name:
          viewMode === 'value'
            ? series.title
            : viewMode === 'yoy'
              ? 'YoY Change'
              : `${popLabel} Change`,
        type: 'bar',
        barMaxWidth: isCompact ? 12 : 20,
        markLine: combinedMarkLine,
        markArea: combinedMarkArea,
        data: values.map((v) => ({
          value: v,
          itemStyle: {
            color:
              v === null || v === undefined
                ? '#cbd5e1'
                : isChangeMode
                  ? v >= 0
                    ? '#10b981'
                    : '#f43f5e'
                  : v >= 0
                    ? accentColor
                    : '#f43f5e',
            borderRadius:
              v !== null && v !== undefined && v < 0 ? [0, 0, 3, 3] : [3, 3, 0, 0],
          },
        })),
      }
    : {
        name: series.title,
        type: 'line',
        step: series.chartType === 'step' ? 'end' : undefined,
        smooth: series.chartType === 'step' ? false : 0.2,
        showSymbol: dates.length <= 16,
        symbolSize: isCompact ? 4 : 6,
        lineStyle: { width: isCompact ? 2 : 2.5, color: accentColor },
        itemStyle: { color: accentColor },
        areaStyle:
          series.chartType === 'area'
            ? {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: `${accentColor}33` },
                  { offset: 1, color: `${accentColor}03` },
                ]),
              }
            : undefined,
        markLine: combinedMarkLine,
        markArea: combinedMarkArea,
        data: values,
      };

  // Y-Axis Precision Rule: adapt decimals to visible span so ticks never duplicate
  const numericVals = values.filter(
    (v): v is number => v !== null && v !== undefined && !Number.isNaN(v)
  );
  const yMinVal = numericVals.length ? Math.min(...numericVals) : 0;
  const yMaxVal = numericVals.length ? Math.max(...numericVals) : 0;
  const ySpan = Math.abs(yMaxVal - yMinVal);

  const yAxisTitle =
    viewMode === 'value'
      ? series.unit
      : viewMode === 'yoy'
        ? series.isRate
          ? 'YoY Change (pp)'
          : 'YoY % Change'
        : series.isRate
          ? `${popLabel} Change (pp)`
          : `${popLabel} % Change`;

  return {
    animationDuration: 350,
    grid: {
      top: 34,
      right: isCompact ? 14 : 24,
      bottom: enableDataZoom ? 66 : isCompact ? 28 : 32,
      left: isCompact ? 50 : 62,
    },
    dataZoom: enableDataZoom
      ? [
          { type: 'inside', xAxisIndex: 0 },
          {
            type: 'slider',
            xAxisIndex: 0,
            bottom: 8,
            height: 24,
            borderColor: '#e2e8f0',
            backgroundColor: '#f8fafc',
            fillerColor: `${accentColor}1f`,
            handleStyle: { color: accentColor, borderColor: accentColor },
            textStyle: { color: '#64748b', fontSize: 10 },
          },
        ]
      : undefined,
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: 'rgba(15, 23, 42, 0.94)',
      borderColor: 'rgba(148, 163, 184, 0.2)',
      borderWidth: 1,
      textStyle: { color: '#f8fafc', fontSize: isCompact ? 11 : 12 },
      formatter: (tipParams: unknown) => {
        const arr = Array.isArray(tipParams) ? tipParams : [tipParams];
        const first = arr[0] as { dataIndex?: number } | undefined;
        if (!first || first.dataIndex === undefined) return '';
        const obs = observations[first.dataIndex];
        if (!obs) return '';
        const valStr = `${formatValue(obs.value, series.unit)} ${
          series.unit === '%' ? '' : series.unit
        }`.trim();
        const yoyStr = formatDelta(obs.yoy, series.isRate);
        const popStr = formatDelta(obs.pop, series.isRate);
        const hitEvents = eventsAtDate.get(obs.date) ?? [];
        const eventLines = hitEvents
          .map(
            (ev) =>
              `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.25);color:#fde68a;font-size:11px">★ ${ev.title}</div>`
          )
          .join('');
        return [
          `<div style="font-weight:600;margin-bottom:4px;color:#e2e8f0">${obs.date}</div>`,
          `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:#e2e8f0"><span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${accentColor};border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>Level:</span><strong>${valStr}</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:#e2e8f0">YoY:</span><strong style="color:${(obs.yoy ?? 0) >= 0 ? '#34d399' : '#fb7185'}">${yoyStr}</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:#e2e8f0">${popLabel}:</span><strong style="color:${(obs.pop ?? 0) >= 0 ? '#34d399' : '#fb7185'}">${popStr}</strong></div>`,
          eventLines,
        ].join('');
      },
    },
    xAxis: {
      type: 'category',
      data: dates,
      boundaryGap: isBar,
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: {
        color: '#64748b',
        fontSize: isCompact ? 10 : 11,
        hideOverlap: true,
        interval: 'auto',
      },
    },
    yAxis: {
      type: 'value',
      name: yAxisTitle,
      nameLocation: 'end',
      nameGap: 10,
      nameTextStyle: {
        align: 'left',
        color: '#475569',
        fontSize: isCompact ? 10 : 11,
        fontWeight: 600,
        padding: [0, 0, 0, -6],
      },
      scale: !isBar,
      min: hasNeutral50
        ? (v) => Math.floor(Math.min(v.min, 48))
        : hasNeutral100
          ? (v) => Math.floor(Math.min(v.min, 96))
          : hasReplacement21
            ? (v) => Math.floor(Math.min(v.min, 0.9) * 10) / 10
            : undefined,
      max: hasNeutral50
        ? (v) => Math.ceil(Math.max(v.max, 52))
        : hasNeutral100
          ? (v) => Math.ceil(Math.max(v.max, 104))
          : hasReplacement21
            ? (v) => Math.ceil(Math.max(v.max, 2.3) * 10) / 10
            : undefined,
      splitNumber: isCompact ? 4 : 5,
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: {
        color: '#64748b',
        fontSize: isCompact ? 10 : 11,
        formatter: (val: number) => {
          if (unitLabel === '%' || unitLabel === 'pp') {
            const decimals = ySpan < 1 ? 2 : ySpan < 10 ? 1 : 0;
            return `${Number(val.toFixed(decimals)).toString()}${unitLabel}`;
          }
          if (Math.abs(val) >= 1000) {
            if (ySpan < 30) {
              return val.toLocaleString('en-US', { maximumFractionDigits: 1 });
            }
            if (ySpan < 500) {
              return `${(val / 1000).toFixed(2)}k`;
            }
            return `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k`;
          }
          if (ySpan < 2) return val.toFixed(2);
          if (ySpan < 15 && !Number.isInteger(val)) return val.toFixed(1);
          return `${val}`;
        },
      },
    },
    series: [seriesOption],
  };
}
