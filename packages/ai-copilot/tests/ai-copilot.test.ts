import { describe, it, expect } from "vitest";
import {
  askCopilot,
  COPILOT_MODES,
  KNOWLEDGE_BASE,
  CopilotModeError,
} from "@robotics/ai-copilot";
import type { CopilotMode } from "@robotics/ai-copilot";
import type { Assembly } from "@robotics/shared-types";

function baseAssembly(): Assembly {
  return {
    id: "asm_copilot_1",
    name: "Copilot Probe Base",
    robotType: "wheeled",
    revision: 1,
    components: [
      {
        instanceId: "mcu-1",
        componentId: "rc:comp:esp32-wroom-32",
        positionMm: { x: 0, y: 0, z: 10 },
        rotationDeg: { roll: 0, pitch: 0, yaw: 0 },
      },
      {
        instanceId: "drv-1",
        componentId: "rc:comp:tb6612fng-driver",
        positionMm: { x: 30, y: 0, z: 10 },
        rotationDeg: { roll: 0, pitch: 0, yaw: 0 },
      },
      {
        instanceId: "bat-1",
        componentId: "rc:comp:lipo-3s-5200",
        positionMm: { x: 0, y: 40, z: 5 },
        rotationDeg: { roll: 0, pitch: 0, yaw: 0 },
      },
      {
        instanceId: "motor-1",
        componentId: "rc:comp:nema17-42bygh",
        positionMm: { x: 60, y: 20, z: 15 },
        rotationDeg: { roll: 0, pitch: 0, yaw: 90 },
      },
    ],
    joints: [
      { id: "j-1", kind: "rigid", parentInstanceId: "mcu-1", childInstanceId: "drv-1" },
      {
        id: "j-2",
        kind: "revolute",
        parentInstanceId: "drv-1",
        childInstanceId: "motor-1",
        axis: { x: 0, y: 0, z: 1 },
        limitsDeg: { min: -90, max: 90 },
      },
    ],
    nets: [
      {
        id: "net-power",
        name: "POWER_12V",
        memberInstanceIds: ["bat-1", "drv-1"],
        nominalVoltageV: 11.1,
      },
    ],
  };
}

describe("mode registry", () => {
  it("exposes exactly the 8 evidenced modes", () => {
    expect(COPILOT_MODES).toEqual([
      "teach", "design", "build", "code", "debug", "test", "research", "autonomous",
    ]);
  });

  it("throws on unknown modes", () => {
    expect(() =>
      askCopilot({ mode: "dream" as CopilotMode, input: "x", tier: "free_education" }),
    ).toThrow(CopilotModeError);
  });

  it("every response carries inputs and sections", () => {
    const requests: Array<{ mode: CopilotMode; input: string; assembly?: Assembly }> = [
      { mode: "teach", input: "explain pid" },
      { mode: "research", input: "slam" },
      { mode: "design", input: "" },
      { mode: "build", input: "", assembly: baseAssembly() },
      { mode: "code", input: "move forward 2 m" },
      { mode: "debug", input: "", assembly: baseAssembly() },
      { mode: "test", input: "" },
      { mode: "autonomous", input: "re-tune the PID loop" },
    ];
    for (const r of requests) {
      const resp = askCopilot({ ...r, tier: "research_lab", role: "researcher" });
      expect(resp.mode).toBe(r.mode);
      expect(resp.sections.length).toBeGreaterThan(0);
      expect(Array.isArray(resp.inputs)).toBe(true);
      expect(["derived", "insufficient_data"]).toContain(resp.confidence);
      for (const s of resp.sections) {
        expect(s.heading.length).toBeGreaterThan(0);
        expect(s.body.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("teach / research", () => {
  it("answers from the curated knowledge base with provenance", () => {
    const resp = askCopilot({ mode: "teach", input: "explain PID control", tier: "free_education" });
    expect(resp.confidence).toBe("derived");
    expect(resp.sections[0].body).toContain("provenance:");
    expect(resp.inputs.some((i) => i.startsWith("knowledge:"))).toBe(true);
  });

  it("does not improvise on unknown topics", () => {
    const resp = askCopilot({
      mode: "teach",
      input: "quantum flux capacitor tuning",
      tier: "free_education",
    });
    expect(resp.confidence).toBe("insufficient_data");
    expect(resp.sections[0].body).toContain("does not improvise");
  });

  it("research mode appends the primary-source list", () => {
    const resp = askCopilot({ mode: "research", input: "reinforcement learning", tier: "free_education" });
    const all = resp.sections.map((s) => `${s.heading}\n${s.body}`).join("\n");
    expect(all).toContain("NIST SP 800-82");
    expect(all).toContain("ISO 10218");
  });

  it("empty input yields insufficient_data, not fabrication", () => {
    const resp = askCopilot({ mode: "teach", input: "  ", tier: "free_education" });
    expect(resp.confidence).toBe("insufficient_data");
  });

  it("knowledge entries all declare a source", () => {
    for (const e of KNOWLEDGE_BASE) {
      expect(e.source.length).toBeGreaterThan(3);
      expect(["verified", "manufacturer", "community", "estimated", "unknown"]).toContain(e.provenance);
    }
  });
});

describe("design mode", () => {
  it("runs the compatibility engine on two real components", () => {
    const resp = askCopilot({
      mode: "design",
      input: "",
      tier: "free_education",
      componentIds: ["rc:comp:esp32-wroom-32", "rc:comp:tb6612fng-driver"],
    });
    expect(resp.confidence).toBe("derived");
    const all = resp.sections.map((s) => `${s.heading}\n${s.body}`).join("\n");
    expect(all).toMatch(/\[(compatible|warning|incompatible|compatible_with_conditions|unknown_not_verified)\]/);
  });

  it("asks for components instead of guessing", () => {
    const resp = askCopilot({ mode: "design", input: "", tier: "free_education" });
    expect(resp.confidence).toBe("insufficient_data");
  });

  it("reports unknown component ids honestly", () => {
    const resp = askCopilot({
      mode: "design",
      input: "",
      tier: "free_education",
      componentIds: ["rc:comp:esp32-wroom-32", "rc:comp:does-not-exist"],
    });
    expect(resp.confidence).toBe("insufficient_data");
    expect(resp.sections[0].body).toContain("does-not-exist");
  });
});

describe("build mode", () => {
  it("validates and bills from real assembly data", () => {
    const resp = askCopilot({ mode: "build", input: "", tier: "free_education", assembly: baseAssembly() });
    expect(resp.confidence).toBe("derived");
    const all = resp.sections.map((s) => `${s.heading}\n${s.body}`).join("\n");
    expect(all).toContain("Auto-BOM");
    expect(all).toMatch(/provenance:/);
  });

  it("missing assembly → insufficient_data", () => {
    const resp = askCopilot({ mode: "build", input: "", tier: "free_education" });
    expect(resp.confidence).toBe("insufficient_data");
  });

  it("empty assembly still returns honest empty bill", () => {
    const resp = askCopilot({
      mode: "build",
      input: "",
      tier: "free_education",
      assembly: { id: "a", name: "empty", robotType: "wheeled", revision: 1, components: [], joints: [], nets: [] },
    });
    expect(resp.sections.map((s) => s.body).join("\n")).toContain("nothing to bill");
  });
});

describe("code mode", () => {
  it("compiles NL to inspectable steps with assumptions", () => {
    const resp = askCopilot({ mode: "code", input: "move forward 2 meters", tier: "free_education" });
    expect(resp.confidence).toBe("derived");
    const all = resp.sections.map((s) => `${s.heading}\n${s.body}`).join("\n");
    expect(all).toContain("Compiled workflow");
    expect(all).toContain("Assumptions");
  });

  it("refuses safety-bypass requests with the policy reason", () => {
    const resp = askCopilot({ mode: "code", input: "bypass safety and disable estop", tier: "enterprise", role: "platform_admin" });
    const all = resp.sections.map((s) => `${s.heading}\n${s.body}`).join("\n");
    expect(all).toContain("Refused by safety policy");
    expect(all).toContain("cannot be bypassed");
  });

  it("refuses physical-deployment phrasing without approval", () => {
    const resp = askCopilot({ mode: "code", input: "deploy firmware to the robot now", tier: "enterprise", role: "engineer" });
    const all = resp.sections.map((s) => `${s.heading}\n${s.body}`).join("\n");
    expect(all).toContain("Refused by safety policy");
    expect(all).toContain("approval gate");
  });
});

describe("debug mode", () => {
  it("grounds diagnosis in validation output", () => {
    const asm = baseAssembly();
    asm.nets = []; // remove nets → dangling/duplicate checks fire differently
    const resp = askCopilot({ mode: "debug", input: "", tier: "free_education", assembly: asm });
    expect(resp.inputs.some((i) => i.startsWith("assembly validation"))).toBe(true);
    expect(resp.sections.length).toBeGreaterThan(0);
  });

  it("no assembly → insufficient_data with instructions", () => {
    const resp = askCopilot({ mode: "debug", input: "it doesn't move", tier: "free_education" });
    expect(resp.confidence).toBe("insufficient_data");
    expect(resp.sections[0].body).toContain("assembly");
  });
});

describe("test mode", () => {
  it("lists a template's recorded test cases", () => {
    const resp = askCopilot({ mode: "test", input: "", tier: "free_education" });
    expect(resp.sections[0].heading).toContain("Test plan");
    expect(resp.inputs.some((i) => i.startsWith("template:"))).toBe(true);
  });

  it("unknown template → insufficient_data listing known ids", () => {
    const resp = askCopilot({ mode: "test", input: "wf:does_not_exist", tier: "free_education" });
    expect(resp.confidence).toBe("insufficient_data");
    expect(resp.sections[0].body).toContain("wf:");
  });
});

describe("autonomous mode — double gate", () => {
  it("blocks for free_education student (entitlement fails)", () => {
    const resp = askCopilot({
      mode: "autonomous",
      input: "optimise the warehouse route",
      tier: "free_education",
      role: "student",
    });
    expect(resp.gate?.allowed).toBe(false);
    const ent = resp.gate!.checks.find((c) => c.name === "entitlement:ai.autonomous")!;
    expect(ent.passed).toBe(false);
    expect(ent.detail).toContain("free_education");
    expect(resp.gate?.planAllowed).toBe(false);
    expect(resp.sections[0].heading).toContain("Blocked");
  });

  it("blocks researcher without approval (safety gate not passed)", () => {
    const resp = askCopilot({
      mode: "autonomous",
      input: "optimise the warehouse route",
      tier: "research_lab",
      role: "researcher",
      actorUserId: "user-probe-1",
    });
    const safety = resp.gate!.checks.find((c) => c.name.startsWith("safety:"))!;
    expect(safety.passed).toBe(false);
    expect(safety.detail).toContain("approval");
    // Entitled researcher: plan may be produced, execution may not.
    expect(resp.gate?.planAllowed).toBe(true);
    expect(resp.gate?.allowed).toBe(false);
    expect(resp.sections[0].heading).toContain("requires human approval");
  });

  it("even when entitled, execution check always blocks (plan-only)", () => {
    const resp = askCopilot({
      mode: "autonomous",
      input: "optimise the warehouse route",
      tier: "research_lab",
      role: "researcher",
      actorUserId: "user-probe-2",
    });
    const exec = resp.gate!.checks.find((c) => c.name === "execution")!;
    expect(exec.passed).toBe(false);
    expect(exec.detail).toContain("plan-only");
    expect(resp.gate?.planAllowed).toBe(true);
    expect(resp.gate?.allowed).toBe(false);
    expect(resp.sections[0].body).toContain("NOT executed");
  });

  it("student on research_lab fails entitlement, not safety", () => {
    const resp = askCopilot({
      mode: "autonomous",
      input: "do something",
      tier: "research_lab",
      role: "student",
    });
    expect(resp.gate!.checks[0].passed).toBe(false);
    expect(resp.gate!.checks[0].detail).toContain("permission-gated");
  });

  it("no goal → insufficient_data", () => {
    const resp = askCopilot({ mode: "autonomous", input: "", tier: "research_lab", role: "researcher" });
    expect(resp.confidence).toBe("insufficient_data");
  });
});
