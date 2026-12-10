import React, { useEffect } from 'react';
import { CheckCircle2, RefreshCw, X, XCircle } from 'lucide-react';
import type { IntegrityTestResult } from '../lib/schemas';

interface IntegrityTestsModalProps {
  open: boolean;
  running: boolean;
  results: IntegrityTestResult[];
  onClose: () => void;
  onRerun: () => void;
}

export const IntegrityTestsModal: React.FC<IntegrityTestsModalProps> = ({
  open,
  running,
  results,
  onClose,
  onRerun,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  const passedCount = results.filter((r) => r.passed).length;
  const totalLatency = results.reduce((sum, r) => sum + r.latencyMs, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="integrity-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-[#E5E0D5] dark:border-[#2A3241] bg-white dark:bg-[#151A22] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#EFECE4] dark:border-[#242B37] flex items-center justify-between gap-4">
          <div>
            <h2
              id="integrity-modal-title"
              className="font-display text-base font-bold text-[#12151C] dark:text-[#F4F2ED]"
            >
              Automated Integrity & Multi-Agent Verification Suite
            </h2>
            <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {running
                ? 'Executing isolated vault & agent assertions...'
                : `${passedCount}/${results.length} assertions passed in ${totalLatency}ms (isolated in-memory store)`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close integrity test runner"
            className="h-9 w-9 rounded-lg border border-[#E5E0D5] dark:border-[#2A3241] flex items-center justify-center text-stone-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-[#1D2430] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto divide-y divide-[#EFECE4] dark:divide-[#202734]">
          {results.map((r) => (
            <div key={r.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
              {r.passed ? (
                <CheckCircle2
                  className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <XCircle
                  className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#12151C] dark:text-[#F4F2ED]">
                    <span className="font-mono text-stone-500 dark:text-slate-400 mr-1.5">
                      {r.id}
                    </span>
                    {r.name}
                  </span>
                  <span className="font-mono text-[11px] text-stone-500 dark:text-slate-400 tabular-nums">
                    {r.category} · {r.latencyMs}ms ·{' '}
                    <span
                      className={
                        r.passed
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'text-rose-700 dark:text-rose-400 font-semibold'
                      }
                    >
                      {r.passed ? 'PASS' : 'FAIL'}
                    </span>
                  </span>
                </div>
                <p className="mt-1 text-xs text-stone-600 dark:text-slate-400 leading-relaxed">
                  {r.detail}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="px-6 py-3.5 border-t border-[#EFECE4] dark:border-[#242B37] bg-[#FAF8F3] dark:bg-[#0F141B] flex items-center justify-between gap-3">
          <span className="text-xs text-stone-500 dark:text-slate-400">
            Zero live data modified during execution.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRerun}
              disabled={running}
              className="h-9 px-3.5 rounded-lg border border-[#DDD7C9] dark:border-[#2A3241] bg-white dark:bg-[#151A22] text-xs font-semibold text-[#12151C] dark:text-[#F4F2ED] hover:bg-stone-50 dark:hover:bg-[#1D2430] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${running ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Re-run Suite</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg bg-[#12151C] dark:bg-amber-500 text-white dark:text-[#12151C] text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
