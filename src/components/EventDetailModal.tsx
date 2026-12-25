import { useEffect } from 'react';
import { Calendar, Flag, TrendingUp, X } from 'lucide-react';
import type { NumberedPolicyEvent } from '../types';
import { formatEventDateLabel } from '../utils/events';

interface EventDetailModalProps {
  event: NumberedPolicyEvent | null;
  onClose: () => void;
}

export function EventDetailModal({ event, onClose }: EventDetailModalProps) {
  useEffect(() => {
    if (!event) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [event, onClose]);

  if (!event) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Policy event details: ${event.title}`}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                style={{ backgroundColor: event.color }}
              >
                <Flag className="h-3 w-3" />
                #{event.badgeIndex} · {event.category}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                <Calendar className="h-3 w-3" />
                {formatEventDateLabel(event)}
              </span>
            </div>
            <h2 className="mt-2 font-display text-lg font-extrabold text-slate-900">
              {event.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close policy event modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
            <p className="text-xs font-bold tracking-wide text-slate-600 uppercase">
              Event / Policy Overview
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
              {event.summary}
            </p>
          </div>

          <div className="rounded-xl border border-blue-200/80 bg-blue-50/70 p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-blue-900 uppercase">
              <TrendingUp className="h-4 w-4 text-blue-600" />
              <span>Expected Impact on Business Data</span>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-blue-950/90">
              {event.businessImpact}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
