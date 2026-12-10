/**
 * Strongly typed domain schemas for FINDORA AI.
 * Enforces strict separation between InternalCaseRecord (vault) and PublicCaseView (UI).
 */

export type CaseType = 'lost' | 'found';

export type CaseStatus =
  | 'reported'
  | 'ai_matched'
  | 'quiz_sent'
  | 'verified'
  | 'recovered'
  | 'escalated_security';

export type ItemCategory =
  | 'Electronics'
  | 'Audio & Wearables'
  | 'IDs & Wallets'
  | 'Keys & Trackers'
  | 'Personal Gear'
  | 'Bags & Apparel';

export type CampusZoneId =
  | 'main_library'
  | 'student_union'
  | 'tech_park'
  | 'market_square'
  | 'riverside'
  | 'transit_hub';

export interface CampusZone {
  id: CampusZoneId;
  name: string;
  shortLabel: string;
  landmark: string;
  lockerName: string;
  x: number;
  y: number;
  adjacent: CampusZoneId[];
}

export interface MultimodalBreakdown {
  visualSemantic: number; // 0-100 (weight 45%)
  spatialProximity: number; // 0-100 (weight 25%)
  causalTemporal: number; // 0-100 (weight 20%)
  categoryHardware: number; // 0-100 (weight 10%)
  overall: number; // weighted 0-100
  causalPenaltyApplied: boolean;
  asymmetricTextToImage: boolean;
  spatialRelationship: 'exact' | 'adjacent' | 'distant';
}

export interface QuizQuestionVault {
  id: string;
  prompt: string;
  options: string[];
  correctOptionIndex: number;
}

export interface QuizQuestionPublic {
  id: string;
  prompt: string;
  options: string[];
}

export interface NearMissClarification {
  question: string;
  suggestedKeywords: string[];
  resolved: boolean;
  userAnswer?: string;
}

export interface InternalCaseRecord {
  id: string;
  type: CaseType;
  title: string;
  description: string;
  category: ItemCategory;
  zone: CampusZoneId;
  timestamp: string; // ISO string
  reporterAlias: string;
  imageUrl?: string;
  brand?: string;
  primaryColor?: string;
  visualTags: string[];
  /** VAULT ONLY: Never exposed to PublicCaseView */
  secretAttributes: string[];
  privacyRedacted: boolean;
  status: CaseStatus;
  matchedCaseId?: string;
  matchedCounterpartTitle?: string;
  matchedCounterpartZone?: CampusZoneId;
  matchConfidence?: number;
  matchBreakdown?: MultimodalBreakdown;
  nearMissClarification?: NearMissClarification;
  /** VAULT ONLY: Contains correctOptionIndex */
  quizVault: QuizQuestionVault[];
  quizAttempts: number;
  maxQuizAttempts: number;
  /** VAULT ONLY until status === 'verified' | 'recovered' */
  handoffPin?: string;
  handoffLocation?: string;
  recoveredAt?: string;
  createdAt: string;
  updatedAt: string;
  analysisSource: 'gemini-2.5-flash' | 'deterministic-engine';
}

/**
 * Sanitized UI View Model.
 * Guaranteed by integrity boundary to NEVER contain:
 * - secretAttributes
 * - correctOptionIndex
 * - unverified handoffPin
 */
export interface PublicCaseView {
  id: string;
  type: CaseType;
  title: string;
  description: string;
  category: ItemCategory;
  zone: CampusZoneId;
  timestamp: string;
  reporterAlias: string;
  imageUrl?: string;
  brand?: string;
  primaryColor?: string;
  visualTags: string[];
  privacyRedacted: boolean;
  status: CaseStatus;
  matchedCaseId?: string;
  matchedCounterpartTitle?: string;
  matchedCounterpartZone?: CampusZoneId;
  matchConfidence?: number;
  matchBreakdown?: MultimodalBreakdown;
  nearMissClarification?: NearMissClarification;
  quizQuestions: QuizQuestionPublic[];
  quizAttempts: number;
  maxQuizAttempts: number;
  /** Only populated once status is 'verified' or 'recovered' */
  verifiedHandoffPin?: string;
  handoffLocation?: string;
  recoveredAt?: string;
  createdAt: string;
  updatedAt: string;
  analysisSource: 'gemini-2.5-flash' | 'deterministic-engine';
}

export type AgentName =
  | 'IntakeVisionAgent'
  | 'SpatiotemporalMatchAgent'
  | 'OwnershipGuardianAgent'
  | 'RecoveryCoordinatorAgent';

export interface AgentTraceEntry {
  id: string;
  caseId: string;
  agentName: AgentName;
  latencyMs: number;
  decision: string;
  confidence: number;
  reasoning: string;
  timestamp: string;
  engine: 'gemini-2.5-flash' | 'deterministic-engine';
}

export interface NotificationItem {
  id: string;
  caseId: string;
  title: string;
  message: string;
  severity: 'info' | 'match' | 'verified' | 'security';
  timestamp: string;
  read: boolean;
}

export interface NewCaseSubmission {
  type: CaseType;
  title: string;
  description: string;
  category: ItemCategory;
  zone: CampusZoneId;
  timestamp?: string;
  reporterAlias?: string;
  imageUrl?: string;
  secretDetail: string;
  brand?: string;
  primaryColor?: string;
}

export interface QuizEvaluationResult {
  success: boolean;
  lockedOut: boolean;
  attemptsUsed: number;
  attemptsRemaining: number;
  status: CaseStatus;
  verifiedHandoffPin?: string;
  handoffLocation?: string;
  message: string;
}

export interface PinConfirmationResult {
  success: boolean;
  status: CaseStatus;
  message: string;
}

export interface IntegrityTestResult {
  id: string;
  name: string;
  category: 'Agents' | 'Security' | 'Physics' | 'Workflow';
  passed: boolean;
  latencyMs: number;
  detail: string;
}

export const RECOVERY_STAGES: ReadonlyArray<{
  key: Exclude<CaseStatus, 'escalated_security'>;
  label: string;
  shortLabel: string;
}> = [
  { key: 'reported', label: 'Reported', shortLabel: 'Reported' },
  { key: 'ai_matched', label: 'AI Matched', shortLabel: 'Matched' },
  { key: 'quiz_sent', label: 'Quiz Sent', shortLabel: 'Quiz' },
  { key: 'verified', label: 'Verified', shortLabel: 'Verified' },
  { key: 'recovered', label: 'Recovered', shortLabel: 'Recovered' },
];

export const ITEM_CATEGORIES: ReadonlyArray<ItemCategory> = [
  'Audio & Wearables',
  'IDs & Wallets',
  'Electronics',
  'Keys & Trackers',
  'Personal Gear',
  'Bags & Apparel',
];

export const CAMPUS_ZONES: Record<CampusZoneId, CampusZone> = {
  main_library: {
    id: 'main_library',
    name: 'Main Library',
    shortLabel: 'Library',
    landmark: 'Main Library Security Desk',
    lockerName: 'Main Library Security Desk (Floor 1)',
    x: 112,
    y: 92,
    adjacent: ['student_union', 'tech_park', 'riverside'],
  },
  student_union: {
    id: 'student_union',
    name: 'Student Union',
    shortLabel: 'Union',
    landmark: 'Student Union Atrium',
    lockerName: 'Student Union Smart Locker #04',
    x: 248,
    y: 120,
    adjacent: ['main_library', 'tech_park', 'market_square', 'transit_hub'],
  },
  tech_park: {
    id: 'tech_park',
    name: 'Tech Park',
    shortLabel: 'Tech Park',
    landmark: 'Innovation Commons Lobby',
    lockerName: 'Tech Park Smart Locker #09',
    x: 374,
    y: 84,
    adjacent: ['main_library', 'student_union', 'market_square'],
  },
  riverside: {
    id: 'riverside',
    name: 'Riverside',
    shortLabel: 'Riverside',
    landmark: 'Riverside Pavilion Kiosk',
    lockerName: 'Riverside Trail Patrol Booth',
    x: 92,
    y: 236,
    adjacent: ['main_library', 'market_square', 'transit_hub'],
  },
  market_square: {
    id: 'market_square',
    name: 'Market Square',
    shortLabel: 'Market Sq',
    landmark: 'Market Square Clocktower',
    lockerName: 'Market Square Info Desk #02',
    x: 242,
    y: 256,
    adjacent: ['student_union', 'tech_park', 'riverside', 'transit_hub'],
  },
  transit_hub: {
    id: 'transit_hub',
    name: 'Transit Hub',
    shortLabel: 'Transit',
    landmark: 'Central Rail Concourse',
    lockerName: 'Transit Hub Smart Locker #02',
    x: 382,
    y: 232,
    adjacent: ['student_union', 'riverside', 'market_square'],
  },
};

export const CAMPUS_ZONE_LIST: CampusZone[] = Object.values(CAMPUS_ZONES);
