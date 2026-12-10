import { useCallback, useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { defaultOrchestrator } from './agents/orchestrator';
import { CaseDossierPanel } from './components/CaseDossierPanel';
import { CaseFeed, type CaseFilterTab } from './components/CaseFeed';
import { HeaderBar } from './components/HeaderBar';
import { IntegrityTestsModal } from './components/IntegrityTestsModal';
import { KpiStrip } from './components/KpiStrip';
import { ReportModal } from './components/ReportModal';
import { SpatialRadarMap } from './components/SpatialRadarMap';
import {
  CAMPUS_ZONES,
  type CampusZoneId,
  type IntegrityTestResult,
  type NewCaseSubmission,
} from './lib/schemas';
import { defaultRepository } from './lib/store';
import { runIntegrityTestSuite } from './lib/tests';

const THEME_STORAGE_KEY = 'findora_ai_theme_mode';

export default function App() {
  const [revision, setRevision] = useState(0);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>('#FND-10482');
  const [selectedZone, setSelectedZone] = useState<CampusZoneId | null>(null);
  const [activeTab, setActiveTab] = useState<CaseFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [testsModalOpen, setTestsModalOpen] = useState(false);
  const [testsRunning, setTestsRunning] = useState(false);
  const [testResults, setTestResults] = useState<IntegrityTestResult[]>([]);
  const [geminiLive, setGeminiLive] = useState(false);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
  });

  // Sync Tailwind v4 `.dark` class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    }
  }, [darkMode]);

  // Subscribe to atomic repository mutations
  useEffect(() => {
    return defaultRepository.subscribe(() => {
      setRevision((r) => r + 1);
    });
  }, []);

  // Check server health for Gemini 2.5 Flash availability
  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && typeof data.geminiEnabled === 'boolean') {
          setGeminiLive(data.geminiEnabled);
        }
      })
      .catch(() => {
        // Offline/static fallback cleanly stays on deterministic engine
      });
    return () => {
      active = false;
    };
  }, []);

  // Sanitized public view models (Zero Secret Leakage Boundary)
  const allCases = useMemo(() => {
    void revision;
    return defaultRepository.getPublicCases();
  }, [revision]);

  const allTraces = useMemo(() => {
    void revision;
    return defaultRepository.getTraces();
  }, [revision]);

  const notifications = useMemo(() => {
    void revision;
    return defaultRepository.getNotifications();
  }, [revision]);

  // Filtered cases for Case Investigation Feed
  const filteredCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCases.filter((item) => {
      if (selectedZone && item.zone !== selectedZone) return false;

      if (activeTab === 'lost' && item.type !== 'lost') return false;
      if (activeTab === 'found' && item.type !== 'found') return false;
      if (
        activeTab === 'ai_matched' &&
        item.status !== 'ai_matched' &&
        item.status !== 'quiz_sent'
      ) {
        return false;
      }
      if (activeTab === 'verified' && item.status !== 'verified') return false;
      if (activeTab === 'recovered' && item.status !== 'recovered') return false;

      if (q) {
        const zoneName = CAMPUS_ZONES[item.zone].name.toLowerCase();
        const haystack = [
          item.id,
          item.title,
          item.description,
          item.category,
          zoneName,
          ...item.visualTags,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [allCases, selectedZone, activeTab, searchQuery]);

  // O(1) lookup for active dossier
  const selectedDossier = useMemo(() => {
    void revision;
    if (selectedCaseId) {
      const found = defaultRepository.getPublicCaseById(selectedCaseId);
      if (found) return found;
    }
    return filteredCases[0] ?? allCases[0];
  }, [revision, selectedCaseId, filteredCases, allCases]);

  const handleSubmitNewCase = useCallback(async (submission: NewCaseSubmission) => {
    const res = await defaultOrchestrator.submitNewCase(submission);
    if (res.ok && res.caseView) {
      setSelectedCaseId(res.caseView.id);
      setActiveTab('all');
      setSelectedZone(null);
      if (res.matchedCaseView) {
        setStatusAnnouncement(
          `Autonomous match detected for ${res.caseView.id} (${res.caseView.matchConfidence ?? 88}% confidence).`
        );
      } else {
        setStatusAnnouncement(`Case ${res.caseView.id} ingested and added to autonomous watchlist.`);
      }
    }
    return { ok: res.ok, errors: res.errors };
  }, []);

  const handleSubmitQuiz = useCallback((caseId: string, selectedIndices: number[]) => {
    const result = defaultOrchestrator.evaluateOwnershipQuiz(caseId, selectedIndices);
    setStatusAnnouncement(result.message);
    return result;
  }, []);

  const handleConfirmPin = useCallback((caseId: string, pin: string) => {
    const result = defaultOrchestrator.confirmRecoveryPin(caseId, pin);
    setStatusAnnouncement(result.message);
    return result;
  }, []);

  const handleResolveNearMiss = useCallback(async (caseId: string, answer: string) => {
    const result = await defaultOrchestrator.resolveNearMissClarification(caseId, answer);
    setStatusAnnouncement(result.message);
    return result;
  }, []);

  const handleRunIntegrityTests = useCallback(async () => {
    setTestsModalOpen(true);
    setTestsRunning(true);
    const results = await runIntegrityTestSuite();
    setTestResults(results);
    setTestsRunning(false);
    const passed = results.filter((r) => r.passed).length;
    setStatusAnnouncement(`Integrity suite finished: ${passed} of ${results.length} tests passed.`);
  }, []);

  const handleSelectCaseFromNotification = useCallback((caseId: string, notifId: string) => {
    defaultRepository.markNotificationRead(notifId);
    setSelectedCaseId(caseId);
    setActiveTab('all');
    setSelectedZone(null);
  }, []);

  const handleClearFilters = useCallback(() => {
    setSelectedZone(null);
    setActiveTab('all');
    setSearchQuery('');
  }, []);

  const handleResetDemo = useCallback(() => {
    defaultRepository.resetToSeed();
    setSelectedCaseId('#FND-10482');
    setSelectedZone(null);
    setActiveTab('all');
    setSearchQuery('');
    setStatusAnnouncement('Workspace restored to deterministic seed dossiers.');
  }, []);

  return (
    <div className="min-h-screen bg-[#F6F3EC] dark:bg-[#0D1015] text-[#12151C] dark:text-[#F4F2ED] transition-colors">
      {/* Screen-reader live announcement region */}
      <div className="sr-only" role="status" aria-live="polite">
        {statusAnnouncement}
      </div>

      {/* Top Command Header */}
      <HeaderBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenReportModal={() => setReportModalOpen(true)}
        onRunIntegrityTests={handleRunIntegrityTests}
        notifications={notifications}
        onMarkAllRead={() => defaultRepository.markAllNotificationsRead()}
        onSelectCaseFromNotification={handleSelectCaseFromNotification}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        geminiLive={geminiLive}
      />

      {/* Main Detective Command Center Workspace */}
      <main className="mx-auto max-w-[1440px] px-4 sm:px-6 py-6 space-y-6">
        {/* 4-Card KPI Telemetry Strip */}
        <KpiStrip cases={allCases} />

        {/* 12-Column Investigation Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column (4 cols) — Campus Spatial Radar Map */}
          <div className="lg:col-span-4">
            <SpatialRadarMap
              cases={allCases}
              selectedZone={selectedZone}
              onSelectZone={setSelectedZone}
              selectedCaseId={selectedDossier?.id ?? null}
              onSelectCase={(id) => setSelectedCaseId(id)}
            />
          </div>

          {/* Center Column (4 cols) — Case Investigation Feed */}
          <div className="lg:col-span-4">
            <CaseFeed
              cases={filteredCases}
              totalCount={allCases.length}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              selectedCaseId={selectedDossier?.id ?? null}
              onSelectCase={(id) => setSelectedCaseId(id)}
              selectedZone={selectedZone}
              onClearFilters={handleClearFilters}
              onOpenReportModal={() => setReportModalOpen(true)}
            />
          </div>

          {/* Right Column (4 cols) — Evidence Dossier & Live Multi-Agent Trace */}
          <div className="lg:col-span-4">
            <CaseDossierPanel
              dossier={selectedDossier}
              traces={allTraces}
              onSubmitQuiz={handleSubmitQuiz}
              onConfirmPin={handleConfirmPin}
              onResolveNearMiss={handleResolveNearMiss}
            />
          </div>
        </div>
      </main>

      {/* Quiet Operational Footer */}
      <footer className="mx-auto max-w-[1440px] px-4 sm:px-6 py-5 border-t border-[#E5E0D5] dark:border-[#242B37] flex flex-wrap items-center justify-between gap-3 text-xs text-stone-500 dark:text-slate-400">
        <p>
          FINDORA AI · Autonomous Lost &amp; Found Detective · Zero-Secret Vault Boundary &amp; WCAG AA Compliant
        </p>
        <button
          type="button"
          onClick={handleResetDemo}
          className="inline-flex items-center gap-1.5 font-medium text-stone-600 dark:text-slate-300 hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset Seed Cases</span>
        </button>
      </footer>

      {/* Modals */}
      <ReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        onSubmit={handleSubmitNewCase}
      />

      <IntegrityTestsModal
        open={testsModalOpen}
        running={testsRunning}
        results={testResults}
        onClose={() => setTestsModalOpen(false)}
        onRerun={handleRunIntegrityTests}
      />
    </div>
  );
}
