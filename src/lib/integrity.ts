/**
 * FINDORA AI Security & AI Integrity Guardrails.
 * - Schema validation & HTML/XSS sanitization
 * - Zero Secret Leakage Boundary (InternalCaseRecord -> PublicCaseView)
 * - Privacy Shield Auto-Redaction for PII/screens
 * - Causal & Spatiotemporal Physics Scoring
 * - Anti-Brute-Force Constants
 */

import {
  CAMPUS_ZONES,
  type CampusZoneId,
  type InternalCaseRecord,
  type ItemCategory,
  type MultimodalBreakdown,
  type NewCaseSubmission,
  type PublicCaseView,
  ITEM_CATEGORIES,
} from './schemas';

export const MAX_QUIZ_ATTEMPTS = 2;
export const MATCH_THRESHOLD = 78;
export const NEAR_MISS_THRESHOLD = 55;
export const CAUSAL_REPORTING_BUFFER_MS = 15 * 60 * 1000; // 15-minute soft reporting clock drift buffer

const SENSITIVE_KEYWORDS = [
  'wallet',
  'id',
  'passport',
  'license',
  'licence',
  'credit card',
  'debit',
  'badge',
  'student card',
  'campus id',
  'ssn',
  'lockscreen',
  'screen',
  'passcode',
  'driver',
];

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'near',
  'from',
  'that',
  'this',
  'left',
  'found',
  'lost',
  'item',
  'table',
  'desk',
  'bench',
  'around',
  'about',
  'very',
  'some',
  'into',
  'have',
  'been',
  'was',
  'were',
  'has',
]);

/**
 * Strips HTML tags, script payloads, and dangerous control characters.
 */
export function sanitizeText(raw: string, maxLength = 500): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Allows only local generated asset paths or safe base64 image data URIs.
 * Blocks javascript:, data:text/html, svg script payloads, and arbitrary remote origins.
 */
export function sanitizeImageUrl(raw?: string): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (trimmed.startsWith('/src/assets/images/') && !trimmed.includes('..')) {
    return trimmed;
  }
  const safeDataImageRegex = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;
  if (safeDataImageRegex.test(trimmed) && trimmed.length <= 4_500_000) {
    return trimmed;
  }
  return undefined;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  sanitized?: NewCaseSubmission;
}

/**
 * Validates and sanitizes an incoming Lost or Found item submission.
 */
export function validateSubmission(input: Partial<NewCaseSubmission>): ValidationResult {
  const errors: string[] = [];

  const type = input.type === 'lost' || input.type === 'found' ? input.type : null;
  if (!type) errors.push('Report type must be "lost" or "found".');

  const title = sanitizeText(input.title ?? '', 120);
  if (title.length < 3) errors.push('Item title must be at least 3 characters.');

  const description = sanitizeText(input.description ?? '', 600);
  if (description.length < 10) errors.push('Description must be at least 10 characters.');

  const category = ITEM_CATEGORIES.includes(input.category as ItemCategory)
    ? (input.category as ItemCategory)
    : null;
  if (!category) errors.push('Please select a valid item category.');

  const zone = input.zone && input.zone in CAMPUS_ZONES ? (input.zone as CampusZoneId) : null;
  if (!zone) errors.push('Please select a valid campus sector.');

  const secretDetail = sanitizeText(input.secretDetail ?? '', 240);
  if (secretDetail.length < 4) {
    errors.push('Provide at least one distinguishing owner-only detail (min 4 characters).');
  }

  let timestampIso = new Date().toISOString();
  if (input.timestamp) {
    const parsed = Date.parse(input.timestamp);
    if (!Number.isNaN(parsed)) {
      timestampIso = new Date(parsed).toISOString();
    } else {
      errors.push('Invalid timestamp format.');
    }
  }

  const imageUrl = input.imageUrl ? sanitizeImageUrl(input.imageUrl) : undefined;
  if (input.imageUrl && !imageUrl) {
    errors.push('Uploaded image format is unsupported or unsafe.');
  }

  if (errors.length > 0 || !type || !category || !zone) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    sanitized: {
      type,
      title,
      description,
      category,
      zone,
      timestamp: timestampIso,
      reporterAlias: sanitizeText(input.reporterAlias ?? 'Campus Member', 60) || 'Campus Member',
      imageUrl,
      secretDetail,
      brand: input.brand ? sanitizeText(input.brand, 60) : undefined,
      primaryColor: input.primaryColor ? sanitizeText(input.primaryColor, 40) : undefined,
    },
  };
}

/**
 * Privacy Shield Auto-Redaction Detector.
 * Flags IDs, wallets, financial cards, and exposed screens automatically.
 */
export function detectSensitivePrivacy(
  category: ItemCategory,
  title: string,
  description: string,
  tags: string[] = []
): boolean {
  if (category === 'IDs & Wallets') return true;
  const corpus = `${title} ${description} ${tags.join(' ')}`.toLowerCase();
  return SENSITIVE_KEYWORDS.some((kw) => corpus.includes(kw));
}

/**
 * Tokenizes descriptive text into normalized semantic terms for multimodal comparison.
 */
export function tokenizeSemantic(text: string): string[] {
  return sanitizeText(text, 800)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

/**
 * Spatial Graph Proximity (25% weight):
 * Exact zone = 96%, adjacent building/transit zone = 78%, distant = 35%.
 */
export function computeSpatialScore(
  zoneA: CampusZoneId,
  zoneB: CampusZoneId
): { score: number; relationship: 'exact' | 'adjacent' | 'distant' } {
  if (zoneA === zoneB) {
    return { score: 96, relationship: 'exact' };
  }
  const nodeA = CAMPUS_ZONES[zoneA];
  if (nodeA && nodeA.adjacent.includes(zoneB)) {
    return { score: 78, relationship: 'adjacent' };
  }
  return { score: 35, relationship: 'distant' };
}

/**
 * Causal Temporal Alignment (20% weight):
 * Enforces physical causality: found_timestamp >= lost_timestamp (with 15m soft reporting buffer).
 * If found occurs significantly before lost, applies a heavy causal physics penalty.
 */
export function computeCausalTemporalScore(
  lostTimestampIso: string,
  foundTimestampIso: string
): { score: number; causalPenaltyApplied: boolean } {
  const lostMs = Date.parse(lostTimestampIso);
  const foundMs = Date.parse(foundTimestampIso);
  if (Number.isNaN(lostMs) || Number.isNaN(foundMs)) {
    return { score: 50, causalPenaltyApplied: false };
  }

  const deltaMs = foundMs - lostMs;

  // Hard causal violation beyond soft reporting buffer
  if (deltaMs < -CAUSAL_REPORTING_BUFFER_MS) {
    const hoursImpossible = Math.abs(deltaMs) / (1000 * 60 * 60);
    const penalized = Math.max(8, Math.round(28 - Math.min(20, hoursImpossible * 4)));
    return { score: penalized, causalPenaltyApplied: true };
  }

  // Soft buffer (-15m to 0m) treated as near-simultaneous
  const effectiveHours = Math.max(0, deltaMs) / (1000 * 60 * 60);
  if (effectiveHours <= 1) return { score: 98, causalPenaltyApplied: false };
  if (effectiveHours <= 4) return { score: 91, causalPenaltyApplied: false };
  if (effectiveHours <= 12) return { score: 82, causalPenaltyApplied: false };
  if (effectiveHours <= 24) return { score: 72, causalPenaltyApplied: false };
  if (effectiveHours <= 72) return { score: 56, causalPenaltyApplied: false };
  return { score: 34, causalPenaltyApplied: false };
}

/**
 * Visual & Semantic Overlap (45% weight):
 * Computes Jaccard + Dice hybrid similarity across visualTags, title, description, brand, and color.
 * Supports asymmetric text-to-image tag matching when one report lacks a photo.
 */
export function computeVisualSemanticScore(
  recordA: Pick<InternalCaseRecord, 'title' | 'description' | 'visualTags' | 'brand' | 'primaryColor' | 'imageUrl'>,
  recordB: Pick<InternalCaseRecord, 'title' | 'description' | 'visualTags' | 'brand' | 'primaryColor' | 'imageUrl'>
): { score: number; asymmetricTextToImage: boolean } {
  const asymmetricTextToImage = Boolean(recordA.imageUrl) !== Boolean(recordB.imageUrl);

  const tokensA = new Set([
    ...recordA.visualTags.flatMap((t) => tokenizeSemantic(t)),
    ...tokenizeSemantic(recordA.title),
    ...tokenizeSemantic(recordA.description),
    ...(recordA.brand ? tokenizeSemantic(recordA.brand) : []),
    ...(recordA.primaryColor ? tokenizeSemantic(recordA.primaryColor) : []),
  ]);

  const tokensB = new Set([
    ...recordB.visualTags.flatMap((t) => tokenizeSemantic(t)),
    ...tokenizeSemantic(recordB.title),
    ...tokenizeSemantic(recordB.description),
    ...(recordB.brand ? tokenizeSemantic(recordB.brand) : []),
    ...(recordB.primaryColor ? tokenizeSemantic(recordB.primaryColor) : []),
  ]);

  if (tokensA.size === 0 || tokensB.size === 0) {
    return { score: 15, asymmetricTextToImage };
  }

  let intersection = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) {
      intersection += 1;
    } else {
      // Partial prefix overlap for model variants (e.g. xm5 / wh-1000xm5, airtag / airtags)
      for (const candidate of tokensB) {
        if (
          token.length >= 4 &&
          candidate.length >= 4 &&
          (token.includes(candidate) || candidate.includes(token))
        ) {
          intersection += 0.75;
          break;
        }
      }
    }
  }

  const minSize = Math.min(tokensA.size, tokensB.size);
  const dice = (2 * intersection) / (tokensA.size + tokensB.size);
  const containment = intersection / Math.max(1, minSize);

  // Asymmetric text-to-image gets slight containment boost so brief lost reports still match rich photo tags
  const blended = asymmetricTextToImage
    ? dice * 0.45 + containment * 0.55
    : dice * 0.55 + containment * 0.45;

  const score = Math.max(10, Math.min(99, Math.round(blended * 108)));
  return { score, asymmetricTextToImage };
}

/**
 * Category & Hardware Attribute Match (10% weight).
 */
export function computeCategoryHardwareScore(
  recordA: Pick<InternalCaseRecord, 'category' | 'brand' | 'primaryColor'>,
  recordB: Pick<InternalCaseRecord, 'category' | 'brand' | 'primaryColor'>
): number {
  let score = recordA.category === recordB.category ? 65 : 15;
  if (
    recordA.brand &&
    recordB.brand &&
    recordA.brand.toLowerCase() === recordB.brand.toLowerCase()
  ) {
    score += 20;
  }
  if (
    recordA.primaryColor &&
    recordB.primaryColor &&
    recordA.primaryColor.toLowerCase() === recordB.primaryColor.toLowerCase()
  ) {
    score += 15;
  }
  return Math.min(100, score);
}

/**
 * Computes full explainable 0-100% Multimodal Confidence Score across all 4 weighted dimensions.
 */
export function computeMultimodalConfidence(
  recordA: InternalCaseRecord,
  recordB: InternalCaseRecord
): MultimodalBreakdown {
  const lostRecord = recordA.type === 'lost' ? recordA : recordB;
  const foundRecord = recordA.type === 'found' ? recordA : recordB;

  const visual = computeVisualSemanticScore(recordA, recordB);
  const spatial = computeSpatialScore(recordA.zone, recordB.zone);
  const temporal = computeCausalTemporalScore(lostRecord.timestamp, foundRecord.timestamp);
  const categoryHardware = computeCategoryHardwareScore(recordA, recordB);

  let overall = Math.round(
    visual.score * 0.45 +
      spatial.score * 0.25 +
      temporal.score * 0.2 +
      categoryHardware * 0.1
  );

  // Enforce causal physics ceiling: impossible timeline cannot clear auto-match threshold
  if (temporal.causalPenaltyApplied) {
    overall = Math.min(overall, 52);
  }

  return {
    visualSemantic: visual.score,
    spatialProximity: spatial.score,
    causalTemporal: temporal.score,
    categoryHardware,
    overall: Math.max(0, Math.min(100, overall)),
    causalPenaltyApplied: temporal.causalPenaltyApplied,
    asymmetricTextToImage: visual.asymmetricTextToImage,
    spatialRelationship: spatial.relationship,
  };
}

/**
 * Generates a deterministic-format 4-digit recovery PIN (1000-9999).
 */
export function generateHandoffPin(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return String(1000 + (buf[0] % 9000));
  }
  return String(1000 + Math.floor(Math.random() * 9000));
}

/**
 * ZERO SECRET LEAKAGE BOUNDARY:
 * Projects an InternalCaseRecord into a sanitized PublicCaseView.
 * Explicitly omits `secretAttributes`, `correctOptionIndex`, and unverified `handoffPin`.
 */
export function toPublicCaseView(record: InternalCaseRecord): PublicCaseView {
  const pinUnlocked = record.status === 'verified' || record.status === 'recovered';

  return {
    id: record.id,
    type: record.type,
    title: record.title,
    description: record.description,
    category: record.category,
    zone: record.zone,
    timestamp: record.timestamp,
    reporterAlias: record.reporterAlias,
    imageUrl: record.imageUrl,
    brand: record.brand,
    primaryColor: record.primaryColor,
    visualTags: [...record.visualTags],
    privacyRedacted: record.privacyRedacted,
    status: record.status,
    matchedCaseId: record.matchedCaseId,
    matchedCounterpartTitle: record.matchedCounterpartTitle,
    matchedCounterpartZone: record.matchedCounterpartZone,
    matchConfidence: record.matchConfidence,
    matchBreakdown: record.matchBreakdown ? { ...record.matchBreakdown } : undefined,
    nearMissClarification: record.nearMissClarification
      ? {
          ...record.nearMissClarification,
          suggestedKeywords: [...record.nearMissClarification.suggestedKeywords],
        }
      : undefined,
    quizQuestions: record.quizVault.map((q) => ({
      id: q.id,
      prompt: q.prompt,
      options: [...q.options],
      // correctOptionIndex is INTENTIONALLY STRIPPED here
    })),
    quizAttempts: record.quizAttempts,
    maxQuizAttempts: record.maxQuizAttempts,
    verifiedHandoffPin: pinUnlocked ? record.handoffPin : undefined,
    handoffLocation: record.handoffLocation,
    recoveredAt: record.recoveredAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    analysisSource: record.analysisSource,
  };
}
