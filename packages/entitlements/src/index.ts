/**
 * entitlements — tier/feature entitlement engine.
 *
 * Single source of truth for which CommercialTier grants which platform
 * feature. Mirrored one-to-one by the `tier_features` table (migration
 * 0002_entitlements.sql) — the parity test in tests/entitlements.test.ts
 * fails if the two ever drift.
 *
 * Design rules (spec §24 / ADR-003):
 * - Safety features are NEVER gated: every tier gets them, and no role
 *   combination can take them away.
 * - Unknown features fail closed (denied), never granted.
 * - Every decision is traceable: source + human-readable reason.
 * - `platform_admin` overrides tier gates (but not safety — safety is
 *   ungated anyway).
 * - Gating a feature here does NOT authorize shipping it: entitlement
 *   defines eligibility, feature status remains governed by the roadmap.
 */

import type { CommercialTier, PlatformRole } from "@robotics/shared-types";

// ---------------------------------------------------------------------------
// Feature catalog
// ---------------------------------------------------------------------------

export interface FeatureDef {
  id: string;
  name: string;
  description: string;
  category:
    | "safety"
    | "core"
    | "simulation"
    | "instruments"
    | "ai"
    | "hardware"
    | "marketplace"
    | "knowledge"
    | "enterprise"
    | "api"
    | "compute"
    | "education";
}

export const FEATURES = [
  // Safety — ungated for every tier (non-negotiable).
  { id: "safety.estop", name: "Emergency stop", description: "E-stop interlock always available.", category: "safety" },
  { id: "safety.validation", name: "Safety validation", description: "Pre-actuation validation gates.", category: "safety" },
  { id: "safety.audit_log", name: "Audit log", description: "Append-only operational audit trail.", category: "safety" },
  // Core — shipped, free for every tier.
  { id: "parts_catalog.view", name: "Parts catalog", description: "Browse provenance-tagged components.", category: "core" },
  { id: "parts_catalog.contribute", name: "Component studio", description: "Contribute components for review.", category: "core" },
  { id: "compatibility.check", name: "Compatibility checks", description: "Traceable rule-based verdicts.", category: "core" },
  { id: "robot_builder.assemble", name: "Robot builder", description: "Assemblies, joints, wiring, validation.", category: "core" },
  { id: "robot_builder.bom_export", name: "BOM export", description: "Auto-generated bill of materials.", category: "core" },
  { id: "command_library.l0_l4", name: "Commands L0–L4", description: "Workflow templates up to L4.", category: "core" },
  { id: "telemetry.record", name: "Telemetry recording", description: "Time-series channels and stats.", category: "core" },
  // Education (free-facing).
  { id: "edu.classroom.manage", name: "Classroom management", description: "Cohorts, assignments, sessions.", category: "education" },
  { id: "edu.assessment.grade", name: "Grading & assessment", description: "Rubrics and graded projects.", category: "education" },
  { id: "command_library.l5_l8", name: "Commands L5–L8", description: "Advanced workflow templates L5–L8.", category: "core" },
  // Simulation.
  { id: "simulation.browser", name: "Browser simulation", description: "Worker-based simulation in browser.", category: "simulation" },
  { id: "simulation.native_workers", name: "Native sim workers", description: "Native engine worker processes.", category: "simulation" },
  { id: "simulation.cloud", name: "Cloud simulation", description: "Cloud-run jobs (also requires explicit owner approval).", category: "simulation" },
  // Instruments.
  { id: "instruments.virtual", name: "Virtual instruments", description: "Software-backed instruments.", category: "instruments" },
  { id: "instruments.physical", name: "Physical instruments", description: "Hardware-connected instruments.", category: "instruments" },
  { id: "instruments.replay", name: "Replay mode", description: "Re-run captured sessions.", category: "instruments" },
  // AI.
  { id: "ai.copilot", name: "AI engineering copilot", description: "Explainable copilot modes.", category: "ai" },
  { id: "ai.autonomous", name: "Autonomous mode", description: "Permission-gated autonomous actions.", category: "ai" },
  // Hardware / twin.
  { id: "hardware.gateway", name: "Hardware gateway", description: "Device pairing and deployment channel.", category: "hardware" },
  { id: "digital_twin.manage", name: "Digital twin", description: "Twin instances and sync.", category: "hardware" },
  // Marketplace / knowledge / benchmark.
  { id: "marketplace.browse", name: "Marketplace", description: "Browse listings.", category: "marketplace" },
  { id: "marketplace.publish", name: "Publish listings", description: "Publish items to marketplace.", category: "marketplace" },
  { id: "knowledge_graph.view", name: "Knowledge graph", description: "Explore linked engineering knowledge.", category: "knowledge" },
  { id: "benchmark.center", name: "Benchmark center", description: "Run and compare benchmarks.", category: "knowledge" },
  // API / enterprise / compute.
  { id: "api.access", name: "API access", description: "Programmatic platform API.", category: "api" },
  { id: "enterprise.sso", name: "SSO", description: "Single sign-on integration.", category: "enterprise" },
  { id: "enterprise.multi_org", name: "Multi-org administration", description: "Manage multiple organizations.", category: "enterprise" },
  { id: "enterprise.audit_export", name: "Audit export", description: "Export audit trails.", category: "enterprise" },
  { id: "compute.credits", name: "Compute credits", description: "Redeem compute credits (billing requires owner approval).", category: "compute" },
] as const satisfies readonly FeatureDef[];

export type FeatureId = (typeof FEATURES)[number]["id"];

export const FEATURE_IDS: readonly FeatureId[] = FEATURES.map((f) => f.id);

// ---------------------------------------------------------------------------
// Tiers & matrix
// ---------------------------------------------------------------------------

export const ALL_TIERS: readonly CommercialTier[] = [
  "free_education",
  "individual_pro",
  "professional",
  "institution",
  "research_lab",
  "enterprise",
  "developer_api",
  "compute_credits",
];

/** Safety features: granted on every tier, unconditionally. */
export const SAFETY_FEATURES: readonly FeatureId[] = [
  "safety.estop",
  "safety.validation",
  "safety.audit_log",
];

/** Roles allowed to use AI autonomous mode (in addition to a qualifying tier). */
export const AUTONOMOUS_MODE_ROLES: readonly PlatformRole[] = [
  "engineer",
  "researcher",
  "developer",
  "industry_user",
  "enterprise_admin",
  "platform_admin",
];

const ALL: CommercialTier[] = [...ALL_TIERS];
const ALL_BUT_FREE: CommercialTier[] = ALL_TIERS.filter((t) => t !== "free_education");
const PAID_ORG: CommercialTier[] = [
  "professional",
  "institution",
  "research_lab",
  "enterprise",
];
const HEAVY: CommercialTier[] = ["research_lab", "enterprise", "compute_credits"];

const FREE_CORE: FeatureId[] = [
  "safety.estop", "safety.validation", "safety.audit_log",
  "parts_catalog.view", "parts_catalog.contribute", "compatibility.check",
  "robot_builder.assemble", "robot_builder.bom_export",
  "command_library.l0_l4", "telemetry.record",
  "edu.classroom.manage", "edu.assessment.grade",
  "simulation.browser", "instruments.virtual",
  "knowledge_graph.view", "benchmark.center", "marketplace.browse",
];

const PRO_CORE: FeatureId[] = [
  ...FREE_CORE,
  "command_library.l5_l8",
  "simulation.native_workers",
  "instruments.replay",
  "ai.copilot",
  "marketplace.publish",
  "hardware.gateway",
];

/**
 * tier → granted features. Mirrored one-to-one by
 * supabase/migrations/0002_entitlements.sql (parity enforced by
 * tests/entitlements.test.ts).
 */
export const TIER_MATRIX: Record<CommercialTier, readonly FeatureId[]> = {
  free_education: FREE_CORE,
  individual_pro: PRO_CORE,
  professional: [...PRO_CORE, "instruments.physical", "digital_twin.manage"],
  institution: [
    ...PRO_CORE,
    "instruments.physical",
    "digital_twin.manage",
    "enterprise.multi_org",
    "enterprise.audit_export",
  ],
  research_lab: [
    ...PRO_CORE,
    "instruments.physical",
    "digital_twin.manage",
    "ai.autonomous",
    "enterprise.audit_export",
    "simulation.cloud",
  ],
  enterprise: FEATURE_IDS.filter((id) => id !== "compute.credits"),
  developer_api: [
    "safety.estop", "safety.validation", "safety.audit_log",
    "parts_catalog.view", "compatibility.check",
    "command_library.l0_l4", "command_library.l5_l8",
    "api.access", "simulation.native_workers",
    "benchmark.center", "knowledge_graph.view",
  ],
  compute_credits: [
    ...PRO_CORE,
    "simulation.cloud",
    "instruments.physical",
    "digital_twin.manage",
    "compute.credits",
  ],
};

// ---------------------------------------------------------------------------
// Evaluation
// ---------------------------------------------------------------------------

export type EntitlementSource =
  | "safety_ungated"
  | "tier_grant"
  | "role_override"
  | "role_gate"
  | "tier_denied"
  | "unknown_feature";

export interface EntitlementDecision {
  featureId: string;
  tier: CommercialTier;
  role: PlatformRole | null;
  granted: boolean;
  source: EntitlementSource;
  /** Human-readable, traceable explanation of the decision. */
  reason: string;
}

function isFeatureId(id: string): id is FeatureId {
  return (FEATURE_IDS as readonly string[]).includes(id);
}

function tiersGranting(featureId: FeatureId): CommercialTier[] {
  return ALL.filter((t) => (TIER_MATRIX[t] as readonly string[]).includes(featureId));
}

/**
 * Evaluate whether a (tier, role) context may use a feature.
 * Deterministic, traceable, fail-closed for unknown features.
 */
export function evaluateEntitlement(input: {
  tier: CommercialTier;
  role?: PlatformRole | null;
  featureId: string;
}): EntitlementDecision {
  const { tier, featureId } = input;
  const role = input.role ?? null;

  if (!isFeatureId(featureId)) {
    return {
      featureId, tier, role, granted: false, source: "unknown_feature",
      reason: `Feature "${featureId}" is not in the platform feature catalog; access denied (fail closed).`,
    };
  }

  // Safety is ungated — checked before anything else.
  if ((SAFETY_FEATURES as readonly string[]).includes(featureId)) {
    return {
      featureId, tier, role, granted: true, source: "safety_ungated",
      reason: `Safety feature "${featureId}" is ungated: every tier receives it (ADR-003).`,
    };
  }

  // platform_admin overrides tier gates.
  if (role === "platform_admin") {
    return {
      featureId, tier, role, granted: true, source: "role_override",
      reason: `Role platform_admin overrides the "${tier}" tier gate for "${featureId}".`,
    };
  }

  const granting = tiersGranting(featureId);
  if (!granting.includes(tier)) {
    return {
      featureId, tier, role, granted: false, source: "tier_denied",
      reason:
        `Tier "${tier}" does not include "${featureId}" ` +
        `(granted tiers: ${granting.join(", ") || "none"}).`,
    };
  }

  // Tier grants the feature — now apply extra role gates.
  if (featureId === "ai.autonomous") {
    if (!role || !(AUTONOMOUS_MODE_ROLES as readonly string[]).includes(role)) {
      return {
        featureId, tier, role, granted: false, source: "role_gate",
        reason:
          `"ai.autonomous" is permission-gated: tier "${tier}" qualifies, but role ` +
          `${role ? `"${role}"` : "(none)"} is not in [${AUTONOMOUS_MODE_ROLES.join(", ")}].`,
      };
    }
    return {
      featureId, tier, role, granted: true, source: "tier_grant",
      reason: `Tier "${tier}" grants "${featureId}" and role "${role}" passes the autonomous-mode permission gate.`,
    };
  }

  return {
    featureId, tier, role, granted: true, source: "tier_grant",
    reason: `Tier "${tier}" includes "${featureId}".`,
  };
}

export class EntitlementError extends Error {
  readonly decision: EntitlementDecision;
  constructor(decision: EntitlementDecision) {
    super(decision.reason);
    this.name = "EntitlementError";
    this.decision = decision;
  }
}

/** Throws EntitlementError when the context may not use the feature. */
export function assertEntitlement(input: {
  tier: CommercialTier;
  role?: PlatformRole | null;
  featureId: string;
}): EntitlementDecision {
  const decision = evaluateEntitlement(input);
  if (!decision.granted) throw new EntitlementError(decision);
  return decision;
}

/** All features granted to a tier/role context (sorted, deduplicated). */
export function grantedFeatures(input: {
  tier: CommercialTier;
  role?: PlatformRole | null;
}): FeatureId[] {
  const set = new Set<FeatureId>();
  for (const featureId of FEATURE_IDS) {
    if (evaluateEntitlement({ ...input, featureId }).granted) set.add(featureId);
  }
  return [...set].sort();
}
