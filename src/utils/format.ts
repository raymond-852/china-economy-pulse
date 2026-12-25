import type { Frequency, Freshness, Observation, Polarity, Timeframe } from '../types';

export function sliceObservationsByTimeframe(
  observations: Observation[],
  timeframe: Timeframe,
  frequency: Frequency
): Observation[] {
  if (timeframe === 'ALL' || observations.length === 0) return observations;
  const years = timeframe === '1Y' ? 1 : timeframe === '3Y' ? 3 : 5;
  const perYear = frequency === 'monthly' ? 12 : frequency === 'quarterly' ? 4 : 1;
  // Include 1 extra anchor point so lines connect cleanly across the selected window
  const minPoints = frequency === 'annual' ? Math.max(years + 1, 5) : years * perYear + 1;
  return observations.slice(-minPoints);
}

export function formatValue(value: number | null | undefined, unit: string): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  if (unit === '%') return `${value.toFixed(2)}%`;
  if (Math.abs(value) >= 10000) {
    return value.toLocaleString('en-US', { maximumFractionDigits: 0 });
  }
  if (Math.abs(value) >= 100) {
    return value.toLocaleString('en-US', { maximumFractionDigits: 1 });
  }
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function formatDelta(delta: number | null | undefined, isRate: boolean): string {
  if (delta === null || delta === undefined || Number.isNaN(delta)) return 'N/A';
  const sign = delta > 0 ? '+' : '';
  return isRate ? `${sign}${delta.toFixed(1)} pp` : `${sign}${delta.toFixed(1)}%`;
}

export function getDeltaColorClass(
  delta: number | null | undefined,
  polarity: Polarity
): string {
  if (delta === null || delta === undefined || Number.isNaN(delta) || delta === 0) {
    return 'text-slate-500';
  }
  if (polarity === 'neutral') {
    return 'text-slate-700';
  }
  const good = polarity === 'higher_better' ? delta > 0 : delta < 0;
  return good ? 'text-emerald-600' : 'text-rose-600';
}

export function getStatusBadgeStyle(status: 'Expanding' | 'Stable' | 'Contracting'): {
  badge: string;
  dot: string;
} {
  if (status === 'Expanding') {
    return {
      badge: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
      dot: 'bg-emerald-500',
    };
  }
  if (status === 'Contracting') {
    return {
      badge: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200',
      dot: 'bg-rose-500',
    };
  }
  return {
    badge: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200',
    dot: 'bg-amber-500',
  };
}

export function getFreshnessMeta(freshness: Freshness): {
  label: string;
  textClass: string;
  dotClass: string;
} {
  switch (freshness) {
    case 'fresh':
      return { label: 'Fresh', textClass: 'text-emerald-700', dotClass: 'bg-emerald-500' };
    case 'structural':
      return {
        label: 'Annual Structural',
        textClass: 'text-indigo-700',
        dotClass: 'bg-indigo-500',
      };
    case 'aging':
      return { label: 'Lagging', textClass: 'text-amber-700', dotClass: 'bg-amber-500' };
    case 'stale':
      return { label: 'Needs Refresh', textClass: 'text-rose-700', dotClass: 'bg-rose-500' };
    default:
      return { label: 'Pending', textClass: 'text-slate-500', dotClass: 'bg-slate-400' };
  }
}

export function formatUtcTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  } catch {
    return iso;
  }
}
