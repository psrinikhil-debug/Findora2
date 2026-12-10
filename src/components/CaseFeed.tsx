import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  EyeOff,
  PackageSearch,
  ShieldAlert,
} from 'lucide-react';
import {
  CAMPUS_ZONES,
  RECOVERY_STAGES,
  type CampusZoneId,
  type PublicCaseView,
} from '../lib/schemas';
import { formatRelativeTime, getStageIndex, getStatusDisplay } from '../lib/format';

export type CaseFilterTab = 'all' | 'lost' | 'found' | 'ai_matched' | 'verified' | 'recovered';

const FILTER_TABS: ReadonlyArray<{ id: CaseFilterTab; label: string }> = [
  { id: 'all', label: 'All Cases' },
  { id: 'lost', label: 'Lost' },
  { id: 'found', label: 'Found' },
  { id: 'ai_matched', label: 'AI Matched' },
  { id: 'verified', label: 'Verified' },
  { id: 'recovered', label: 'Recovered' },
];

interface CaseFeedProps {
  cases: PublicCaseView[];
  totalCount: number;
  activeTab: CaseFilterTab;
  onTabChange: (tab: CaseFilterTab) => void;
  selectedCaseId: string | null;
  onSelectCase: (caseId: string) => void;
  selectedZone: CampusZoneId | null;
  onClearFilters: () => void;
  onOpenReportModal: () => void;
}

const EvidenceThumbnail: React.FC<{ item: PublicCaseView }> = ({ item }) => {
  const [imgError, setImgError] = useState(false);
  const shouldBlur =
    item.privacyRedacted && item.status !== 'verified' && item.status !== 'recovered';

  if (!item.imageUrl || imgError) {
    return (
      <div className="w-20 h-20 rounded-lg bg-[#EFECE4] dark:bg-[#1D2430] border border-[#E5E0D5] dark:border-[#2A3241] flex flex-col items-center justify-center text-stone-500 dark:text-slate-400 shrink-0">
        <PackageSearch className="h-5 w-5" aria-hidden="true" />
        <span className="text-[10px] font-medium mt-1">Text-only</span>
      </div>
    );
  }

  return (
    <div className="relative w-20 h-20 rounded-lg overflow-hidden bg-stone-200 dark:bg-slate-800 border border-[#E5E0D5] dark:border-[#2A3241] shrink-0">
      <img
        src={item.imageUrl}
        alt={shouldBlur ? `Privacy-redacted thumbnail of ${item.title}` : item.title}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`w-full h-full object-cover transition-transform duration-200 ${
          shouldBlur ? 'blur-md scale-110' : ''
        }`}
      />
      {shouldBlur && (
        <div
          className="absolute inset-0 bg-[#12151C]/45 flex flex-col items-center justify-center text-white px-1 text-center"
          title="Privacy Shield auto-redaction active until ownership is verified"
        >
          <EyeOff className="h-4 w-4 mb-0.5" aria-hidden="true" />
          <span className="text-[9px] font-semibold leading-tight">PII Masked</span>
        </div>
      )}
    </div>
  );
};

export const CaseFeed: React.FC<CaseFeedProps> = ({
  cases,
  totalCount,
  activeTab,
  onTabChange,
  selectedCaseId,
  onSelectCase,
  selectedZone,
  onClearFilters,
  onOpenReportModal,
}) => {
  return (
    <section
      aria-label="Case Investigation Feed"
      className="rounded-xl border border-[#E5E0D5] dark:border-[#242B37] bg-white dark:bg-[#151A22] flex flex-col"
    >
      {/* Header & Filter Segmented Tabs */}
      <div className="px-5 py-4 border-b border-[#EFECE4] dark:border-[#242B37]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#12151C] dark:text-[#F4F2ED]">
              Case Investigation Feed
            </h2>
            <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5 tabular-nums">
              Showing {cases.length} of {totalCount} records
              {selectedZone ? ` · ${CAMPUS_ZONES[selectedZone].name}` : ''}
            </p>
          </div>
          {selectedZone && (
            <button
              type="button"
              onClick={onClearFilters}
              className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reset filter
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Filter cases by workflow stage or report type"
          className="mt-3 flex flex-wrap gap-1 p-1 rounded-lg bg-[#F4F1E8] dark:bg-[#0F141B]"
        >
          {FILTER_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onTabChange(tab.id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-white dark:bg-[#1D2430] text-[#12151C] dark:text-[#F4F2ED] shadow-xs'
                    : 'text-stone-600 dark:text-slate-400 hover:text-[#12151C] dark:hover:text-[#F4F2ED]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Case List */}
      <div className="divide-y divide-[#EFECE4] dark:divide-[#202734] max-h-[820px] overflow-y-auto">
        {cases.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-[#12151C] dark:text-[#F4F2ED]">
              No cases match the current filters
            </p>
            <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 max-w-xs mx-auto">
              Adjust your sector or status filter, or file a new Lost/Found report to trigger the autonomous matching agents.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={onClearFilters}
                className="px-3.5 py-2 rounded-lg border border-[#DDD7C9] dark:border-[#2A3241] text-xs font-medium text-[#12151C] dark:text-[#F4F2ED] hover:bg-stone-50 dark:hover:bg-[#1D2430] cursor-pointer"
              >
                Clear filters
              </button>
              <button
                type="button"
                onClick={onOpenReportModal}
                className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-xs font-semibold text-[#12151C] cursor-pointer"
              >
                Report Item
              </button>
            </div>
          </div>
        ) : (
          cases.map((item) => {
            const isSelected = item.id === selectedCaseId;
            const statusInfo = getStatusDisplay(item.status);
            const activeStageIdx = getStageIndex(item.status);
            const isEscalated = item.status === 'escalated_security';

            return (
              <article
                key={item.id}
                onClick={() => onSelectCase(item.id)}
                className={`px-5 py-4 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-amber-50/75 dark:bg-amber-500/8'
                    : 'hover:bg-[#FAF8F3] dark:hover:bg-[#1A202B]'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <EvidenceThumbnail item={item} />

                  <div className="min-w-0 flex-1">
                    {/* Quiet 1-line unboxed metadata kicker */}
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono font-semibold text-[#12151C] dark:text-[#F4F2ED] tabular-nums">
                          {item.id}
                        </span>
                        <span className="text-stone-400 dark:text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={`font-semibold ${
                            item.type === 'lost'
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {item.type === 'lost' ? 'Lost' : 'Found'}
                        </span>
                        <span className="text-stone-400 dark:text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        <span className={`font-medium ${statusInfo.textClass}`}>
                          {statusInfo.label}
                        </span>
                      </div>

                      {typeof item.matchConfidence === 'number' && (
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums ${
                            item.matchConfidence >= 78
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {item.matchConfidence}% match
                        </span>
                      )}
                    </div>

                    {/* Primary Case Title */}
                    <h3 className="mt-1 font-display text-sm font-semibold text-[#12151C] dark:text-[#F4F2ED] truncate">
                      {item.title}
                    </h3>

                    {/* Zone & Relative Timestamp */}
                    <p className="mt-0.5 text-xs text-stone-600 dark:text-slate-400">
                      {CAMPUS_ZONES[item.zone].name}{' '}
                      <span aria-hidden="true">·</span>{' '}
                      <span className="tabular-nums">{formatRelativeTime(item.timestamp)}</span>
                      {item.privacyRedacted && (
                        <>
                          {' '}
                          <span aria-hidden="true">·</span>{' '}
                          <span className="text-amber-800 dark:text-amber-300 font-medium">
                            Privacy Shield
                          </span>
                        </>
                      )}
                    </p>

                    {/* Clean Unboxed Visual Tags */}
                    <p className="mt-1.5 text-[11px] text-stone-500 dark:text-slate-400 truncate">
                      {item.visualTags.slice(0, 4).join(' · ')}
                    </p>
                  </div>
                </div>

                {/* 5-Stage Horizontal Recovery Progress Stepper */}
                <div className="mt-3.5 pt-3 border-t border-[#F0ECE3] dark:border-[#202734]">
                  {isEscalated ? (
                    <div className="flex items-center justify-between gap-2 text-xs text-rose-700 dark:text-rose-400 font-medium">
                      <span className="flex items-center gap-1.5">
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Locked after 2 failed verification attempts — Escalated to Campus Security
                      </span>
                    </div>
                  ) : (
                    <div
                      className="grid grid-cols-5 gap-1.5"
                      aria-label={`Recovery progress: ${statusInfo.label}`}
                    >
                      {RECOVERY_STAGES.map((stage, idx) => {
                        const completed = idx <= activeStageIdx;
                        const isCurrent = idx === activeStageIdx;
                        return (
                          <div key={stage.key} className="min-w-0">
                            <div
                              className={`h-1.5 rounded-full transition-colors ${
                                completed
                                  ? item.status === 'recovered' || item.status === 'verified'
                                    ? 'bg-emerald-500'
                                    : 'bg-amber-500'
                                  : 'bg-[#E9E4D8] dark:bg-[#232A37]'
                              }`}
                            />
                            <p
                              className={`mt-1 text-[10px] truncate ${
                                isCurrent
                                  ? 'font-semibold text-[#12151C] dark:text-[#F4F2ED]'
                                  : completed
                                  ? 'text-stone-600 dark:text-slate-300'
                                  : 'text-stone-400 dark:text-slate-500'
                              }`}
                            >
                              {stage.shortLabel}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Footer Row: Near-miss hint + Inspect Dossier trigger */}
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
                      {item.nearMissClarification && !item.nearMissClarification.resolved ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                          Clarification requested (74% band)
                        </span>
                      ) : item.status === 'quiz_sent' ? (
                        'Ownership quiz awaiting response'
                      ) : item.status === 'verified' ? (
                        '4-digit PIN ready for locker confirmation'
                      ) : item.status === 'recovered' ? (
                        `Recovered via ${item.handoffLocation ?? 'Smart Locker'}`
                      ) : (
                        'Autonomous watchlist sweep active'
                      )}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectCase(item.id);
                      }}
                      className={`text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                        isSelected
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-[#12151C] dark:text-[#F4F2ED] hover:text-amber-700 dark:hover:text-amber-400'
                      }`}
                    >
                      <span>Inspect Dossier</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
};
