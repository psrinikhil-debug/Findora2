/**
 * FINDORA AI Persistent State Engine & Vault Repository.
 * - O(1) Map lookup index for InternalCaseRecord
 * - Atomic 5-stage recovery state machine + escalated_security
 * - Strict Zero Secret Leakage Boundary: UI receives ONLY PublicCaseView
 * - localStorage persistence with safe fallback for isolated test runs
 */

import {
  CAMPUS_ZONES,
  type AgentTraceEntry,
  type CaseStatus,
  type InternalCaseRecord,
  type NotificationItem,
  type PinConfirmationResult,
  type PublicCaseView,
  type QuizEvaluationResult,
} from './schemas';
import { MAX_QUIZ_ATTEMPTS, generateHandoffPin, toPublicCaseView } from './integrity';
import { createSeedCases, createSeedNotifications, createSeedTraces } from './seedData';

const STORAGE_KEY = 'findora_ai_repository_v1';

const ALLOWED_TRANSITIONS: Record<CaseStatus, ReadonlyArray<CaseStatus>> = {
  reported: ['ai_matched', 'reported'],
  ai_matched: ['quiz_sent', 'ai_matched', 'escalated_security'],
  quiz_sent: ['verified', 'escalated_security', 'quiz_sent'],
  verified: ['recovered', 'verified'],
  recovered: ['recovered'],
  escalated_security: ['escalated_security'],
};

interface PersistedState {
  version: number;
  cases: InternalCaseRecord[];
  traces: AgentTraceEntry[];
  notifications: NotificationItem[];
  sequenceCounter: number;
}

export interface RepositoryOptions {
  persist?: boolean;
  seed?: {
    cases: InternalCaseRecord[];
    traces: AgentTraceEntry[];
    notifications: NotificationItem[];
  };
}

export class FindoraRepository {
  private caseMap = new Map<string, InternalCaseRecord>();
  private traces: AgentTraceEntry[] = [];
  private notifications: NotificationItem[] = [];
  private sequenceCounter = 10483;
  private persistEnabled: boolean;
  private listeners = new Set<() => void>();

  constructor(options: RepositoryOptions = {}) {
    this.persistEnabled = options.persist ?? true;

    if (options.seed) {
      this.hydrateFromSeed(options.seed.cases, options.seed.traces, options.seed.notifications);
      return;
    }

    if (!this.loadFromStorage()) {
      this.hydrateFromSeed(
        createSeedCases(),
        createSeedTraces(),
        createSeedNotifications()
      );
      this.saveToStorage();
    }
  }

  private hydrateFromSeed(
    cases: InternalCaseRecord[],
    traces: AgentTraceEntry[],
    notifications: NotificationItem[]
  ) {
    this.caseMap.clear();
    for (const c of cases) {
      this.caseMap.set(c.id, structuredClone(c));
    }
    this.traces = structuredClone(traces);
    this.notifications = structuredClone(notifications);
    this.sequenceCounter = 10483 + Math.max(0, cases.length - 5);
  }

  private loadFromStorage(): boolean {
    if (!this.persistEnabled || typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as PersistedState;
      if (parsed.version !== 1 || !Array.isArray(parsed.cases)) return false;

      this.caseMap.clear();
      for (const c of parsed.cases) {
        if (c && typeof c.id === 'string') {
          this.caseMap.set(c.id, c);
        }
      }
      this.traces = Array.isArray(parsed.traces) ? parsed.traces : [];
      this.notifications = Array.isArray(parsed.notifications) ? parsed.notifications : [];
      this.sequenceCounter =
        typeof parsed.sequenceCounter === 'number' ? parsed.sequenceCounter : 10483;
      return this.caseMap.size > 0;
    } catch {
      return false;
    }
  }

  private saveToStorage() {
    if (!this.persistEnabled || typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    try {
      const payload: PersistedState = {
        version: 1,
        cases: Array.from(this.caseMap.values()),
        traces: this.traces.slice(0, 120),
        notifications: this.notifications.slice(0, 60),
        sequenceCounter: this.sequenceCounter,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors gracefully
    }
  }

  private emit() {
    this.saveToStorage();
    for (const listener of this.listeners) {
      listener();
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  nextCaseId(): string {
    const id = `#FND-${this.sequenceCounter}`;
    this.sequenceCounter += 1;
    return id;
  }

  /**
   * PUBLIC UI BOUNDARY: Returns strictly sanitized PublicCaseView models.
   * Never exposes secretAttributes, correctOptionIndex, or unverified handoffPin.
   */
  getPublicCases(): PublicCaseView[] {
    return Array.from(this.caseMap.values())
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map(toPublicCaseView);
  }

  /**
   * PUBLIC UI BOUNDARY: O(1) lookup returning sanitized PublicCaseView.
   */
  getPublicCaseById(caseId: string): PublicCaseView | undefined {
    const rec = this.caseMap.get(caseId);
    return rec ? toPublicCaseView(rec) : undefined;
  }

  getTraces(): AgentTraceEntry[] {
    return [...this.traces];
  }

  getNotifications(): NotificationItem[] {
    return [...this.notifications];
  }

  /**
   * INTERNAL VAULT ACCESS: Used strictly by multi-agent orchestrator & integrity tests.
   */
  getInternalCase(caseId: string): InternalCaseRecord | undefined {
    const rec = this.caseMap.get(caseId);
    return rec ? structuredClone(rec) : undefined;
  }

  getInternalOpenCases(): InternalCaseRecord[] {
    return Array.from(this.caseMap.values())
      .filter((c) => c.status !== 'recovered' && c.status !== 'escalated_security')
      .map((c) => structuredClone(c));
  }

  upsertInternalCase(record: InternalCaseRecord) {
    const existing = this.caseMap.get(record.id);
    if (existing && existing.status !== record.status) {
      const allowed = ALLOWED_TRANSITIONS[existing.status];
      if (!allowed.includes(record.status)) {
        throw new Error(
          `Illegal state transition for ${record.id}: ${existing.status} -> ${record.status}`
        );
      }
    }
    this.caseMap.set(record.id, structuredClone({ ...record, updatedAt: new Date().toISOString() }));
    this.emit();
  }

  appendTrace(entry: Omit<AgentTraceEntry, 'id' | 'timestamp'> & { timestamp?: string }): AgentTraceEntry {
    const full: AgentTraceEntry = {
      ...entry,
      id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: entry.timestamp ?? new Date().toISOString(),
    };
    this.traces = [full, ...this.traces].slice(0, 120);
    this.emit();
    return full;
  }

  pushNotification(
    item: Omit<NotificationItem, 'id' | 'timestamp' | 'read'>
  ): NotificationItem {
    const full: NotificationItem = {
      ...item,
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      read: false,
    };
    this.notifications = [full, ...this.notifications].slice(0, 60);
    this.emit();
    return full;
  }

  markAllNotificationsRead() {
    this.notifications = this.notifications.map((n) => ({ ...n, read: true }));
    this.emit();
  }

  markNotificationRead(id: string) {
    this.notifications = this.notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
    this.emit();
  }

  /**
   * INTEGRITY BOUNDARY: Ownership verification challenge evaluation.
   * - Validates answers against vault quizVault without exposing correctOptionIndex.
   * - Enforces hard 2-attempt anti-brute-force lockout -> escalated_security.
   * - On pass, transitions atomically to `verified` and unlocks 4-digit handoffPin.
   */
  verifyOwnershipClaim(caseId: string, selectedIndices: number[]): QuizEvaluationResult {
    const rec = this.caseMap.get(caseId);
    if (!rec) {
      return {
        success: false,
        lockedOut: false,
        attemptsUsed: 0,
        attemptsRemaining: 0,
        status: 'reported',
        message: 'Case record not found.',
      };
    }

    if (rec.status === 'escalated_security' || rec.quizAttempts >= MAX_QUIZ_ATTEMPTS) {
      return {
        success: false,
        lockedOut: true,
        attemptsUsed: rec.quizAttempts,
        attemptsRemaining: 0,
        status: 'escalated_security',
        message:
          'Claim locked after 2 failed attempts. Case has been escalated to Campus Security for manual ID check.',
      };
    }

    if (rec.status === 'verified' || rec.status === 'recovered') {
      return {
        success: true,
        lockedOut: false,
        attemptsUsed: rec.quizAttempts,
        attemptsRemaining: Math.max(0, MAX_QUIZ_ATTEMPTS - rec.quizAttempts),
        status: rec.status,
        verifiedHandoffPin: rec.handoffPin,
        handoffLocation: rec.handoffLocation,
        message: 'Ownership is already verified.',
      };
    }

    if (!rec.quizVault.length || selectedIndices.length !== rec.quizVault.length) {
      return {
        success: false,
        lockedOut: false,
        attemptsUsed: rec.quizAttempts,
        attemptsRemaining: MAX_QUIZ_ATTEMPTS - rec.quizAttempts,
        status: rec.status,
        message: 'Please answer every ownership verification question before submitting.',
      };
    }

    const nextAttempts = rec.quizAttempts + 1;
    const allCorrect = rec.quizVault.every(
      (question, index) => selectedIndices[index] === question.correctOptionIndex
    );

    if (allCorrect) {
      const pin = rec.handoffPin ?? generateHandoffPin();
      const zoneInfo = CAMPUS_ZONES[rec.zone];
      const handoffLocation = rec.handoffLocation ?? zoneInfo.lockerName;

      const updated: InternalCaseRecord = {
        ...rec,
        quizAttempts: nextAttempts,
        status: 'verified',
        handoffPin: pin,
        handoffLocation,
        updatedAt: new Date().toISOString(),
      };
      this.caseMap.set(caseId, updated);
      this.emit();

      return {
        success: true,
        lockedOut: false,
        attemptsUsed: nextAttempts,
        attemptsRemaining: Math.max(0, MAX_QUIZ_ATTEMPTS - nextAttempts),
        status: 'verified',
        verifiedHandoffPin: pin,
        handoffLocation,
        message: `Ownership verified! 4-digit Hand-off PIN ${pin} unlocked for ${handoffLocation}.`,
      };
    }

    const lockedOut = nextAttempts >= MAX_QUIZ_ATTEMPTS;
    const nextStatus: CaseStatus = lockedOut ? 'escalated_security' : rec.status;
    const updated: InternalCaseRecord = {
      ...rec,
      quizAttempts: nextAttempts,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    this.caseMap.set(caseId, updated);
    this.emit();

    return {
      success: false,
      lockedOut,
      attemptsUsed: nextAttempts,
      attemptsRemaining: Math.max(0, MAX_QUIZ_ATTEMPTS - nextAttempts),
      status: nextStatus,
      message: lockedOut
        ? '2 incorrect attempts detected. Claim locked and escalated to Campus Security.'
        : 'Verification answers did not match vault evidence. 1 attempt remaining before security lockout.',
    };
  }

  /**
   * INTEGRITY BOUNDARY: Confirms 4-digit Hand-off PIN and atomically transitions verified -> recovered.
   */
  confirmPinHandoff(caseId: string, enteredPin: string): PinConfirmationResult {
    const rec = this.caseMap.get(caseId);
    if (!rec) {
      return { success: false, status: 'reported', message: 'Case not found.' };
    }
    if (rec.status === 'recovered') {
      return { success: true, status: 'recovered', message: 'Item is already marked recovered.' };
    }
    if (rec.status !== 'verified') {
      return {
        success: false,
        status: rec.status,
        message: 'Ownership verification must pass before confirming PIN hand-off.',
      };
    }

    const cleaned = enteredPin.replace(/\D/g, '').slice(0, 4);
    if (cleaned.length !== 4 || cleaned !== rec.handoffPin) {
      return {
        success: false,
        status: rec.status,
        message: 'PIN mismatch. Please check the 4-digit hand-off code and try again.',
      };
    }

    const nowIso = new Date().toISOString();
    const updated: InternalCaseRecord = {
      ...rec,
      status: 'recovered',
      recoveredAt: nowIso,
      updatedAt: nowIso,
    };
    this.caseMap.set(caseId, updated);
    this.emit();

    return {
      success: true,
      status: 'recovered',
      message: `PIN ${cleaned} confirmed at ${rec.handoffLocation ?? 'Security Desk'}. Item safely recovered!`,
    };
  }

  resetToSeed() {
    this.hydrateFromSeed(createSeedCases(), createSeedTraces(), createSeedNotifications());
    this.emit();
  }
}

export const defaultRepository = new FindoraRepository({ persist: true });
