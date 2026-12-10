# FINDORA AI — The Lost & Found Detective

**FINDORA AI** is an autonomous, multi-agent Lost & Found Command Center built with React, TypeScript, Tailwind CSS, Express, and `@google/genai`. It matches lost and found items using multimodal visual tags, descriptions, causal timestamps, and campus spatial graphs—then autonomously verifies ownership via secret-attribute trap questions and coordinates contactless 4-digit PIN hand-off.

---

## Architecture Overview

### 1. Backend State Engine & Vault Repository (`src/lib/store.ts`, `src/lib/schemas.ts`)
- **O(1) Indexed Storage:** Backed by an in-memory `Map<string, InternalCaseRecord>` synchronized to `localStorage` with deterministic seed dossiers and zero external secrets required to boot.
- **Atomic 5-Stage Recovery State Machine:**
  `reported` → `ai_matched` → `quiz_sent` → `verified` → `recovered` (plus `escalated_security` on brute-force lockout).
- **Server-Side Gemini Upgrade (`server.ts`):** Whenever `GEMINI_API_KEY` (or `API_KEY`) is configured on the server, `/api/gemini/intake` and `/api/gemini/quiz` automatically upgrade `IntakeVisionAgent` and `OwnershipGuardianAgent` to live **`gemini-2.5-flash`** multimodal calls using the `@google/genai` SDK without ever exposing API keys to the browser.

### 2. AI Integrity & Security Guardrails (`src/lib/integrity.ts`)
- **Zero Secret Leakage Boundary:** Internal vault records (`InternalCaseRecord`) are strictly projected through `toPublicCaseView()` before entering React UI state (`PublicCaseView`). `secretAttributes`, `correctOptionIndex`, and unverified `handoffPin` values are stripped at the boundary.
- **Input Validation & XSS Sanitization:** All submissions pass through `validateSubmission()`, `sanitizeText()`, and `sanitizeImageUrl()` to strip HTML/script tags, block `javascript:`/`data:text/html` URIs, and enforce payload bounds.
- **Privacy Shield Auto-Redaction:** Automatically detects sensitive items (`IDs & Wallets`, passports, credit cards, exposed laptop/phone screens) and sets `privacyRedacted: true`, blurring public evidence thumbnails until ownership verification succeeds.
- **Causal & Spatiotemporal Physics:** Enforces physical causality (`found_timestamp >= lost_timestamp` with a 15-minute soft clock-drift buffer) and evaluates sector proximity over a 6-node campus adjacency graph (`96%` exact sector, `78%` adjacent sector, `35%` distant sector).
- **Anti-Brute-Force Lockout:** Ownership verification quizzes are hard-capped at **2 attempts**. A second incorrect submission atomically locks the claim and escalates custody to `escalated_security`.

### 3. Multi-Agent Orchestration Pipeline (`src/agents/orchestrator.ts`)
All four autonomous agents emit auditable `AgentTraceEntry` logs (`agentName`, `latencyMs`, `decision`, `confidence`, `reasoning`, `timestamp`):
1. **`IntakeVisionAgent`** — Extracts canonical visual tags, brand/color metadata, hidden owner-only micro-details (`secretAttributes`), and Privacy Shield sensitivity flags.
2. **`SpatiotemporalMatchAgent`** — Sweeps open opposite-type reports prospectively and retrospectively using an explainable 4-factor weighted score:
   - **Visual & Semantic Overlap (45%)** (including asymmetric text-to-image tag matching)
   - **Spatial Graph Proximity (25%)**
   - **Causal Temporal Alignment (20%)**
   - **Category & Hardware Match (10%)**
   - Applies confidence band gating: `≥ 78%` auto-matches and triggers verification; `55%–77%` emits a targeted `nearMissClarification` question; `< 55%` registers on continuous watchlist monitoring.
3. **`OwnershipGuardianAgent`** — Synthesizes 2–3 multiple-choice trap questions with plausible distractors from vault secrets, evaluates claims with the 2-attempt lockout boundary, and unlocks a 4-digit Hand-off PIN upon pass.
4. **`RecoveryCoordinatorAgent`** — Dispatches live Bell notifications, assigns a safe campus landmark or smart locker, and validates the 4-digit PIN to atomically close the case as `recovered`.

---

## Seed Dossiers Included
- **`#FND-10482`** — *Sony WH-1000XM5 Headphones* (`quiz_sent`, 93% match in Main Library) — Ready to test live ownership verification quiz or 2-attempt security lockout.
- **`#FND-10481`** — *Leather Wallet & Campus ID* (`verified`, `privacyRedacted: true`, Student Union) — PIN `4829` unlocked and ready to confirm smart locker hand-off.
- **`#FND-10480`** — *Silver MacBook Pro 14"* (`ai_matched`, 74% near-miss between Student Union & Tech Park) — Features an interactive Near-Miss Clarification prompt to escalate confidence above 78%.
- **`#FND-10479`** — *Blue AirTag Keychain* (`reported`, Riverside Watchlist) — Use `+ Report Lost / Found` → `"Fill Found Match for #FND-10479"` to watch live retrospective matching across all 4 agents.
- **`#FND-10478`** — *Yeti Rambler Bottle* (`recovered`, Transit Hub) — Completed 5-stage recovery reference case.

---

## Automated Integrity Tests & Accessibility
- **Interactive Self-Test Runner (`src/lib/tests.ts`):** Click **`Run Integrity Tests`** in the top header to execute 7 isolated assertions validating XSS sanitization, Zero Secret Leakage, Privacy Shield auto-redaction, causal/spatial physics, asymmetric multimodal matching, 2-attempt lockout, and atomic 5-stage PIN recovery.
- **WCAG AA Accessibility:** Semantic landmarks (`<header>`, `<main>`, `<section>`, `<footer>`), ARIA roles/labels (`role="dialog"`, `role="tablist"`, `role="log"`, `aria-live="polite"`), keyboard `Escape` modal dismissal, visible amber `:focus-visible` outlines, tabular numerals (`tabular-nums`), dual Light Parchment / Dark Obsidian themes, and `prefers-reduced-motion` support.

---

## Local Development

```bash
npm install
npm run dev      # Starts Express + Vite server on http://localhost:3000
npm run lint     # TypeScript type-check (tsc --noEmit)
npm run build    # Production bundle
```
