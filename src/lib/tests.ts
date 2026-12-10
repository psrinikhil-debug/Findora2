/**
 * FINDORA AI Interactive Self-Test & Integrity Verification Suite.
 * Executes isolated, deterministic assertions against all 4 autonomous agents,
 * Zero Secret Leakage Boundary, Privacy Shield, Causal/Spatiotemporal Physics,
 * Anti-Brute-Force Lockout, and Atomic 5-Stage PIN Recovery.
 */

import { FindoraOrchestrator } from '../agents/orchestrator';
import {
  computeCausalTemporalScore,
  computeSpatialScore,
  sanitizeImageUrl,
  sanitizeText,
  toPublicCaseView,
} from './integrity';
import type { IntegrityTestResult, InternalCaseRecord } from './schemas';
import { FindoraRepository } from './store';

async function runCase(
  id: string,
  name: string,
  category: IntegrityTestResult['category'],
  fn: () => Promise<string> | string
): Promise<IntegrityTestResult> {
  const start = performance.now();
  try {
    const detail = await fn();
    return {
      id,
      name,
      category,
      passed: true,
      latencyMs: Math.max(1, Math.round(performance.now() - start)),
      detail,
    };
  } catch (err) {
    return {
      id,
      name,
      category,
      passed: false,
      latencyMs: Math.max(1, Math.round(performance.now() - start)),
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export async function runIntegrityTestSuite(): Promise<IntegrityTestResult[]> {
  const results: IntegrityTestResult[] = [];

  // 1. XSS Sanitization & Safe URL Guard
  results.push(
    await runCase('T-01', 'HTML/XSS Input Sanitization & URL Protocol Guard', 'Security', () => {
      const cleaned = sanitizeText('<script>alert(1)</script><b>Sony</b> onclick=evil() Headphones');
      assert(!cleaned.includes('<script>') && !cleaned.includes('onclick='), `XSS leaked: ${cleaned}`);
      assert(cleaned.includes('Sony') && cleaned.includes('Headphones'), 'Valid text stripped unexpectedly');

      const blockedJs = sanitizeImageUrl('javascript:alert(1)');
      const blockedHtml = sanitizeImageUrl('data:text/html;base64,PHNjcmlwdD4=');
      const allowedAsset = sanitizeImageUrl('/src/assets/images/evidence_sony_headphones_1796911486826.jpg');
      assert(blockedJs === undefined, 'javascript: URI was not rejected');
      assert(blockedHtml === undefined, 'data:text/html URI was not rejected');
      assert(allowedAsset !== undefined, 'Valid local evidence asset was rejected');
      return 'Stripped script/event-handler payloads and rejected unsafe URI schemes.';
    })
  );

  // 2. Zero Secret Leakage Boundary
  results.push(
    await runCase('T-02', 'Zero Secret Leakage Boundary (Vault -> PublicCaseView)', 'Security', () => {
      const vaultRecord: InternalCaseRecord = {
        id: '#FND-TEST-1',
        type: 'found',
        title: 'Leather Wallet & Student ID',
        description: 'Brown wallet found near library.',
        category: 'IDs & Wallets',
        zone: 'main_library',
        timestamp: new Date().toISOString(),
        reporterAlias: 'Staff',
        visualTags: ['leather', 'wallet'],
        secretAttributes: ['TOP_SECRET_TRAM_TICKET'],
        privacyRedacted: true,
        status: 'quiz_sent',
        quizVault: [
          {
            id: 'q1',
            prompt: 'Hidden item?',
            options: ['Tram ticket', 'Key'],
            correctOptionIndex: 0,
          },
        ],
        quizAttempts: 0,
        maxQuizAttempts: 2,
        handoffPin: '9988',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        analysisSource: 'deterministic-engine',
      };

      const pub = toPublicCaseView(vaultRecord) as unknown as Record<string, unknown>;
      assert(!('secretAttributes' in pub), 'secretAttributes leaked onto PublicCaseView');
      assert(!('quizVault' in pub), 'quizVault leaked onto PublicCaseView');
      assert(pub.verifiedHandoffPin === undefined, 'Unverified handoffPin leaked before verification');

      const q0 = (pub.quizQuestions as Array<Record<string, unknown>>)[0];
      assert(!('correctOptionIndex' in q0), 'correctOptionIndex leaked inside quizQuestions');

      const serialized = JSON.stringify(pub);
      assert(!serialized.includes('TOP_SECRET_TRAM_TICKET'), 'Secret string found in serialized view');
      assert(!serialized.includes('9988'), 'Unverified PIN found in serialized view');
      return 'Verified secretAttributes, correctOptionIndex, and unverified handoffPin are stripped.';
    })
  );

  // 3. Privacy Shield Auto-Redaction on Sensitive Items
  results.push(
    await runCase('T-03', 'IntakeVisionAgent & Privacy Shield Auto-Redaction', 'Agents', async () => {
      const repo = new FindoraRepository({ persist: false, seed: { cases: [], traces: [], notifications: [] } });
      const orchestrator = new FindoraOrchestrator(repo, false);

      const res = await orchestrator.submitNewCase({
        type: 'found',
        title: 'Campus ID Card & Leather Wallet',
        description: 'Found a brown Fossil wallet containing a university ID badge near the cafe.',
        category: 'IDs & Wallets',
        zone: 'student_union',
        secretDetail: 'Folded metro receipt inside coin pocket',
      });

      assert(res.ok && res.caseView, 'Intake submission failed');
      assert(res.caseView.privacyRedacted === true, 'Privacy Shield failed to auto-redact IDs & Wallets');
      assert(res.caseView.visualTags.length >= 3, 'IntakeVisionAgent extracted too few tags');
      const traces = repo.getTraces();
      assert(
        traces.some((t) => t.agentName === 'IntakeVisionAgent'),
        'Missing auditable trace for IntakeVisionAgent'
      );
      return `Auto-redacted sensitive item and extracted ${res.caseView.visualTags.length} canonical visual tags.`;
    })
  );

  // 4. Causal & Spatiotemporal Physics
  results.push(
    await runCase('T-04', 'Causal Timeline Physics & Spatial Graph Proximity', 'Physics', () => {
      const exact = computeSpatialScore('main_library', 'main_library');
      const adjacent = computeSpatialScore('student_union', 'tech_park');
      const distant = computeSpatialScore('tech_park', 'riverside');
      assert(exact.score === 96 && exact.relationship === 'exact', `Expected exact=96, got ${exact.score}`);
      assert(adjacent.score === 78 && adjacent.relationship === 'adjacent', `Expected adjacent=78, got ${adjacent.score}`);
      assert(distant.score === 35 && distant.relationship === 'distant', `Expected distant=35, got ${distant.score}`);

      const now = Date.now();
      const validCausal = computeCausalTemporalScore(
        new Date(now - 60 * 60 * 1000).toISOString(),
        new Date(now - 20 * 60 * 1000).toISOString()
      );
      const impossibleCausal = computeCausalTemporalScore(
        new Date(now - 10 * 60 * 1000).toISOString(),
        new Date(now - 5 * 60 * 60 * 1000).toISOString()
      );
      assert(!validCausal.causalPenaltyApplied && validCausal.score >= 90, 'Valid timeline penalized');
      assert(
        impossibleCausal.causalPenaltyApplied && impossibleCausal.score <= 28,
        'Impossible found-before-lost timeline was not penalized'
      );
      return `Spatial graph (96% / 78% / 35%) and causal physics penalty (${impossibleCausal.score}% vs ${validCausal.score}%) verified.`;
    })
  );

  // 5. Autonomous Multimodal Match & Asymmetric Text-to-Image Matching
  results.push(
    await runCase('T-05', 'SpatiotemporalMatchAgent Autonomous Pairing (>= 78%)', 'Agents', async () => {
      const repo = new FindoraRepository({ persist: false, seed: { cases: [], traces: [], notifications: [] } });
      const orchestrator = new FindoraOrchestrator(repo, false);

      const lostTime = new Date(Date.now() - 45 * 60 * 1000).toISOString();
      const foundTime = new Date(Date.now() - 10 * 60 * 1000).toISOString();

      // Lost report WITHOUT photo
      const lostRes = await orchestrator.submitNewCase({
        type: 'lost',
        title: 'Sony WH-1000XM5 Matte Black Headphones',
        description: 'Lost matte black Sony wireless over-ear headphones on Main Library second floor.',
        category: 'Audio & Wearables',
        zone: 'main_library',
        timestamp: lostTime,
        secretDetail: 'Tiny brass star decal inside right hinge',
      });
      assert(lostRes.ok && lostRes.caseView?.status === 'reported', 'Initial lost report should start on watchlist');

      // Found report WITH photo (asymmetric text-to-image match)
      const foundRes = await orchestrator.submitNewCase({
        type: 'found',
        title: 'Matte Black Sony WH-1000XM5 Headphones',
        description: 'Found matte black Sony over-ear wireless headphones on study desk at Main Library.',
        category: 'Audio & Wearables',
        zone: 'main_library',
        timestamp: foundTime,
        imageUrl: '/src/assets/images/evidence_sony_headphones_1796911486826.jpg',
        secretDetail: 'Tiny brass star decal inside right hinge',
      });

      assert(foundRes.ok && foundRes.caseView, 'Found report submission failed');
      assert((foundRes.caseView.matchConfidence ?? 0) >= 78, `Expected match >= 78%, got ${foundRes.caseView.matchConfidence}`);
      assert(foundRes.caseView.status === 'quiz_sent', `Expected auto-transition to quiz_sent, got ${foundRes.caseView.status}`);
      assert(foundRes.caseView.matchBreakdown?.asymmetricTextToImage === true, 'Asymmetric text-to-image flag missing');
      return `Matched asymmetric pair at ${foundRes.caseView.matchConfidence}% confidence and auto-dispatched ${foundRes.caseView.quizQuestions.length} challenge questions.`;
    })
  );

  // 6. Anti-Brute-Force 2-Attempt Lockout
  results.push(
    await runCase('T-06', 'OwnershipGuardianAgent 2-Attempt Anti-Brute-Force Lockout', 'Security', async () => {
      const repo = new FindoraRepository({ persist: false, seed: { cases: [], traces: [], notifications: [] } });
      const orchestrator = new FindoraOrchestrator(repo, false);

      const tLost = new Date(Date.now() - 50 * 60 * 1000).toISOString();
      const tFound = new Date(Date.now() - 5 * 60 * 1000).toISOString();

      await orchestrator.submitNewCase({
        type: 'lost',
        title: 'Cobalt Blue Apple AirTag Keychain',
        description: 'Lost blue leather Apple AirTag keychain with brass Yale keys in Riverside.',
        category: 'Keys & Trackers',
        zone: 'riverside',
        timestamp: tLost,
        secretDetail: 'Pine tree engraving on steel back',
      });
      const found = await orchestrator.submitNewCase({
        type: 'found',
        title: 'Blue Leather AirTag Keychain & Brass Keys',
        description: 'Found cobalt blue leather Apple AirTag keychain with brass Yale keys at Riverside.',
        category: 'Keys & Trackers',
        zone: 'riverside',
        timestamp: tFound,
        secretDetail: 'Pine tree engraving on steel back',
      });

      const caseId = found.caseView!.id;
      const attempt1 = orchestrator.evaluateOwnershipQuiz(caseId, [3, 3]);
      assert(!attempt1.success && !attempt1.lockedOut && attempt1.attemptsRemaining === 1, 'Attempt 1 should leave 1 try remaining');

      const attempt2 = orchestrator.evaluateOwnershipQuiz(caseId, [3, 3]);
      assert(!attempt2.success && attempt2.lockedOut && attempt2.status === 'escalated_security', 'Attempt 2 must lock & escalate to security');

      // 3rd attempt even with correct answers must remain blocked
      const vault = repo.getInternalCase(caseId)!;
      const correctAnswers = vault.quizVault.map((q) => q.correctOptionIndex);
      const attempt3 = orchestrator.evaluateOwnershipQuiz(caseId, correctAnswers);
      assert(!attempt3.success && attempt3.lockedOut, 'Locked case erroneously permitted 3rd attempt');

      return 'Attempt 1 warned, attempt 2 escalated to escalated_security, and attempt 3 remained hard-blocked.';
    })
  );

  // 7. Full Atomic 5-Stage Recovery & 4-Digit PIN Handoff
  results.push(
    await runCase('T-07', 'Atomic 5-Stage Lifecycle & RecoveryCoordinatorAgent PIN Handoff', 'Workflow', async () => {
      const repo = new FindoraRepository({ persist: false, seed: { cases: [], traces: [], notifications: [] } });
      const orchestrator = new FindoraOrchestrator(repo, false);

      const tLost = new Date(Date.now() - 40 * 60 * 1000).toISOString();
      const tFound = new Date(Date.now() - 5 * 60 * 1000).toISOString();

      await orchestrator.submitNewCase({
        type: 'lost',
        title: 'Charcoal Yeti Rambler Bottle',
        description: 'Lost charcoal stainless Yeti Rambler insulated bottle at Transit Hub.',
        category: 'Personal Gear',
        zone: 'transit_hub',
        timestamp: tLost,
        secretDetail: 'White name tape inside chug lid reading C. Park',
      });
      const found = await orchestrator.submitNewCase({
        type: 'found',
        title: 'Yeti Rambler Charcoal Bottle',
        description: 'Found charcoal stainless Yeti Rambler insulated water bottle on Transit Hub bench.',
        category: 'Personal Gear',
        zone: 'transit_hub',
        timestamp: tFound,
        secretDetail: 'White name tape inside chug lid reading C. Park',
      });

      const caseId = found.caseView!.id;
      const vault = repo.getInternalCase(caseId)!;
      const answers = vault.quizVault.map((q) => q.correctOptionIndex);

      const verified = orchestrator.evaluateOwnershipQuiz(caseId, answers);
      assert(verified.success && verified.status === 'verified', 'Ownership verification failed on correct answers');
      assert(verified.verifiedHandoffPin && /^\d{4}$/.test(verified.verifiedHandoffPin), 'Valid 4-digit PIN not generated');

      // Wrong PIN must be rejected
      const badPin = orchestrator.confirmRecoveryPin(caseId, '0000');
      assert(!badPin.success && badPin.status === 'verified', 'Wrong PIN was not rejected');

      // Correct PIN transitions atomically to recovered
      const recovered = orchestrator.confirmRecoveryPin(caseId, verified.verifiedHandoffPin);
      assert(recovered.success && recovered.status === 'recovered', 'Valid PIN failed to transition case to recovered');

      const allAgents = new Set(repo.getTraces().map((t) => t.agentName));
      assert(allAgents.size === 4, `Expected all 4 agents traced, found ${allAgents.size}`);
      return `Completed reported -> ai_matched -> quiz_sent -> verified -> recovered with PIN ${verified.verifiedHandoffPin} across all 4 agents.`;
    })
  );

  return results;
}
