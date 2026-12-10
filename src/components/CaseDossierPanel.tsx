import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  CAMPUS_ZONES,
  type AgentTraceEntry,
  type PinConfirmationResult,
  type PublicCaseView,
  type QuizEvaluationResult,
} from '../lib/schemas';
import { formatRelativeTime, getStatusDisplay } from '../lib/format';
import { AgentTraceLog } from './AgentTraceLog';

interface CaseDossierPanelProps {
  dossier: PublicCaseView | undefined;
  traces: AgentTraceEntry[];
  onSubmitQuiz: (caseId: string, selectedIndices: number[]) => QuizEvaluationResult;
  onConfirmPin: (caseId: string, pin: string) => PinConfirmationResult;
  onResolveNearMiss: (
    caseId: string,
    answer: string
  ) => Promise<{ escalated: boolean; confidence: number; message: string }>;
}

const ScoreBar: React.FC<{ label: string; weight: string; value: number; note?: string }> = ({
  label,
  weight,
  value,
  note,
}) => (
  <div>
    <div className="flex items-center justify-between text-xs mb-1">
      <span className="text-stone-700 dark:text-slate-300 font-medium">
        {label}{' '}
        <span className="text-stone-400 dark:text-slate-500 font-normal">({weight})</span>
      </span>
      <span className="font-mono font-semibold text-[#12151C] dark:text-[#F4F2ED] tabular-nums">
        {value}%
      </span>
    </div>
    <div className="h-1.5 rounded-full bg-[#EAE5DA] dark:bg-[#232A37] overflow-hidden">
      <div
        className={`h-full rounded-full transition-all duration-300 ${
          value >= 78 ? 'bg-emerald-500' : value >= 55 ? 'bg-amber-500' : 'bg-rose-500'
        }`}
        style={{ width: `${Math.max(4, Math.min(100, value))}%` }}
      />
    </div>
    {note && <p className="mt-0.5 text-[11px] text-stone-500 dark:text-slate-400">{note}</p>}
  </div>
);

export const CaseDossierPanel: React.FC<CaseDossierPanelProps> = ({
  dossier,
  traces,
  onSubmitQuiz,
  onConfirmPin,
  onResolveNearMiss,
}) => {
  const [previewPrivacyMask, setPreviewPrivacyMask] = useState(true);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizFeedback, setQuizFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );
  const [pinInput, setPinInput] = useState('');
  const [pinFeedback, setPinFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );
  const [clarificationInput, setClarificationInput] = useState('');
  const [clarificationStatus, setClarificationStatus] = useState<string | null>(null);
  const [submittingClarification, setSubmittingClarification] = useState(false);
  const [imgError, setImgError] = useState(false);

  // Reset interactive form state when switching cases
  useEffect(() => {
    setSelectedAnswers({});
    setQuizFeedback(null);
    setPinInput('');
    setPinFeedback(null);
    setClarificationInput('');
    setClarificationStatus(null);
    setImgError(false);
    setPreviewPrivacyMask(
      Boolean(
        dossier?.privacyRedacted &&
          dossier.status !== 'verified' &&
          dossier.status !== 'recovered'
      )
    );
  }, [dossier?.id, dossier?.privacyRedacted, dossier?.status]);

  if (!dossier) {
    return (
      <section
        aria-label="Evidence Dossier"
        className="rounded-xl border border-[#E5E0D5] dark:border-[#242B37] bg-white dark:bg-[#151A22] p-6"
      >
        <p className="text-sm text-stone-500 dark:text-slate-400">
          Select a case from the Investigation Feed or Campus Radar to inspect its dossier.
        </p>
      </section>
    );
  }

  const statusInfo = getStatusDisplay(dossier.status);
  const attemptsRemaining = Math.max(0, dossier.maxQuizAttempts - dossier.quizAttempts);
  const isVerifiedOrRecovered = dossier.status === 'verified' || dossier.status === 'recovered';

  // Enforce automatic blur on sensitive unverified items, while letting users preview PII redaction
  const enforceMandatoryRedaction = dossier.privacyRedacted && !isVerifiedOrRecovered;
  const applyBlur = enforceMandatoryRedaction || previewPrivacyMask;

  const handleQuizSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const indices = dossier.quizQuestions.map((_, idx) => selectedAnswers[idx] ?? -1);
    if (indices.some((i) => i < 0)) {
      setQuizFeedback({
        type: 'error',
        text: 'Select an answer for every ownership challenge question before submitting.',
      });
      return;
    }
    const res = onSubmitQuiz(dossier.id, indices);
    setQuizFeedback({
      type: res.success ? 'success' : 'error',
      text: res.message,
    });
  };

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onConfirmPin(dossier.id, pinInput);
    setPinFeedback({
      type: res.success ? 'success' : 'error',
      text: res.message,
    });
    if (res.success) {
      setPinInput('');
    }
  };

  const handleClarificationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingClarification(true);
    try {
      const res = await onResolveNearMiss(dossier.id, clarificationInput);
      setClarificationStatus(res.message);
      if (res.escalated) {
        setClarificationInput('');
      }
    } finally {
      setSubmittingClarification(false);
    }
  };

  return (
    <section
      aria-label={`Evidence Dossier for ${dossier.id}`}
      className="rounded-xl border border-[#E5E0D5] dark:border-[#242B37] bg-white dark:bg-[#151A22] flex flex-col"
    >
      {/* Dossier Header */}
      <div className="px-5 py-4 border-b border-[#EFECE4] dark:border-[#242B37]">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="font-mono font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
              {dossier.id}
            </span>
            <span className="text-stone-400" aria-hidden="true">
              ·
            </span>
            <span className={`font-semibold ${statusInfo.textClass}`}>{statusInfo.label}</span>
          </div>
          <span className="text-stone-500 dark:text-slate-400 tabular-nums">
            {formatRelativeTime(dossier.timestamp)}
          </span>
        </div>

        <h2 className="mt-1 font-display text-base font-bold text-[#12151C] dark:text-[#F4F2ED]">
          {dossier.title}
        </h2>
        <p className="mt-1 text-xs text-stone-600 dark:text-slate-400 leading-relaxed">
          {dossier.description}
        </p>
        <p className="mt-2 text-[11px] text-stone-500 dark:text-slate-400">
          {dossier.category} <span aria-hidden="true">·</span> {CAMPUS_ZONES[dossier.zone].name}{' '}
          <span aria-hidden="true">·</span> Reported by {dossier.reporterAlias}
        </p>
      </div>

      {/* Main Dossier Body */}
      <div className="p-5 space-y-5 overflow-y-auto max-h-[820px]">
        {/* Evidence Photo + Privacy Shield Toggle */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-[#12151C] dark:text-[#F4F2ED]">
              Evidence Capture
            </span>
            <button
              type="button"
              onClick={() => {
                if (!enforceMandatoryRedaction) {
                  setPreviewPrivacyMask((prev) => !prev);
                }
              }}
              disabled={enforceMandatoryRedaction}
              aria-pressed={applyBlur}
              className={`text-xs font-medium inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-colors ${
                enforceMandatoryRedaction
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 cursor-not-allowed'
                  : 'border-[#DDD7C9] dark:border-[#2A3241] bg-[#FAF8F3] dark:bg-[#10151D] text-stone-700 dark:text-slate-300 hover:border-amber-500 cursor-pointer'
              }`}
              title={
                enforceMandatoryRedaction
                  ? 'Mandatory PII auto-blur locked until ownership is verified'
                  : 'Toggle Privacy Shield blur mask preview'
              }
            >
              {applyBlur ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {enforceMandatoryRedaction ? 'Privacy Shield Locked' : 'Privacy Shield: On'}
                  </span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Privacy Shield: Preview Off</span>
                </>
              )}
            </button>
          </div>

          {dossier.imageUrl && !imgError ? (
            <div className="relative aspect-[16/10] rounded-lg overflow-hidden border border-[#E5E0D5] dark:border-[#242B37] bg-stone-100 dark:bg-slate-900">
              <img
                src={dossier.imageUrl}
                alt={applyBlur ? `Privacy-redacted evidence for ${dossier.title}` : dossier.title}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className={`w-full h-full object-cover transition-all duration-200 ${
                  applyBlur ? 'blur-lg scale-105' : ''
                }`}
              />
              {applyBlur && (
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/45 to-black/30 flex flex-col items-center justify-center p-4 text-center text-white">
                  <Lock className="h-5 w-5 text-amber-400 mb-1.5" aria-hidden="true" />
                  <p className="text-xs font-semibold">Privacy Shield Auto-Redaction Active</p>
                  <p className="text-[11px] text-stone-200 mt-0.5 max-w-[260px]">
                    {enforceMandatoryRedaction
                      ? 'Sensitive ID/screen details stay masked on public views until ownership verification passes.'
                      : 'Previewing how FINDORA masks sensitive IDs, wallets, and screens before verification.'}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-[#DDD7C9] dark:border-[#2A3241] bg-[#FAF8F3] dark:bg-[#0F141B] px-4 py-6 text-center text-xs text-stone-500 dark:text-slate-400">
              Text-only report — asymmetric text-to-image tag matching enabled.
            </div>
          )}
        </div>

        {/* Explainable Multimodal Breakdown */}
        {dossier.matchBreakdown && (
          <div className="pt-4 border-t border-[#EFECE4] dark:border-[#242B37] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xs font-semibold text-[#12151C] dark:text-[#F4F2ED]">
                Explainable Multimodal Breakdown
              </h3>
              <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {dossier.matchBreakdown.overall}% Composite
              </span>
            </div>

            {dossier.matchedCounterpartTitle && (
              <p className="text-xs text-stone-600 dark:text-slate-400">
                Paired with{' '}
                <span className="font-mono font-semibold text-[#12151C] dark:text-[#F4F2ED]">
                  {dossier.matchedCaseId}
                </span>{' '}
                — {dossier.matchedCounterpartTitle}
              </p>
            )}

            <div className="space-y-2.5">
              <ScoreBar
                label="Visual & Semantic Overlap"
                weight="45%"
                value={dossier.matchBreakdown.visualSemantic}
                note={
                  dossier.matchBreakdown.asymmetricTextToImage
                    ? 'Asymmetric text-to-image tag alignment applied'
                    : undefined
                }
              />
              <ScoreBar
                label="Spatial Graph Proximity"
                weight="25%"
                value={dossier.matchBreakdown.spatialProximity}
                note={`Sector relation: ${dossier.matchBreakdown.spatialRelationship}`}
              />
              <ScoreBar
                label="Causal Temporal Alignment"
                weight="20%"
                value={dossier.matchBreakdown.causalTemporal}
                note={
                  dossier.matchBreakdown.causalPenaltyApplied
                    ? 'Causal physics penalty applied (found precedes lost)'
                    : 'Verified causal sequence (found >= lost)'
                }
              />
              <ScoreBar
                label="Category & Hardware Match"
                weight="10%"
                value={dossier.matchBreakdown.categoryHardware}
              />
            </div>
          </div>
        )}

        {/* Near-Miss Clarification Banner (55%-77% Band) */}
        {dossier.nearMissClarification && !dossier.nearMissClarification.resolved && (
          <div className="pt-4 border-t border-[#EFECE4] dark:border-[#242B37]">
            <div className="rounded-lg border border-amber-500/40 bg-amber-50/70 dark:bg-amber-500/10 p-4 space-y-3">
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="font-display text-xs font-semibold text-amber-950 dark:text-amber-200">
                    Near-Miss Clarification Required ({dossier.matchConfidence}%)
                  </h3>
                  <p className="text-xs text-amber-900/90 dark:text-amber-100/80 mt-1 leading-relaxed">
                    {dossier.nearMissClarification.question}
                  </p>
                </div>
              </div>

              <form onSubmit={handleClarificationSubmit} className="space-y-2.5">
                <label htmlFor="clarification-input" className="sr-only">
                  Provide clarifying detail
                </label>
                <input
                  id="clarification-input"
                  type="text"
                  value={clarificationInput}
                  onChange={(e) => setClarificationInput(e.target.value)}
                  placeholder="e.g., coiled white braided USB-C cable & aerospace sticker..."
                  className="w-full h-9 px-3 rounded-lg border border-amber-500/40 bg-white dark:bg-[#10151D] text-xs text-[#12151C] dark:text-[#F4F2ED]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-amber-900 dark:text-amber-300">
                    <span>Quick fill:</span>
                    {dossier.nearMissClarification.suggestedKeywords.map((kw) => (
                      <button
                        key={kw}
                        type="button"
                        onClick={() => setClarificationInput(kw)}
                        className="underline hover:text-amber-700 dark:hover:text-amber-200 cursor-pointer"
                      >
                        {kw}
                      </button>
                    ))}
                  </div>
                  <button
                    type="submit"
                    disabled={submittingClarification}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-[#12151C] text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    {submittingClarification ? 'Re-scoring...' : 'Submit Clarification'}
                  </button>
                </div>
              </form>
              {clarificationStatus && (
                <p
                  role="status"
                  aria-live="polite"
                  className="text-xs font-medium text-emerald-800 dark:text-emerald-300"
                >
                  {clarificationStatus}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Interactive Ownership Verification Challenge (Quiz Sent) */}
        {dossier.status === 'quiz_sent' && dossier.quizQuestions.length > 0 && (
          <div className="pt-4 border-t border-[#EFECE4] dark:border-[#242B37] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <h3 className="font-display text-xs font-semibold text-[#12151C] dark:text-[#F4F2ED]">
                  Ownership Verification Challenge
                </h3>
              </div>
              <span className="font-mono text-[11px] font-semibold text-stone-600 dark:text-slate-300 tabular-nums">
                {attemptsRemaining}/{dossier.maxQuizAttempts} tries left
              </span>
            </div>

            <p className="text-xs text-stone-600 dark:text-slate-400">
              Answer all vault-derived questions correctly to unlock the 4-digit Hand-off PIN. Two incorrect submissions trigger automatic Security Escalation.
            </p>

            <form onSubmit={handleQuizSubmit} className="space-y-4">
              {dossier.quizQuestions.map((q, qIdx) => (
                <fieldset key={q.id} className="space-y-2">
                  <legend className="text-xs font-semibold text-[#12151C] dark:text-[#F4F2ED] leading-snug">
                    {qIdx + 1}. {q.prompt}
                  </legend>
                  <div className="space-y-1.5">
                    {q.options.map((opt, optIdx) => {
                      const checked = selectedAnswers[qIdx] === optIdx;
                      return (
                        <label
                          key={`${q.id}-${optIdx}`}
                          className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                            checked
                              ? 'border-amber-500 bg-amber-500/10 text-[#12151C] dark:text-[#F4F2ED] font-medium'
                              : 'border-[#E5E0D5] dark:border-[#242B37] bg-[#FAF8F3] dark:bg-[#0F141B] text-stone-700 dark:text-slate-300 hover:border-amber-400/60'
                          }`}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            checked={checked}
                            onChange={() =>
                              setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                            }
                            className="mt-0.5 accent-amber-500"
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ))}

              {quizFeedback && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`rounded-lg px-3 py-2 text-xs font-medium ${
                    quizFeedback.type === 'success'
                      ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                      : 'bg-rose-500/15 text-rose-800 dark:text-rose-300'
                  }`}
                >
                  {quizFeedback.text}
                </div>
              )}

              <button
                type="submit"
                className="w-full h-10 rounded-lg bg-[#12151C] dark:bg-amber-500 hover:bg-[#232833] dark:hover:bg-amber-400 text-white dark:text-[#12151C] font-semibold text-xs transition-colors cursor-pointer"
              >
                Verify Ownership & Unlock PIN
              </button>
            </form>
          </div>
        )}

        {/* Security Escalation Lockout State */}
        {dossier.status === 'escalated_security' && (
          <div className="pt-4 border-t border-[#EFECE4] dark:border-[#242B37]">
            <div className="rounded-lg border border-rose-500/40 bg-rose-50/70 dark:bg-rose-500/10 p-4 space-y-2">
              <div className="flex items-center gap-2 text-rose-800 dark:text-rose-300">
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h3 className="font-display text-xs font-bold">
                  Security Escalation Lockout Active
                </h3>
              </div>
              <p className="text-xs text-rose-900/90 dark:text-rose-200/85 leading-relaxed">
                Anti-brute-force protection locked this claim after 2 failed quiz attempts. The vault PIN remains sealed, and custody has been routed to{' '}
                <span className="font-semibold">{CAMPUS_ZONES[dossier.zone].landmark}</span> for in-person photo ID inspection.
              </p>
            </div>
          </div>
        )}

        {/* 4-Digit PIN Hand-off Confirmation (Verified State) */}
        {dossier.status === 'verified' && dossier.verifiedHandoffPin && (
          <div className="pt-4 border-t border-[#EFECE4] dark:border-[#242B37] space-y-3">
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-500/10 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <h3 className="font-display text-xs font-bold">
                    Ownership Verified — Pickup Ready
                  </h3>
                </div>
                <span className="font-mono text-base font-bold tracking-widest text-emerald-800 dark:text-emerald-300 tabular-nums">
                  PIN {dossier.verifiedHandoffPin}
                </span>
              </div>

              <p className="text-xs text-emerald-900/90 dark:text-emerald-100/85 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{dossier.handoffLocation ?? CAMPUS_ZONES[dossier.zone].lockerName}</span>
              </p>

              <form onSubmit={handlePinSubmit} className="flex items-center gap-2">
                <label htmlFor="pin-confirm-input" className="sr-only">
                  Enter 4-digit Hand-off PIN to confirm item recovery
                </label>
                <div className="relative flex-1">
                  <KeyRound
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-stone-400"
                    aria-hidden="true"
                  />
                  <input
                    id="pin-confirm-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder={`Enter PIN (${dossier.verifiedHandoffPin})`}
                    className="w-full h-9 pl-8 pr-3 rounded-lg border border-emerald-500/40 bg-white dark:bg-[#10151D] font-mono text-xs tracking-widest text-[#12151C] dark:text-[#F4F2ED]"
                  />
                </div>
                <button
                  type="submit"
                  className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  Confirm Hand-off
                </button>
              </form>

              {pinFeedback && (
                <p
                  role="status"
                  aria-live="polite"
                  className={`text-xs font-medium ${
                    pinFeedback.type === 'success'
                      ? 'text-emerald-800 dark:text-emerald-300'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {pinFeedback.text}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Recovered Confirmation State */}
        {dossier.status === 'recovered' && (
          <div className="pt-4 border-t border-[#EFECE4] dark:border-[#242B37]">
            <div className="rounded-lg border border-emerald-500/35 bg-emerald-50/60 dark:bg-emerald-500/10 p-4 flex items-start gap-2.5">
              <CheckCircle2
                className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <h3 className="font-display text-xs font-bold text-emerald-900 dark:text-emerald-300">
                  Case Closed — Safely Recovered
                </h3>
                <p className="text-xs text-emerald-900/80 dark:text-emerald-100/80 mt-0.5">
                  Confirmed via PIN {dossier.verifiedHandoffPin} at{' '}
                  {dossier.handoffLocation ?? CAMPUS_ZONES[dossier.zone].lockerName}.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Watchlist State */}
        {dossier.status === 'reported' && (
          <div className="pt-4 border-t border-[#EFECE4] dark:border-[#242B37]">
            <p className="text-xs text-stone-600 dark:text-slate-400 leading-relaxed">
              <span className="font-semibold text-[#12151C] dark:text-[#F4F2ED]">
                Autonomous Watchlist Active:
              </span>{' '}
              SpatiotemporalMatchAgent continuously sweeps every newly filed opposite-type report across {CAMPUS_ZONES[dossier.zone].name} and adjacent sectors. Submit a matching Found report to watch live pairing trigger.
            </p>
          </div>
        )}

        {/* Live Multi-Agent Trace Log */}
        <AgentTraceLog traces={traces} selectedCaseId={dossier.id} />
      </div>
    </section>
  );
};
