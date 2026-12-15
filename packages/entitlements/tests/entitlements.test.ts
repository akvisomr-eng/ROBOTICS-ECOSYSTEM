import { describe, it, expect } from "vitest";
import {
  FEATURES,
  FEATURE_IDS,
  ALL_TIERS,
  SAFETY_FEATURES,
  TIER_MATRIX,
  AUTONOMOUS_MODE_ROLES,
  evaluateEntitlement,
  assertEntitlement,
  grantedFeatures,
  EntitlementError,
} from "@robotics/entitlements";
import type { CommercialTier, PlatformRole } from "@robotics/shared-types";

describe("feature catalog", () => {
  it("has unique ids and no duplicates", () => {
    expect(new Set(FEATURE_IDS).size).toBe(FEATURE_IDS.length);
  });

  it("categorises safety features correctly", () => {
    for (const f of FEATURES.filter((f) => f.category === "safety")) {
      expect(SAFETY_FEATURES).toContain(f.id);
    }
    for (const id of SAFETY_FEATURES) {
      expect(FEATURE_IDS).toContain(id);
    }
  });
});

describe("TIER_MATRIX", () => {
  it("covers every tier", () => {
    for (const tier of ALL_TIERS) {
      expect(TIER_MATRIX[tier].length).toBeGreaterThan(0);
    }
  });

  it("only references known features", () => {
    for (const tier of ALL_TIERS) {
      for (const id of TIER_MATRIX[tier]) {
        expect(FEATURE_IDS).toContain(id);
      }
    }
  });

  it("grants every safety feature on every tier", () => {
    for (const tier of ALL_TIERS) {
      for (const safety of SAFETY_FEATURES) {
        expect(TIER_MATRIX[tier]).toContain(safety);
      }
    }
  });

  it("free_education lacks gated premium features", () => {
    const free = TIER_MATRIX.free_education as readonly string[];
    for (const gated of ["ai.autonomous", "simulation.cloud", "instruments.physical", "api.access", "compute.credits", "enterprise.sso"]) {
      expect(free).not.toContain(gated);
    }
  });

  it("enterprise grants everything except compute.credits", () => {
    const ent = TIER_MATRIX.enterprise as readonly string[];
    for (const id of FEATURE_IDS) {
      if (id === "compute.credits") expect(ent).not.toContain(id);
      else expect(ent).toContain(id);
    }
  });

  it("developer_api includes api.access", () => {
    expect(TIER_MATRIX.developer_api).toContain("api.access");
  });

  it("compute_credits includes compute.credits", () => {
    expect(TIER_MATRIX.compute_credits).toContain("compute.credits");
  });
});

describe("evaluateEntitlement", () => {
  it("grants safety features on every tier regardless of role", () => {
    for (const tier of ALL_TIERS) {
      for (const safety of SAFETY_FEATURES) {
        const d = evaluateEntitlement({ tier, role: null, featureId: safety });
        expect(d.granted).toBe(true);
        expect(d.source).toBe("safety_ungated");
      }
    }
  });

  it("denies unknown features (fail closed)", () => {
    const d = evaluateEntitlement({
      tier: "enterprise",
      role: "platform_admin",
      featureId: "does.not.exist",
    });
    expect(d.granted).toBe(false);
    expect(d.source).toBe("unknown_feature");
  });

  it("denies premium features on free_education with traceable reason", () => {
    const d = evaluateEntitlement({
      tier: "free_education",
      role: "student",
      featureId: "ai.autonomous",
    });
    expect(d.granted).toBe(false);
    expect(d.source).toBe("tier_denied");
    expect(d.reason).toContain("free_education");
    expect(d.reason).toContain("granted tiers");
  });

  it("platform_admin overrides tier gates", () => {
    const d = evaluateEntitlement({
      tier: "free_education",
      role: "platform_admin",
      featureId: "simulation.cloud",
    });
    expect(d.granted).toBe(true);
    expect(d.source).toBe("role_override");
  });

  it("ai.autonomous requires both a qualifying tier and role", () => {
    // qualifying tier, unqualified role
    const denied = evaluateEntitlement({
      tier: "research_lab",
      role: "student",
      featureId: "ai.autonomous",
    });
    expect(denied.granted).toBe(false);
    expect(denied.source).toBe("role_gate");
    expect(denied.reason).toContain("permission-gated");

    // qualifying tier + qualifying role
    const granted = evaluateEntitlement({
      tier: "research_lab",
      role: "researcher",
      featureId: "ai.autonomous",
    });
    expect(granted.granted).toBe(true);

    // qualifying role, non-qualifying tier
    const wrongTier = evaluateEntitlement({
      tier: "individual_pro",
      role: "engineer",
      featureId: "ai.autonomous",
    });
    expect(wrongTier.granted).toBe(false);
    expect(wrongTier.source).toBe("tier_denied");
  });

  it("every decision carries a non-empty reason", () => {
    const probes: Array<{ tier: CommercialTier; role?: PlatformRole | null; featureId: string }> = [
      { tier: "free_education", featureId: "parts_catalog.view" },
      { tier: "free_education", featureId: "api.access" },
      { tier: "enterprise", role: "enterprise_admin", featureId: "enterprise.sso" },
      { tier: "research_lab", role: "student", featureId: "ai.autonomous" },
      { tier: "professional", featureId: "nope.nope" },
    ];
    for (const p of probes) {
      const d = evaluateEntitlement(p);
      expect(d.reason.length).toBeGreaterThan(10);
      expect(d.source).toBeTruthy();
    }
  });
});

describe("assertEntitlement", () => {
  it("returns the decision when granted", () => {
    const d = assertEntitlement({ tier: "free_education", featureId: "compatibility.check" });
    expect(d.granted).toBe(true);
  });

  it("throws EntitlementError carrying the decision when denied", () => {
    try {
      assertEntitlement({ tier: "free_education", role: "student", featureId: "hardware.gateway" });
      expect.unreachable("should have thrown");
    } catch (e) {
      expect(e).toBeInstanceOf(EntitlementError);
      const err = e as EntitlementError;
      expect(err.decision.granted).toBe(false);
      expect(err.decision.source).toBe("tier_denied");
      expect(err.message).toContain("free_education");
    }
  });
});

describe("grantedFeatures", () => {
  it("free_education gets core but not premium", () => {
    const list = grantedFeatures({ tier: "free_education", role: "student" });
    expect(list).toContain("compatibility.check");
    expect(list).toContain("safety.estop");
    expect(list).not.toContain("ai.autonomous");
    expect(list).not.toContain("simulation.cloud");
  });

  it("researcher on research_lab gets autonomous mode", () => {
    const list = grantedFeatures({ tier: "research_lab", role: "researcher" });
    expect(list).toContain("ai.autonomous");
  });

  it("student on research_lab does not get autonomous mode", () => {
    const list = grantedFeatures({ tier: "research_lab", role: "student" });
    expect(list).not.toContain("ai.autonomous");
  });

  it("is deterministic and sorted", () => {
    const a = grantedFeatures({ tier: "professional", role: "engineer" });
    const b = grantedFeatures({ tier: "professional", role: "engineer" });
    expect(a).toEqual(b);
    expect(a).toEqual([...a].sort());
  });

  it("platform_admin on free_education overrides every tier gate", () => {
    const list = grantedFeatures({ tier: "free_education", role: "platform_admin" });
    expect(list).toContain("compute.credits");
    expect(list).toContain("enterprise.sso");
    expect(list).toContain("ai.autonomous");
    expect(list.length).toBe(FEATURE_IDS.length);
  });
});

describe("SQL mirror parity", () => {
  it("migration 0002 seed rows match TIER_MATRIX exactly", async () => {
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync(
      new URL("../../../supabase/migrations/0002_entitlements.sql", import.meta.url),
      "utf8",
    );

    // Parse: ('tier','feature') pairs from the seed INSERT.
    const seeded = new Map<string, Set<string>>();
    const pairRe = /\('([a-z_]+)',\s*'([a-z0-9_.]+)'\)/g;
    let m: RegExpExecArray | null;
    while ((m = pairRe.exec(sql)) !== null) {
      const [, tier, feature] = m;
      if (!seeded.has(tier)) seeded.set(tier, new Set());
      seeded.get(tier)!.add(feature);
    }

    expect(seeded.size).toBe(ALL_TIERS.length);
    for (const tier of ALL_TIERS) {
      const dbSet = seeded.get(tier);
      expect(dbSet, `tier ${tier} missing from SQL seed`).toBeTruthy();
      const tsSet = new Set<string>(TIER_MATRIX[tier]);
      expect([...dbSet!].sort(), `tier ${tier} drift between SQL and TS`).toEqual(
        [...tsSet].sort(),
      );
    }
  });
});
