/**
 * ai-copilot — explainable engineering copilot (deterministic core).
 *
 * MODES (8 evidenced — see docs/product/roadmap.md Phase 4):
 *   teach · design · build · code · debug · test · research · autonomous
 *
 * The master spec calls for 9 modes; this repository records 7 named
 * modes plus autonomous mode. The 9th mode's name is not present in any
 * artifact here — tracked as an open discrepancy in the roadmap rather
 * than invented.
 *
 * Design rules:
 * - Deterministic, rule-based responses routed to the platform's real
 *   engines. No LLM calls: paid/external model APIs require explicit
 *   owner approval (spec constraint). Every section declares the inputs
 *   it used; nothing is generated without a source.
 * - Never fabricate: when inputs are insufficient the response says so
 *   (`confidence: "insufficient_data"`) instead of guessing.
 * - Autonomous mode is double-gated: entitlement (tier + role) AND the
 *   safety engine's `run_autonomous_engineering` approval flow. It
 *   returns a plan for human review — it never executes anything.
 */

import type { Assembly, CommercialTier, PlatformRole } from "@robotics/shared-types";
import { buildSeedCatalog } from "@robotics/parts-catalog";
import { evaluateCompatibility } from "@robotics/component-compatibility";
import { validateAssembly, generateBom } from "@robotics/robot-builder";
import {
  compileNaturalLanguage,
  registerBuiltinTemplates,
  getTemplate,
  listTemplates,
} from "@robotics/command-library";
import { SafetyEngine } from "@robotics/safety-engine";
import { evaluateEntitlement } from "@robotics/entitlements";

// ---------------------------------------------------------------------------
// Contracts
// ---------------------------------------------------------------------------

export type CopilotMode =
  | "teach"
  | "design"
  | "build"
  | "code"
  | "debug"
  | "test"
  | "research"
  | "autonomous";

export const COPILOT_MODES: readonly CopilotMode[] = [
  "teach",
  "design",
  "build",
  "code",
  "debug",
  "test",
  "research",
  "autonomous",
];

export interface CopilotSection {
  heading: string;
  body: string;
}

export interface CopilotGate {
  /** May a plan be produced (entitlement + safety not denying)? */
  planAllowed: boolean;
  /**
   * May execution proceed right now? Always false in this build —
   * autonomous mode is plan-only; execution requires the human approval
   * flow outside the copilot.
   */
  allowed: boolean;
  /** Machine-readable gate chain result. */
  checks: Array<{ name: string; passed: boolean; detail: string }>;
}

export interface CopilotResponse {
  mode: CopilotMode;
  sections: CopilotSection[];
  /** Every engine/input consulted — the response is traceable to these. */
  inputs: string[];
  assumptions: string[];
  /**
   * "derived" = every section comes from declared inputs.
   * "insufficient_data" = required inputs missing; sections say what to add.
   */
  confidence: "derived" | "insufficient_data";
  gate?: CopilotGate;
}

export interface CopilotRequest {
  mode: CopilotMode;
  /** Free-text question / instruction. */
  input: string;
  tier: CommercialTier;
  role?: PlatformRole | null;
  /** Authenticated user id (anonymous sessions pass none/undefined). */
  actorUserId?: string | null;
  /** For build/debug/design modes. */
  assembly?: Assembly;
  /** For design mode: explicit component ids to compare. */
  componentIds?: string[];
}

export class CopilotModeError extends Error {
  constructor(mode: string, detail: string) {
    super(`Copilot mode "${mode}": ${detail}`);
    this.name = "CopilotModeError";
  }
}

// ---------------------------------------------------------------------------
// Knowledge base (teach/research) — curated, provenance-tagged entries
// ---------------------------------------------------------------------------

export interface KnowledgeEntry {
  id: string;
  topic: string;
  summary: string;
  level: string;
  source: string;
  provenance: "verified" | "manufacturer" | "community" | "estimated" | "unknown";
}

/**
 * Curated teaching entries. Each cites a primary source from the spec's
 * reference list — summaries are editorial, provenance says so.
 */
export const KNOWLEDGE_BASE: readonly KnowledgeEntry[] = [
  {
    id: "kb:pid",
    topic: "pid",
    level: "L3",
    summary:
      "PID control combines proportional, integral and derivative error terms to reach a " +
      "setpoint. Start with P-only, add D to damp overshoot, add I only if a steady-state " +
      "offset remains — integral windup must be clamped.",
    source: "NIST SP 800-82 (control concepts) · curriculum L3",
    provenance: "community",
  },
  {
    id: "kb:ros2",
    topic: "ros 2",
    level: "L4",
    summary:
      "ROS 2 nodes communicate over DDS middleware via topics and services. Lifecycle nodes " +
      "add explicit configured/active states, which matters for reliable robot bring-up.",
    source: "curriculum L4 · ROS 2 docs (primary source, not fetched here)",
    provenance: "community",
  },
  {
    id: "kb:slam",
    topic: "slam",
    level: "L5",
    summary:
      "SLAM estimates pose while building a map from the same sensor stream. Accuracy " +
      "depends on odometry quality and loop-closure detection; expect drift without them.",
    source: "curriculum L5",
    provenance: "community",
  },
  {
    id: "kb:rl",
    topic: "reinforcement learning",
    level: "L7",
    summary:
      "RL optimises a policy from reward signals. Simulation-first training is the standard " +
      "route; sim-to-real transfer needs domain randomisation or system identification " +
      "before hardware trials.",
    source: "NVIDIA Isaac Lab docs (primary source, not fetched here) · curriculum L7",
    provenance: "community",
  },
  {
    id: "kb:vla",
    topic: "vision language action",
    level: "L8",
    summary:
      "VLA models map images + instructions to actions. Checkpoints must be selected " +
      "explicitly; evaluation requires held-out task sets, not demo scenes.",
    source: "curriculum L8 · Gemini Robotics / GR00T references (not fetched here)",
    provenance: "community",
  },
  {
    id: "kb:voltage",
    topic: "voltage",
    level: "L1",
    summary:
      "Components specify operating voltage ranges. A supply outside the range risks " +
      "damage; the compatibility engine checks windows before any actuation is allowed.",
    source: "platform parts catalog (provenance-tagged)",
    provenance: "verified",
  },
  {
    id: "kb:estop",
    topic: "emergency stop",
    level: "L0",
    summary:
      "An E-stop is a hard interlock: when engaged, physical actuation is denied with no " +
      "override path — by design, not by configuration.",
    source: "ADR-003 safety gates · ISO 10218 reference",
    provenance: "verified",
  },
];

// ---------------------------------------------------------------------------
// Mode implementations (deterministic, engine-backed)
// ---------------------------------------------------------------------------

function section(heading: string, body: string): CopilotSection {
  return { heading, body };
}

function teachOrResearch(mode: CopilotMode, req: CopilotRequest): CopilotResponse {
  const q = req.input.trim().toLowerCase();
  const inputs = [`knowledge base: ${KNOWLEDGE_BASE.length} curated entries`];
  if (!q) {
    return {
      mode,
      sections: [
        section(
          "No topic given",
          "Ask about a topic, e.g. “explain PID”, “what is SLAM”, “how does an E-stop work”.",
        ),
      ],
      inputs,
      assumptions: [],
      confidence: "insufficient_data",
    };
  }
  const hits = KNOWLEDGE_BASE.filter(
    (e) => q.includes(e.topic) || e.topic.split(" ").some((w) => w.length > 3 && q.includes(w)),
  );
  if (hits.length === 0) {
    return {
      mode,
      sections: [
        section(
          "Not in the curated knowledge base",
          `No entry matches “${req.input.trim()}”. The knowledge base is curated and ` +
            `provenance-tagged (${KNOWLEDGE_BASE.length} entries) — it does not improvise. ` +
            `Try: ${KNOWLEDGE_BASE.slice(0, 4).map((e) => e.topic).join(", ")}, …`,
        ),
      ],
      inputs,
      assumptions: [],
      confidence: "insufficient_data",
    };
  }
  const sections = hits.map((e) =>
    section(
      `${e.topic} (${e.level})`,
      `${e.summary}\n\nSource: ${e.source} · provenance: ${e.provenance}`,
    ),
  );
  if (mode === "research") {
    sections.push(
      section(
        "Primary sources for deeper work",
        "NVIDIA Isaac Sim/Lab/GR00T · MuJoCo · Gazebo Sim · Hugging Face LeRobot · " +
          "Gemini Robotics ER · OpenUSD · OPC UA · ISA/IEC 62443 · ISO 10218-1/2:2025 · " +
          "ISO 12100 · NIST SP 800-82 (spec reference list; fetch and cite before quoting).",
      ),
    );
  }
  return {
    mode,
    sections,
    inputs: [...inputs, ...hits.map((e) => `knowledge:${e.id}`)],
    assumptions: ["Summaries are editorial and labelled with provenance."],
    confidence: "derived",
  };
}

function designMode(req: CopilotRequest): CopilotResponse {
  const catalog = buildSeedCatalog();
  const ids = req.componentIds ?? [];
  const inputs = [`parts catalog: ${catalog.size()} components`];

  if (ids.length < 2) {
    const suggestions = catalog
      .search({})
      .slice(0, 5)
      .map((c) => `${c.id} (${c.name})`);
    return {
      mode: "design",
      sections: [
        section(
          "Need two components to compare",
          "Pass `componentIds: [a, b]` to run the compatibility engine. Seed components: " +
            suggestions.join(", "),
        ),
      ],
      inputs,
      assumptions: [],
      confidence: "insufficient_data",
    };
  }

  const components = ids.map((id) => catalog.get(id)).filter((c): c is NonNullable<typeof c> => !!c);
  if (components.length < ids.length) {
    const missing = ids.filter((id) => !catalog.get(id));
    return {
      mode: "design",
      sections: [
        section("Unknown component id(s)", `Not in catalog: ${missing.join(", ")}.`),
      ],
      inputs,
      assumptions: [],
      confidence: "insufficient_data",
    };
  }

  const report = evaluateCompatibility({ subject: "copilot design check", components });
  inputs.push(`compatibility rules: ${report.findings.length} findings`);

  const lines = report.findings.map(
    (f) => `[${f.status}] ${f.ruleId}: ${f.explanation}${f.recommendation ? ` → ${f.recommendation}` : ""}`,
  );
  return {
    mode: "design",
    sections: [
      section(
        `Compatibility verdict: ${report.overallStatus}`,
        lines.length ? lines.join("\n") : "No findings — but absence of rules is not proof; see provenance.",
      ),
      section(
        "Traceability",
        report.findings.map((f) => `${f.ruleId}(${f.status})`).join(", ") || "none",
      ),
    ],
    inputs,
    assumptions: ["Verdict is rule-based; unknown data yields unknown_not_verified, never a guess."],
    confidence: "derived",
  };
}

function buildMode(req: CopilotRequest): CopilotResponse {
  const catalog = buildSeedCatalog();
  if (!req.assembly) {
    return {
      mode: "build",
      sections: [
        section(
          "No assembly provided",
          "Pass `assembly` to validate it and generate an auto-BOM from actual data.",
        ),
      ],
      inputs: [`parts catalog: ${catalog.size()} components`],
      assumptions: [],
      confidence: "insufficient_data",
    };
  }
  const validation = validateAssembly(req.assembly, catalog);
  const bom = generateBom(req.assembly, catalog);
  const inputs = [
    `assembly: ${req.assembly.id} (${req.assembly.components.length} components, ${req.assembly.joints.length} joints, ${req.assembly.nets.length} nets)`,
    `parts catalog: ${catalog.size()} components`,
    "robot-builder validateAssembly + generateBom",
  ];
  const sections = [
    section(
      validation.valid ? "Assembly is valid" : `Assembly has ${validation.issues.length} issue(s)`,
      validation.issues.length
        ? validation.issues.map((i) => `- [${i.severity}] ${i.code}: ${i.message}`).join("\n")
        : "No dangling joints/nets, duplicates or floating parts detected.",
    ),
    section(
      "Auto-BOM",
      bom.lines.length
        ? bom.lines
            .map(
              (l) =>
                `- ${l.quantity}× ${l.name} (${l.manufacturer || "unknown mfr"}, provenance: ${l.provenance})` +
                (l.unitPrice ? ` — ${l.unitPrice.amount} ${l.unitPrice.currency} [${l.unitPrice.source}]` : " — price unsourced (null total)"),
            )
            .join("\n") +
          (bom.totalPrice === null
            ? "\nTotal: null (one or more lines unsourced — never estimated silently)."
            : `\nTotal: ${bom.totalPrice.amount} ${bom.totalPrice.currency}`)
        : "Empty assembly — nothing to bill.",
    ),
  ];
  return { mode: "build", sections, inputs, assumptions: [], confidence: "derived" };
}

function codeMode(req: CopilotRequest): CopilotResponse {
  registerBuiltinTemplates();
  const inputs = ["command-library compileNaturalLanguage"];
  if (!req.input.trim()) {
    return {
      mode: "code",
      sections: [section("No instruction", "Give a command, e.g. “move forward 2 m” or “avoid obstacle”.")],
      inputs,
      assumptions: [],
      confidence: "insufficient_data",
    };
  }
  const wf = compileNaturalLanguage(req.input);
  inputs.push(`template: ${wf.templateId || "(rejected)"}`);

  if (!wf.approved && wf.rejectedSteps.length > 0) {
    return {
      mode: "code",
      sections: [
        section(
          "Refused by safety policy",
          wf.rejectedSteps.map((r) => r.reason).join("\n"),
        ),
        section("Why this is not a bug", "NL commands can never bypass safety controls (ADR-003). The refusal is the feature."),
      ],
      inputs,
      assumptions: [],
      confidence: "derived",
    };
  }

  const tpl = wf.templateId ? getTemplate(wf.templateId) : undefined;
  return {
    mode: "code",
    sections: [
      section(
        `Compiled workflow: ${wf.templateId}`,
        wf.steps.map((s, i) => `${i + 1}. ${s.action} ${JSON.stringify(s.params)}`).join("\n") ||
          "(no steps)",
      ),
      section(
        "Assumptions (inspect before running)",
        wf.assumptions.length
          ? wf.assumptions.map((a) => `- ${a}`).join("\n")
          : "- none declared by the compiler",
      ),
      section(
        "Safety constraints",
        tpl?.safetyConstraints?.length
          ? tpl.safetyConstraints.map((c) => `- ${c.id}: ${c.description}`).join("\n")
          : "- template declares none (check workflow before deployment)",
      ),
    ],
    inputs,
    assumptions: wf.assumptions,
    confidence: "derived",
  };
}

function debugMode(req: CopilotRequest): CopilotResponse {
  const inputs: string[] = [];
  if (!req.assembly) {
    return {
      mode: "debug",
      sections: [
        section(
          "Need the failing assembly",
          "Pass `assembly` — debug mode re-runs validation and compatibility to ground the diagnosis in data.",
        ),
      ],
      inputs,
      assumptions: [],
      confidence: "insufficient_data",
    };
  }
  const catalog = buildSeedCatalog();
  const validation = validateAssembly(req.assembly, catalog);
  inputs.push(`assembly validation: ${validation.issues.length} issues`);
  const components = req.assembly.components
    .map((p) => catalog.get(p.componentId))
    .filter((c): c is NonNullable<typeof c> => !!c);
  let report: ReturnType<typeof evaluateCompatibility> | null = null;
  if (components.length >= 2) {
    report = evaluateCompatibility({ subject: "debug probe", components });
    inputs.push(`compatibility findings: ${report.findings.length}`);
  }

  const sections: CopilotSection[] = [];
  if (validation.issues.length) {
    sections.push(
      section(
        "Structural findings (grounded)",
        validation.issues.map((i) => `- [${i.severity}] ${i.code}: ${i.message}`).join("\n"),
      ),
    );
  }
  if (report) {
    const bad = report.findings.filter((f) => f.status !== "compatible" && f.status !== "unknown_not_verified");
    sections.push(
      section(
        `Electrical/protocol findings (worst status: ${report.overallStatus})`,
        bad.length
          ? bad.map((f) => `- ${f.ruleId}: ${f.explanation}`).join("\n")
          : "- no hard conflicts found among the parts given",
      ),
    );
  }
  if (sections.length === 0) {
    sections.push(
      section(
        "Nothing to diagnose yet",
        "Validation found no structural issues and there were too few components for " +
          "compatibility rules. Describe the symptom (error text, observed vs expected) " +
          "and attach the assembly — this mode will not speculate without data.",
      ),
    );
    return {
      mode: "debug",
      sections,
      inputs,
      assumptions: [],
      confidence: "insufficient_data",
    };
  }
  sections.push(
    section(
      "Recommended next step",
      "Fix structural issues first (they cascade into electrical findings), then re-run " +
        "compatibility before touching hardware.",
    ),
  );
  return {
    mode: "debug",
    sections,
    inputs,
    assumptions: ["Diagnosis is grounded only in validation/compatibility output — no free-form guessing."],
    confidence: "derived",
  };
}

function testMode(req: CopilotRequest): CopilotResponse {
  registerBuiltinTemplates();
  const inputs = ["command-library templates"];
  const q = req.input.trim().toLowerCase();
  const templates = listTemplates();
  const match = q
    ? templates.find((t) => t.id.toLowerCase().includes(q) || t.name.toLowerCase().includes(q))
    : templates[0];
  if (!match) {
    return {
      mode: "test",
      sections: [
        section(
          `No template matches “${req.input.trim()}”`,
          `Known templates: ${templates.map((t) => t.id).join(", ")}`,
        ),
      ],
      inputs,
      assumptions: [],
      confidence: "insufficient_data",
    };
  }
  inputs.push(`template: ${match.id}`);
  const cases = match.testCases ?? [];
  return {
    mode: "test",
    sections: [
      section(
        `Test plan for ${match.id} (${match.level})`,
        cases.length
          ? cases.map((c, i) => `${i + 1}. ${c}`).join("\n")
          : "Template ships no recorded test cases — write them before claiming coverage.",
      ),
      section(
        "Safety constraints under test",
        match.safetyConstraints?.length
          ? match.safetyConstraints.map((c) => `- ${c.id}: ${c.description}`).join("\n")
          : "- none declared",
      ),
    ],
    inputs,
    assumptions: [],
    confidence: cases.length ? "derived" : "insufficient_data",
  };
}

/**
 * Autonomous mode — double-gated (entitlement + safety engine) and
 * plan-only: even when allowed, it returns a plan for human approval.
 */
function autonomousMode(req: CopilotRequest): CopilotResponse {
  const ent = evaluateEntitlement({ tier: req.tier, role: req.role ?? null, featureId: "ai.autonomous" });
  const engine = new SafetyEngine();
  const outcome = engine.evaluate({
    action: "run_autonomous_engineering",
    actorUserId: req.actorUserId ?? null,
    actorRoles: req.role ? [req.role] : [],
    deviceOwner: false,
    safetyValidationPassed: false,
    humanApproved: false,
    estopEngaged: false,
  });

  const planAllowed = ent.granted && outcome.decision !== "deny";
  const gate: CopilotGate = {
    planAllowed,
    allowed: false, // plan-only build: no execution path exists here
    checks: [
      {
        name: "entitlement:ai.autonomous",
        passed: ent.granted,
        detail: ent.reason,
      },
      {
        name: `safety:run_autonomous_engineering → ${outcome.decision}`,
        passed: outcome.decision === "allow",
        detail: outcome.reasons.join(" | "),
      },
      {
        name: "execution",
        passed: false,
        detail: "Autonomous mode is plan-only in this build: output requires explicit human approval before any action.",
      },
    ],
  };

  const plan = req.input.trim()
    ? [
        `Goal: ${req.input.trim()}`,
        "Plan steps (draft, NOT executed):",
        "1. Re-state assumptions and affected subsystems.",
        "2. Run compatibility + assembly validation on the target configuration.",
        "3. Propose the smallest reversible change; list rollback.",
        "4. Route through human approval (safety engine) before any actuation or deployment.",
      ]
    : ["No goal given — autonomous mode refuses to invent one."];

  return {
    mode: "autonomous",
    sections: [
      section(
        gate.planAllowed ? "Plan (requires human approval)" : "Blocked by gate chain",
        plan.join("\n"),
      ),
      section(
        "Gate chain",
        gate.checks.map((c) => `[${c.passed ? "pass" : "BLOCK"}] ${c.name}: ${c.detail}`).join("\n"),
      ),
    ],
    inputs: [
      `entitlements: tier=${req.tier}, role=${req.role ?? "none"}`,
      `safety-engine: run_autonomous_engineering (actor ${req.actorUserId ? "authenticated" : "anonymous"})`,
    ],
    assumptions: [
      "Even a fully allowed gate chain yields a plan only — execution needs explicit human approval.",
    ],
    confidence: req.input.trim() ? "derived" : "insufficient_data",
    gate,
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function askCopilot(req: CopilotRequest): CopilotResponse {
  if (!COPILOT_MODES.includes(req.mode)) {
    throw new CopilotModeError(String(req.mode), `unknown mode (known: ${COPILOT_MODES.join(", ")})`);
  }
  switch (req.mode) {
    case "teach":
    case "research":
      return teachOrResearch(req.mode, req);
    case "design":
      return designMode(req);
    case "build":
      return buildMode(req);
    case "code":
      return codeMode(req);
    case "debug":
      return debugMode(req);
    case "test":
      return testMode(req);
    case "autonomous":
      return autonomousMode(req);
  }
}
