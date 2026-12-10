import type { CaseStatus } from './schemas';

export function formatRelativeTime(isoString: string): string {
  const diffMs = Date.now() - Date.parse(isoString);
  if (Number.isNaN(diffMs) || diffMs < 60_000) return 'Just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function getStatusDisplay(status: CaseStatus): {
  label: string;
  textClass: string;
  dotClass: string;
} {
  switch (status) {
    case 'reported':
      return {
        label: 'Watchlist Active',
        textClass: 'text-stone-700 dark:text-slate-300',
        dotClass: 'bg-stone-400 dark:bg-slate-500',
      };
    case 'ai_matched':
      return {
        label: 'AI Matched',
        textClass: 'text-amber-700 dark:text-amber-400',
        dotClass: 'bg-amber-500',
      };
    case 'quiz_sent':
      return {
        label: 'Quiz Dispatched',
        textClass: 'text-amber-800 dark:text-amber-300',
        dotClass: 'bg-amber-500',
      };
    case 'verified':
      return {
        label: 'Ownership Verified',
        textClass: 'text-emerald-700 dark:text-emerald-400',
        dotClass: 'bg-emerald-500',
      };
    case 'recovered':
      return {
        label: 'Recovered',
        textClass: 'text-emerald-800 dark:text-emerald-300',
        dotClass: 'bg-emerald-600',
      };
    case 'escalated_security':
      return {
        label: 'Security Escalated',
        textClass: 'text-rose-700 dark:text-rose-400',
        dotClass: 'bg-rose-600',
      };
  }
}

export function getStageIndex(status: CaseStatus): number {
  switch (status) {
    case 'reported':
      return 0;
    case 'ai_matched':
      return 1;
    case 'quiz_sent':
      return 2;
    case 'verified':
      return 3;
    case 'recovered':
      return 4;
    case 'escalated_security':
      return 2;
  }
}
