import React, { useState } from 'react';
import { Activity } from 'lucide-react';
import type { AgentName, AgentTraceEntry } from '../lib/schemas';
import { formatRelativeTime } from '../lib/format';

interface AgentTraceLogProps {
  traces: AgentTraceEntry[];
  selectedCaseId: string | null;
}

const AGENT_LABELS: Record<AgentName, { color: string }> = {
  IntakeVisionAgent: { color: 'text-sky-700 dark:text-sky-400' },
  SpatiotemporalMatchAgent: { color: 'text-amber-700 dark:text-amber-400' },
  OwnershipGuardianAgent: { color: 'text-violet-700 dark:text-violet-400' },
  RecoveryCoordinatorAgent: { color: 'text-emerald-700 dark:text-emerald-400' },
};

export const AgentTraceLog: React.FC<AgentTraceLogProps> = ({ traces, selectedCaseId }) => {
  const [scope, setScope] = useState<'case' | 'all'>('case');

  const visibleTraces =
    scope === 'case' && selectedCaseId
      ? traces.filter((t) => t.caseId === selectedCaseId)
      : traces;

  return (
    <div className="pt-4 border-t border-[#EFECE4] dark:border-[#242B37]">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-1.5">
          <Activity className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <h3 className="font-display text-xs font-semibold text-[#12151C] dark:text-[#F4F2ED]">
            Live Multi-Agent Trace Log
          </h3>
        </div>

        <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#F4F1E8] dark:bg-[#0F141B] text-[11px]">
          <button
            type="button"
            onClick={() => setScope('case')}
            className={`px-2 py-1 rounded font-medium cursor-pointer transition-colors ${
              scope === 'case'
                ? 'bg-white dark:bg-[#1D2430] text-[#12151C] dark:text-[#F4F2ED]'
                : 'text-stone-500 dark:text-slate-400'
            }`}
          >
            This Case
          </button>
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`px-2 py-1 rounded font-medium cursor-pointer transition-colors ${
              scope === 'all'
                ? 'bg-white dark:bg-[#1D2430] text-[#12151C] dark:text-[#F4F2ED]'
                : 'text-stone-500 dark:text-slate-400'
            }`}
          >
            All ({traces.length})
          </button>
        </div>
      </div>

      <div
        role="log"
        aria-live="polite"
        aria-label="Multi-agent decision trace feed"
        className="max-h-60 overflow-y-auto divide-y divide-[#F0ECE3] dark:divide-[#202734] rounded-lg border border-[#EAE5DA] dark:border-[#202734] bg-[#FAF8F3] dark:bg-[#0F141B]"
      >
        {visibleTraces.length === 0 ? (
          <p className="px-3.5 py-4 text-xs text-stone-500 dark:text-slate-400">
            No agent traces recorded for this filter yet.
          </p>
        ) : (
          visibleTraces.map((entry) => (
            <div key={entry.id} className="px-3.5 py-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                <span className={`font-semibold ${AGENT_LABELS[entry.agentName].color}`}>
                  {entry.agentName}
                </span>
                <span className="font-mono text-[11px] text-stone-500 dark:text-slate-400 tabular-nums">
                  {entry.latencyMs}ms · {entry.confidence}% · {formatRelativeTime(entry.timestamp)}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-[#12151C] dark:text-[#E5E7EB]">
                <span className="text-stone-500 dark:text-slate-400">{entry.caseId}</span>
                <span aria-hidden="true">/</span>
                <span className="font-medium truncate">{entry.decision}</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-stone-600 dark:text-slate-400">
                {entry.reasoning}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
