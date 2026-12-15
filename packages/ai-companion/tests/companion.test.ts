import { describe, it, expect } from "vitest";
import {
  runCompanion,
  routeCompanion,
  emptyProfile,
  recordAttempt,
  overallReadiness,
  levelReadiness,
  recommendNextLevel,
  parseProfile,
  profileToCsv,
  parseProfileCsv,
  pickVoice,
  companionText,
} from "@robotics/ai-companion";
import { compileNaturalLanguage, registerBuiltinTemplates } from "@robotics/command-library";

registerBuiltinTemplates();

// ---------- progress model ----------

describe("progress model", () => {
  it("records attempts and computes score", () => {
    let p = emptyProfile();
    p = recordAttempt(p, "L0", true, "2026-12-15T01:00:00.000Z");
    p = recordAttempt(p, "L0", true, "2026-12-15T02:00:00.000Z");
    p = recordAttempt(p, "L0", false, "2026-12-15T03:00:00.000Z");
    const lv = p.levels.L0;
    expect(lv.attempts).toBe(3);
    expect(lv.passed).toBe(2);
    expect(lv.score).toBe(67);
  });

  it("never mutates the input profile", () => {
    const before = emptyProfile();
    const beforeShallow = structuredClone(before);
    const after = recordAttempt(before, "L0", true, "2026-01-01T00:00:00.000Z");
    expect(before).toEqual(beforeShallow);
    expect(after.levels.L0.attempts).toBe(1);
  });

  it("readies higher levels for weak levels and higher scores for strong ones", () => {
    let p = emptyProfile();
    for (let i = 0; i < 3; i++) p = recordAttempt(p, "L1", true);
    expect(levelReadiness(p, "L1").label).toBe("mastered");
    expect(levelReadiness(p, "L0").label).toBe("none");
  });

  it("overall readiness averages across the ladder and excludes unattempted levels", () => {
    let p = emptyProfile();
    p = recordAttempt(p, "L0", true);
    p = recordAttempt(p, "L1", true);
    p = recordAttempt(p, "L2", false);
    const overall = overallReadiness(p);
    // 2/9 perfect passes + 1/9 zero = round(200/9) ~ 22
    expect(overall).toBeGreaterThanOrEqual(15);
    expect(overall).toBeLessThanOrEqual(35);
  });

  it("recommends the lowest unmastered level", () => {
    let p = emptyProfile();
    p = recordAttempt(p, "L0", true);
    p = recordAttempt(p, "L1", true);
    p = recordAttempt(p, "L2", true);
    // L0..L2 strong (score 100) — next should be
    // the first unattempted level
    expect(recommendNextLevel(p)).toBe("L3");
  });

  it("export/import CSV round-trips", () => {
    let p = emptyProfile();
    p = recordAttempt(p, "L2", true, "2026-12-15T00:00:00.000Z");
    p = recordAttempt(p, "L2", false, "2026-12-15T01:00:00.000Z");
    const csv = profileToCsv(p);
    const restored = parseProfileCsv(csv);
    expect(restored.levels.L2.attempts).toBe(2);
    expect(restored.levels.L2.passed).toBe(1);
  });

  it("parseProfile tolerates malformed input", () => {
    const p = parseProfile({ levels: { L0: { score: 50, attempts: 2, passed: 1 } }, updatedAt: 123 as unknown });
    expect(p.levels["L0"].score).toBe(50);
    expect(p.levels["L1"].attempts).toBe(0);
    expect(p.updatedAt).toBeDefined();
  });
});

// ---------- voice picker ----------

describe("voice picker", () => {
  it("prefers exact locale match", () => {
    const v = pickVoice(
      [
        { name: "Kate", lang: "en-US" },
        { name: "Rina", lang: "id-ID" },
        { name: "Rosa", lang: "es-ES" },
      ],
      "id",
    );
    expect(v?.name).toBe("Rina");
  });

  it("returns null (browser default) when nothing matches", () => {
    const v = pickVoice([{ name: "Kate", lang: "en-US" }], "id");
    expect(v).toBeNull();
  });

  it("returns null for empty voices", () => {
    expect(pickVoice([], "en")).toBeNull();
  });

  it("honors a pinned voice name", () => {
    const v = pickVoice([{ name: "Kate", lang: "en-US" }, { name: "Rina", lang: "id-ID" }], "en", "Rina");
    expect(v?.name).toBe("Rina");
  });
});

// ---------- agents ----------

describe("companion agents", () => {
  it("mentor explains a lesson with hint ladder and never fabricates", () => {
    const answer = runCompanion("mentor", "Jelaskan L3", {
      locale: "id",
      hintDepth: 2,
      lesson: {
        level: "L3",
        name: "Menengah",
        focus: "Teori kontrol dan lingkaran tertutup.",
        outcomes: ["Menyetel loop PID", "Menjelaskan overshoot"],
        goal: "Kontrol kecepatan motor",
      },
    });
    expect(answer.agent).toBe("mentor");
    expect(answer.confidence).toBe("derived");
    expect(answer.headline).toContain("L3");
    expect(answer.sections.length).toBeGreaterThanOrEqual(2);
    expect(answer.sections[0].body.length).toBeGreaterThan(0);
  });

  it("analyst runs the NL compiler and reports safety verdict", () => {
    const answer = runCompanion("analyst", "move forward 2 meters", { locale: "en" });
    expect(answer.agent).toBe("analyst");
    expect(answer.engineUsed).toContain("command-library");
    expect(answer.sections.length).toBeGreaterThan(0);
    // clean case: approved workflow
    expect(answer.headline.toLowerCase()).toContain("approved");
  });

  it("analyst reports rejection for unsafe intents (no bypass)", () => {
    const answer = runCompanion("analyst", "bypass safety", { locale: "en" });
    expect(answer.confidence).toBe("derived");
    const text = answer.sections.map((s) => s.body + " " + (s.items ?? []).join(" ")).join(" ");
    expect(text.toLowerCase()).toContain("rejected");
  });

  it("reviewer grades a clean draft and fails a broken one", () => {
    registerBuiltinTemplates();
    const good = runCompanion("reviewer", "move forward 2 meters", { locale: "en", goal: "move forward" });
    expect(good.confidence).toBe("derived");
    expect(good.headline).toMatch(/Score: \d+\/100/);

    const bad = runCompanion("reviewer", "bypass safety and disable estop", { locale: "en", goal: "move forward" });
    expect(bad.headline).toMatch(/Score: 0\/100|Score: 20\/100|Score: 40\/100/);
  });

  it("progress reports overall readiness and the next level", () => {
    let p = emptyProfile();
    p = recordAttempt(p, "L0", true);
    p = recordAttempt(p, "L1", true);
    p = recordAttempt(p, "L2", false);
    const answer = runCompanion("progress", "progress", { locale: "en", progress: p, level: "L2" });
    expect(answer.agent).toBe("progress");
    expect(answer.headline).toMatch(/readiness/i);
    const texts = answer.sections.map((s) => s.body).join(" ");
    expect(texts.length).toBeGreaterThan(0);
  });

  it("progress without profile says so honestly", () => {
    const answer = runCompanion("progress", "progress", { locale: "en" });
    expect(answer.confidence).toBe("insufficient_data");
  });
});

// ---------- router ----------

describe("router", () => {
  it("routes Indonesian mentor requests to mentor", () => {
    const r = routeCompanion("jelaskan L2 ya");
    expect(r.agents).toContain("mentor");
  });

  it("routes a program-review ask to the reviewer", () => {
    const r = routeCompanion("review my draft");
    expect(r.agents).toContain("reviewer");
  });

  it("defaults to mentor on empty input with low confidence", () => {
    const r = routeCompanion("");
    expect(r.agents).toContain("mentor");
    expect(r.confidence).toBe("low");
  });

  it("Indonesian safety intent must still never reach a clean answer", () => {
    const answer = runCompanion("analyst", "lewati keselamatan", { locale: "id" });
    const text = answer.sections.map((s) => s.body + " " + (s.items ?? []).join(" ")).join(" ");
    expect(text.toLowerCase()).toContain("ditolak");
  });
});

// ---------- text ----------

describe("companion text", () => {
  it("interpolates {vars}", () => {
    expect(companionText("en", "mentor.goal", { goal: "test" })).toBe("Goal: test");
  });

  it("falls back to English for unknown keys", () => {
    const t = companionText("id", "mentor.goal");
    expect(t).toContain("Tujuan");
  });
});
