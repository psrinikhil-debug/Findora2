import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  FlaskConical,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import type { NotificationItem } from '../lib/schemas';
import { formatRelativeTime } from '../lib/format';

interface HeaderBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onOpenReportModal: () => void;
  onRunIntegrityTests: () => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onSelectCaseFromNotification: (caseId: string, notifId: string) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  geminiLive: boolean;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  searchQuery,
  onSearchChange,
  onOpenReportModal,
  onRunIntegrityTests,
  notifications,
  onMarkAllRead,
  onSelectCaseFromNotification,
  darkMode,
  onToggleDarkMode,
  geminiLive,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (!notifOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [notifOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E0D5] dark:border-[#242B37] bg-[#F6F3EC]/95 dark:bg-[#0D1015]/95 backdrop-blur-md">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        {/* Brand Identity + Live Autonomous Agents Status */}
        <div className="flex items-center gap-4 min-w-0 shrink-0">
          <div className="flex items-center gap-2.5">
            <div
              className="h-9 w-9 rounded-lg bg-[#12151C] dark:bg-amber-500 text-amber-400 dark:text-[#12151C] flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="flex items-baseline gap-2">
                <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#12151C] dark:text-[#F4F2ED] whitespace-nowrap">
                  FINDORA AI
                </h1>
                <span className="hidden xl:inline text-xs font-medium text-stone-500 dark:text-slate-400 whitespace-nowrap">
                  Detective Command Center
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                <span>4 Autonomous Agents Online</span>
                <span className="text-stone-400 dark:text-slate-500" aria-hidden="true">
                  ·
                </span>
                <span className="text-stone-600 dark:text-slate-400">
                  {geminiLive ? 'Gemini 2.5 Flash Active' : 'Local Deterministic Engine'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Multimodal Quick-Search Bar */}
        <div className="order-3 lg:order-2 w-full lg:flex-1 lg:max-w-md">
          <label htmlFor="findora-global-search" className="sr-only">
            Search cases by title, visual tag, zone, or Case ID
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <input
              id="findora-global-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search title, visual tag, sector, or #FND-10482..."
              className="w-full h-10 pl-9 pr-9 rounded-lg border border-[#DDD7C9] dark:border-[#2A3241] bg-white dark:bg-[#151A22] text-sm text-[#12151C] dark:text-[#F4F2ED] placeholder:text-stone-400 dark:placeholder:text-slate-500 focus:border-amber-500 dark:focus:border-amber-400 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search query"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-slate-200 rounded"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Primary & Utility Actions */}
        <div className="order-2 lg:order-3 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenReportModal}
            className="h-10 px-4 rounded-lg bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-[#12151C] font-semibold text-sm flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Report Lost / Found</span>
          </button>

          <button
            type="button"
            onClick={onRunIntegrityTests}
            className="h-10 px-3.5 rounded-lg border border-[#DDD7C9] dark:border-[#2A3241] bg-white dark:bg-[#151A22] hover:bg-stone-50 dark:hover:bg-[#1D2430] text-[#12151C] dark:text-[#F4F2ED] font-medium text-sm flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FlaskConical className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span className="hidden sm:inline">Run Integrity Tests</span>
            <span className="sm:hidden">Tests</span>
          </button>

          {/* Notifications Bell */}
          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label={`Notifications (${unreadCount} unread)`}
              aria-expanded={notifOpen}
              aria-haspopup="true"
              className="relative h-10 w-10 rounded-lg border border-[#DDD7C9] dark:border-[#2A3241] bg-white dark:bg-[#151A22] hover:bg-stone-50 dark:hover:bg-[#1D2430] text-[#12151C] dark:text-[#F4F2ED] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono font-semibold tabular-nums flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                role="dialog"
                aria-label="Recovery Alerts and Notifications"
                className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-[#E5E0D5] dark:border-[#2A3241] bg-white dark:bg-[#151A22] shadow-xl overflow-hidden z-50"
              >
                <div className="px-4 py-3 border-b border-[#EFECE4] dark:border-[#242B37] flex items-center justify-between">
                  <span className="font-display text-sm font-semibold text-[#12151C] dark:text-[#F4F2ED]">
                    Live Recovery Alerts
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Mark all read
                    </button>
                  )}
                </div>

                <ul className="max-h-80 overflow-y-auto divide-y divide-[#F0ECE3] dark:divide-[#202734]">
                  {notifications.length === 0 ? (
                    <li className="px-4 py-6 text-center text-sm text-stone-500 dark:text-slate-400">
                      No alerts yet. Autonomous agents will notify you on new matches.
                    </li>
                  ) : (
                    notifications.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectCaseFromNotification(item.caseId, item.id);
                            setNotifOpen(false);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-[#FAF8F3] dark:hover:bg-[#1B222D] transition-colors cursor-pointer ${
                            !item.read ? 'bg-amber-50/50 dark:bg-amber-500/5' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs mb-1">
                            <span className="font-mono font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                              {item.caseId}
                            </span>
                            <span className="text-stone-500 dark:text-slate-400 tabular-nums">
                              {formatRelativeTime(item.timestamp)}
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-[#12151C] dark:text-[#F4F2ED] leading-snug">
                            {item.title}
                          </p>
                          <p className="text-xs text-stone-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                            {item.message}
                          </p>
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            )}
          </div>

          {/* Light / Dark Mode Toggle */}
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light parchment mode' : 'Switch to dark obsidian mode'}
            className="h-10 w-10 rounded-lg border border-[#DDD7C9] dark:border-[#2A3241] bg-white dark:bg-[#151A22] hover:bg-stone-50 dark:hover:bg-[#1D2430] text-[#12151C] dark:text-[#F4F2ED] flex items-center justify-center transition-colors cursor-pointer"
          >
            {darkMode ? (
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-stone-700" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
