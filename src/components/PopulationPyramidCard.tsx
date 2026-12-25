import { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Cloud, Info, Layers, Maximize2 } from 'lucide-react';
import type { IndicatorDetail, PopulationPyramidData } from '../types';
import { STATIC_INDICATOR_DETAILS } from '../data/indicatorDetails';
import { downloadChartPng, downloadCsv } from '../utils/export';
import {
  buildPopulationPyramidOption,
  computeGlobalPyramidBounds,
  type PyramidUnit,
} from '../utils/populationPyramidOptions';
import { ChartModalShell } from './ChartModalShell';

interface PopulationPyramidCardProps {
  data: PopulationPyramidData;
  onOpenDetail: (detail: IndicatorDetail) => void;
}

export function PopulationPyramidCard({
  data,
  onOpenDetail,
}: PopulationPyramidCardProps) {
  const baselineYear = data.years[0];
  const [selectedYear, setSelectedYear] = useState<string>(data.latestYear);
  const [unit, setUnit] = useState<PyramidUnit>('millions');
  const [compareBaseline, setCompareBaseline] = useState<boolean>(true);
  const [isCompact, setIsCompact] = useState<boolean>(false);

  // Enlarged modal independent state
  const [enlarged, setEnlarged] = useState<boolean>(false);
  const [modalYear, setModalYear] = useState<string>(data.latestYear);
  const [modalUnit, setModalUnit] = useState<PyramidUnit>('millions');
  const [modalCompare, setModalCompare] = useState<boolean>(true);

  const cardChartRef = useRef<HTMLDivElement>(null);
  const modalChartElRef = useRef<HTMLDivElement>(null);
  const modalChartInstanceRef = useRef<echarts.ECharts | null>(null);

  const bounds = useMemo(() => computeGlobalPyramidBounds(data.byYear), [data.byYear]);
  const snapshot = data.byYear[selectedYear] ?? data.byYear[data.latestYear];
  const baselineSnapshot = data.byYear[baselineYear];
  const modalSnapshot = data.byYear[modalYear] ?? data.byYear[data.latestYear];

  const openModal = () => {
    setModalYear(selectedYear);
    setModalUnit(unit);
    setModalCompare(compareBaseline);
    setEnlarged(true);
  };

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
    return () => {
      ro.disconnect();
      chart.dispose();
    };
  }, []);

  useEffect(() => {
    const el = cardChartRef.current;
    if (!el || !snapshot) return;
    const chart = echarts.getInstanceByDom(el);
    if (!chart) return;
    chart.setOption(
      buildPopulationPyramidOption({
        snapshot,
        selectedYear,
        baselineSnapshot,
        baselineYear,
        compareBaseline,
        unit,
        isCompact,
        ...bounds,
      }),
      true
    );
  }, [snapshot, selectedYear, baselineSnapshot, baselineYear, compareBaseline, unit, isCompact, bounds]);

  useEffect(() => {
    if (!enlarged) return;
    const el = modalChartElRef.current;
    if (!el) return;
    const chart = echarts.init(el);
    modalChartInstanceRef.current = chart;
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.dispose();
      modalChartInstanceRef.current = null;
    };
  }, [enlarged]);

  useEffect(() => {
    if (!enlarged || !modalChartInstanceRef.current || !modalSnapshot) return;
    modalChartInstanceRef.current.setOption(
      buildPopulationPyramidOption({
        snapshot: modalSnapshot,
        selectedYear: modalYear,
        baselineSnapshot,
        baselineYear,
        compareBaseline: modalCompare,
        unit: modalUnit,
        isCompact: false,
        ...bounds,
      }),
      true
    );
  }, [
    enlarged,
    modalSnapshot,
    modalYear,
    baselineSnapshot,
    baselineYear,
    modalCompare,
    modalUnit,
    bounds,
  ]);

  if (!snapshot) return null;

  const handleDownloadCsv = () => {
    downloadCsv(
      ['Age Group', `Male ${modalYear} (M)`, `Female ${modalYear} (M)`, `Male ${modalYear} (%)`, `Female ${modalYear} (%)`],
      modalSnapshot.brackets.map((b) => [b.ageGroup, b.maleM, b.femaleM, b.malePct, b.femalePct]),
      `China Population Pyramid ${modalYear}`
    );
  };

  return (
    <>
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-6 lg:col-span-2">
        {/* Header Row */}
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => onOpenDetail(STATIC_INDICATOR_DETAILS.population_pyramid)}
              className="group/title inline-flex items-start gap-1.5 text-left font-display text-base font-extrabold text-slate-900 hover:text-teal-700 sm:text-lg"
            >
              <span>China Population Pyramid by Age & Sex ({selectedYear})</span>
              <Info className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition group-hover/title:text-teal-600" />
            </button>
            <p className="mt-0.5 text-xs text-slate-500">
              Total Population: <strong className="text-slate-800">{snapshot.totalM.toFixed(1)}M</strong> ·
              Fixed X-axis scale locked across 2000–{data.latestYear} for true visual comparison.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setUnit('millions')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  unit === 'millions'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Millions
              </button>
              <button
                type="button"
                onClick={() => setUnit('percent')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  unit === 'percent'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                % Share
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCompareBaseline((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                compareBaseline
                  ? 'border-teal-200 bg-teal-50 text-teal-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Overlay {baselineYear}
            </button>

            <button
              type="button"
              onClick={openModal}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
              aria-label="Enlarge China Population Pyramid"
              title="Enlarge chart"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Year Selector Pills */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {data.years.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setSelectedYear(yr)}
              className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                selectedYear === yr
                  ? 'bg-teal-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
              }`}
            >
              {yr}
            </button>
          ))}
        </div>

        {/* 5 Summary Mini-Cards */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-xl bg-blue-50/70 px-3 py-2.5">
            <p className="text-[11px] font-semibold text-blue-700">
              Male ({selectedYear})
            </p>
            <p className="mt-0.5 font-display text-base font-extrabold text-slate-900">
              {snapshot.maleTotalM.toFixed(1)}M
              <span className="ml-1 text-xs font-semibold text-blue-700">
                ({snapshot.maleSharePct}%)
              </span>
            </p>
          </div>
          <div className="rounded-xl bg-rose-50/70 px-3 py-2.5">
            <p className="text-[11px] font-semibold text-rose-700">
              Female ({selectedYear})
            </p>
            <p className="mt-0.5 font-display text-base font-extrabold text-slate-900">
              {snapshot.femaleTotalM.toFixed(1)}M
              <span className="ml-1 text-xs font-semibold text-rose-700">
                ({snapshot.femaleSharePct}%)
              </span>
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5">
            <p className="text-[11px] font-semibold text-slate-600">Youth (0–14)</p>
            <p className="mt-0.5 font-display text-base font-extrabold text-slate-900">
              {snapshot.youthPct.toFixed(1)}%
            </p>
          </div>
          <div className="rounded-xl bg-teal-50/70 px-3 py-2.5">
            <p className="text-[11px] font-semibold text-teal-800">
              Working-Age (15–64)
            </p>
            <p className="mt-0.5 font-display text-base font-extrabold text-slate-900">
              {snapshot.workingAgePct.toFixed(1)}%
            </p>
          </div>
          <div className="col-span-2 rounded-xl bg-amber-50/80 px-3 py-2.5 sm:col-span-1">
            <p className="text-[11px] font-semibold text-amber-800">Seniors (65+)</p>
            <p className="mt-0.5 font-display text-base font-extrabold text-slate-900">
              {snapshot.seniorPct.toFixed(1)}%
            </p>
          </div>
        </div>

        {/* Butterfly Pyramid Canvas */}
        <div ref={cardChartRef} className="mt-3 h-[360px] w-full sm:h-[420px]" />

        {/* Footer */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5">
            <Cloud className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-medium text-slate-600">{data.origin}</span>
            <span className="text-slate-300">•</span>
            <span>{data.sourceName}</span>
          </div>
          <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            Annual Structural (2000–{data.latestYear})
          </span>
        </div>
      </section>

      {/* Enlarged Lightbox Modal */}
      <ChartModalShell
        open={enlarged}
        title={`China Population Pyramid (${modalYear})`}
        subtitle={`5-year age & sex distribution (${modalSnapshot.totalM.toFixed(1)}M total) · Fixed X-axis scale locked across 2000–${data.latestYear}`}
        onClose={() => setEnlarged(false)}
        onOpenMethodology={() => onOpenDetail(STATIC_INDICATOR_DETAILS.population_pyramid)}
        onDownloadPng={() =>
          downloadChartPng(
            modalChartInstanceRef.current,
            `China Population Pyramid ${modalYear}`
          )
        }
        onDownloadCsv={handleDownloadCsv}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {data.years.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setModalYear(yr)}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                  modalYear === yr
                    ? 'bg-teal-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setModalUnit('millions')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  modalUnit === 'millions'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                Millions
              </button>
              <button
                type="button"
                onClick={() => setModalUnit('percent')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  modalUnit === 'percent'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                % Share
              </button>
            </div>

            <button
              type="button"
              onClick={() => setModalCompare((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                modalCompare
                  ? 'border-teal-200 bg-teal-50 text-teal-800'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Overlay {baselineYear}
            </button>
          </div>
        </div>

        <div ref={modalChartElRef} className="h-[52vh] min-h-[380px] w-full sm:h-[58vh]" />
      </ChartModalShell>
    </>
  );
}
