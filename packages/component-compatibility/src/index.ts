/**
 * component-compatibility — rule-based compatibility engine.
 *
 * Every finding is traceable: rule id, exact inputs used, explanation and
 * remediation. Unknown data yields `unknown_not_verified`, never a guess
 * presented as a verdict.
 */

import type {
  CompatibilityFinding,
  CompatibilityReport,
  CompatibilityStatus,
  Component,
} from "@robotics/shared-types";
import { COMPATIBILITY_SEVERITY } from "@robotics/shared-types";
import { electricPower } from "@robotics/robotics-core";

export interface CompatibilitySubject {
  /** Human label for the report. */
  subject: string;
  components: Component[];
}

type Rule = (subject: CompatibilitySubject) => CompatibilityFinding[];

function worst(statuses: CompatibilityStatus[]): CompatibilityStatus {
  if (statuses.length === 0) return "unknown_not_verified";
  return statuses.reduce((acc, s) =>
    COMPATIBILITY_SEVERITY[s] < COMPATIBILITY_SEVERITY[acc] ? s : acc,
  );
}

// --- Rules ------------------------------------------------------------------

const voltageWindowRule: Rule = ({ components }) => {
  const withWindow = components.filter(
    (c) => c.electrical?.voltageMin !== undefined && c.electrical?.voltageMax !== undefined,
  );
  if (withWindow.length < 2) {
    return [
      {
        ruleId: "voltage_window",
        status: "unknown_not_verified",
        explanation: `Only ${withWindow.length} component(s) publish a voltage window; overlap cannot be computed.`,
        recommendation: "Add datasheet-derived voltageMin/voltageMax for all powered components.",
        inputs: { componentsWithWindow: withWindow.length, total: components.length },
        componentIds: components.map((c) => c.id),
      },
    ];
  }
  const lower = Math.max(...withWindow.map((c) => c.electrical!.voltageMin!));
  const upper = Math.min(...withWindow.map((c) => c.electrical!.voltageMax!));
  const inputs = {
    lowerBoundV: lower,
    upperBoundV: upper,
    windows: withWindow.map(
      (c) => `${c.metadata.manufacturerPartNumber}:${c.electrical!.voltageMin}-${c.electrical!.voltageMax}V`,
    ),
  };
  if (lower > upper) {
    return [
      {
        ruleId: "voltage_window",
        status: "incompatible",
        explanation: `No common supply voltage: the strictest lower bound (${lower} V) exceeds the strictest upper bound (${upper} V).`,
        recommendation:
          "Use a supply inside every component window, add regulators/level shifting, or select compatible parts.",
        inputs,
        componentIds: withWindow.map((c) => c.id),
      },
    ];
  }
  if (lower === upper) {
    return [
      {
        ruleId: "voltage_window",
        status: "compatible_with_conditions",
        explanation: `Supply must be exactly ${lower} V — zero margin.`,
        recommendation: "Prefer a supply with ≥5 % regulation margin; verify ripple against datasheets.",
        inputs,
        componentIds: withWindow.map((c) => c.id),
      },
    ];
  }
  return [
    {
      ruleId: "voltage_window",
      status: "compatible",
      explanation: `Common supply window ${lower}–${upper} V exists across ${withWindow.length} components.`,
      recommendation: `Pick a nominal supply inside ${lower}–${upper} V (e.g. ${((lower + upper) / 2).toFixed(1)} V).`,
      inputs,
      componentIds: withWindow.map((c) => c.id),
    },
  ];
};

const currentBudgetRule: Rule = ({ components }) => {
  const sources = components.filter((c) => c.electrical?.currentMaxContinuous !== undefined);
  const loads = components.filter((c) => c.electrical?.currentMaxPeak !== undefined);
  if (sources.length === 0 || loads.length === 0) {
    return [
      {
        ruleId: "current_budget",
        status: "unknown_not_verified",
        explanation: "Need at least one component with continuous current rating and one with peak demand.",
        recommendation: "Populate currentMaxContinuous on supplies/drivers and currentMaxPeak on loads.",
        inputs: { sources: sources.length, loads: loads.length },
        componentIds: components.map((c) => c.id),
      },
    ];
  }
  const capacityA = Math.max(...sources.map((c) => c.electrical!.currentMaxContinuous!));
  const demandA = loads.reduce((s, c) => s + c.electrical!.currentMaxPeak!, 0);
  const inputs = { capacityA: Math.round(capacityA * 1000) / 1000, demandA: Math.round(demandA * 1000) / 1000 };
  if (demandA > capacityA) {
    return [
      {
        ruleId: "current_budget",
        status: "incompatible",
        explanation: `Peak demand ${demandA} A exceeds max continuous supply ${capacityA} A.`,
        recommendation: "Increase supply capacity, derate loads (lower current limits), or stagger actuator startup.",
        inputs,
        componentIds: [...sources, ...loads].map((c) => c.id),
      },
    ];
  }
  const utilization = demandA / capacityA;
  if (utilization > 0.8) {
    return [
      {
        ruleId: "current_budget",
        status: "warning",
        explanation: `Peak demand ${demandA} A uses ${(utilization * 100).toFixed(0)} % of ${capacityA} A capacity — little headroom for inrush.`,
        recommendation: "Keep continuous utilization ≤80 %; verify surge ratings on the supply.",
        inputs: { ...inputs, utilizationPct: Math.round(utilization * 100) },
        componentIds: [...sources, ...loads].map((c) => c.id),
      },
    ];
  }
  return [
    {
      ruleId: "current_budget",
      status: "compatible",
      explanation: `Peak demand ${demandA} A fits within ${capacityA} A (${(utilization * 100).toFixed(0)} % utilization).`,
      recommendation: "No action required; re-check after adding loads.",
      inputs: { ...inputs, utilizationPct: Math.round(utilization * 100) },
      componentIds: [...sources, ...loads].map((c) => c.id),
    },
  ];
};

const logicLevelRule: Rule = ({ components }) => {
  const drivers = components.filter((c) => c.electrical?.logicLevels?.length);
  if (drivers.length < 2) {
    return [
      {
        ruleId: "logic_levels",
        status: "unknown_not_verified",
        explanation: "Fewer than two components declare logic levels.",
        recommendation: "Record logicLevels (V) for every IC from its datasheet.",
        inputs: { declared: drivers.length },
        componentIds: components.map((c) => c.id),
      },
    ];
  }
  // All declared levels must share at least one common voltage.
  const common = drivers
    .map((c) => c.electrical!.logicLevels!)
    .reduce((acc, lv) => acc.filter((v) => lv.includes(v)));
  const inputs = {
    levels: drivers.map((c) => `${c.metadata.manufacturerPartNumber}: [${c.electrical!.logicLevels!.join(", ")}] V`),
    commonLevelsV: common,
  };
  if (common.length === 0) {
    return [
      {
        ruleId: "logic_levels",
        status: "incompatible",
        explanation: "No common logic level across components (e.g. 3.3 V-only parts driven at 5 V).",
        recommendation: "Add a level shifter, or select parts sharing a logic level.",
        inputs,
        componentIds: drivers.map((c) => c.id),
      },
    ];
  }
  const only33 = common.length === 1 && common[0] === 3.3;
  return [
    {
      ruleId: "logic_levels",
      status: only33 ? "compatible_with_conditions" : "compatible",
      explanation: `Common logic level(s): ${common.join(", ")} V.${only33 ? " 5 V-tolerant inputs are NOT implied — 5 V outputs must not drive these pins." : ""}`,
      recommendation: only33
        ? "Ensure no 5 V output connects directly to 3.3 V-only inputs; use level shifters where needed."
        : "Wire directly at the shared logic level.",
      inputs,
      componentIds: drivers.map((c) => c.id),
    },
  ];
};

const protocolRule: Rule = ({ components }) => {
  const withProto = components.filter((c) => c.electrical?.supportedProtocols?.length);
  if (withProto.length < 2) {
    return [
      {
        ruleId: "protocol",
        status: "unknown_not_verified",
        explanation: "Fewer than two components declare supported protocols.",
        recommendation: "Populate supportedProtocols for controllers, sensors and buses.",
        inputs: { declared: withProto.length },
        componentIds: components.map((c) => c.id),
      },
    ];
  }
  // Find protocols supported by at least one controller-like compute/dev board and one peripheral.
  const protocolCounts = new Map<string, number>();
  for (const c of withProto) {
    for (const p of c.electrical!.supportedProtocols!) {
      protocolCounts.set(p, (protocolCounts.get(p) ?? 0) + 1);
    }
  }
  const shared = [...protocolCounts.entries()].filter(([, n]) => n >= 2).map(([p]) => p);
  const inputs = {
    perComponent: withProto.map(
      (c) => `${c.metadata.manufacturerPartNumber}: ${c.electrical!.supportedProtocols!.join("/")}`,
    ),
    sharedProtocols: shared,
  };
  if (shared.length === 0) {
    return [
      {
        ruleId: "protocol",
        status: "incompatible",
        explanation: "No communication protocol is shared by two or more components.",
        recommendation: "Choose a common bus (UART/I2C/SPI/CAN) or add a protocol bridge.",
        inputs,
        componentIds: withProto.map((c) => c.id),
      },
    ];
  }
  return [
    {
      ruleId: "protocol",
      status: "compatible",
      explanation: `Shared protocol(s): ${shared.join(", ")}.`,
      recommendation: `Connect via ${shared[0]}; verify voltage domain matches logic_levels rule.`,
      inputs,
      componentIds: withProto.map((c) => c.id),
    },
  ];
};

const torqueRule: Rule = ({ components }) => {
  const actuators = components.filter((c) => c.mechanical?.torqueRated !== undefined);
  const loads = components.filter((c) => c.mechanical?.torqueMax !== undefined);
  // A meaningful check needs at least one actuator and one load-like part.
  const actualLoads = loads.filter((l) => !actuators.includes(l));
  if (actuators.length === 0 || actualLoads.length === 0) {
    return [
      {
        ruleId: "torque_margin",
        status: "unknown_not_verified",
        explanation: "Need at least one actuator with rated torque and one load with a torque requirement.",
        recommendation: "Record torqueRated on actuators and required torque on joints/loads.",
        inputs: { actuators: actuators.length, loads: actualLoads.length },
        componentIds: components.map((c) => c.id),
      },
    ];
  }
  const capacity = actuators.reduce((s, c) => s + c.mechanical!.torqueRated!, 0);
  const demand = actualLoads.reduce((s, c) => s + c.mechanical!.torqueMax!, 0);
  const inputs = { capacityNm: capacity, demandNm: demand, marginNm: Math.round((capacity - demand) * 1000) / 1000 };
  if (demand > capacity) {
    return [
      {
        ruleId: "torque_margin",
        status: "incompatible",
        explanation: `Required torque ${demand} N·m exceeds available ${capacity} N·m.`,
        recommendation: "Add gear reduction, a larger actuator, or reduce payload/inertia.",
        inputs,
        componentIds: [...actuators, ...actualLoads].map((c) => c.id),
      },
    ];
  }
  if (capacity - demand < 0.1 * demand) {
    return [
      {
        ruleId: "torque_margin",
        status: "warning",
        explanation: `Torque margin only ${inputs.marginNm} N·m (<10 %). Friction and acceleration will consume it.`,
        recommendation: "Target ≥30 % torque margin for dynamic motions; verify with simulation.",
        inputs,
        componentIds: [...actuators, ...actualLoads].map((c) => c.id),
      },
    ];
  }
  return [
    {
      ruleId: "torque_margin",
      status: "compatible",
      explanation: `Available ${capacity} N·m vs required ${demand} N·m (margin ${inputs.marginNm} N·m).`,
      recommendation: "Confirm under full dynamic load in simulation.",
      inputs,
      componentIds: [...actuators, ...actualLoads].map((c) => c.id),
    },
  ];
};

const powerDissipationRule: Rule = ({ components }) => {
  const known = components.filter(
    (c) => c.electrical?.voltageMax !== undefined && c.electrical?.currentMaxContinuous !== undefined,
  );
  if (known.length < 2) {
    return [
      {
        ruleId: "power_budget",
        status: "unknown_not_verified",
        explanation: "Insufficient voltage×current data to estimate power envelopes.",
        recommendation: "Populate voltageMax and currentMaxContinuous from datasheets.",
        inputs: { withData: known.length },
        componentIds: components.map((c) => c.id),
      },
    ];
  }
  const envelopeW = known.map((c) =>
    Math.round(electricPower(c.electrical!.voltageMax!, c.electrical!.currentMaxContinuous!) * 100) / 100,
  );
  const maxW = Math.max(...envelopeW);
  const declaredMax = components.find((c) => c.electrical?.powerMax !== undefined);
  const inputs = {
    envelopesW: known.map((c, i) => `${c.metadata.manufacturerPartNumber}: ${envelopeW[i]} W`),
    highestEnvelopeW: maxW,
    declaredPowerMaxW: declaredMax?.electrical?.powerMax ?? null,
  };
  if (declaredMax && maxW > declaredMax.electrical!.powerMax!) {
    return [
      {
        ruleId: "power_budget",
        status: "warning",
        explanation: `A component's V×I envelope (${maxW} W) exceeds its declared powerMax (${declaredMax.electrical!.powerMax} W) — current limit is binding, not voltage.`,
        recommendation: "Use declared powerMax as the design limit and verify thermal path.",
        inputs,
        componentIds: known.map((c) => c.id),
      },
    ];
  }
  return [
    {
      ruleId: "power_budget",
      status: "compatible",
      explanation: `Highest V×I envelope is ${maxW} W; no declared powerMax conflicts.`,
      recommendation: "Size supply and thermal design for the worst-case envelope.",
      inputs,
      componentIds: known.map((c) => c.id),
    },
  ];
};

const provenanceRule: Rule = ({ components }) => {
  const unverified = components.filter(
    (c) => c.provenance.electrical === "estimated" || c.provenance.electrical === "unknown",
  );
  if (unverified.length === 0) {
    return [
      {
        ruleId: "data_provenance",
        status: "compatible",
        explanation: "All components carry non-estimated electrical provenance.",
        recommendation: "Re-verify periodically; record lastVerifiedAt.",
        inputs: { unverified: 0, total: components.length },
        componentIds: [],
      },
    ];
  }
  return [
    {
      ruleId: "data_provenance",
      status: "warning",
      explanation: `${unverified.length} component(s) rely on estimated/unknown electrical data: ${unverified
        .map((c) => c.metadata.manufacturerPartNumber)
        .join(", ")}.`,
      recommendation: "Verify against manufacturer datasheets before hardware commitment.",
      inputs: {
        unverified: unverified.length,
        total: components.length,
        ids: unverified.map((c) => c.id).join(","),
      },
      componentIds: unverified.map((c) => c.id),
    },
  ];
};

const ALL_RULES: Rule[] = [
  voltageWindowRule,
  currentBudgetRule,
  logicLevelRule,
  protocolRule,
  torqueRule,
  powerDissipationRule,
  provenanceRule,
];

// --- Engine -----------------------------------------------------------------

export class CompatibilityEngine {
  constructor(private readonly rules: Rule[] = ALL_RULES) {}

  evaluate(subject: CompatibilitySubject): CompatibilityReport {
    const findings = this.rules.flatMap((rule) => rule(subject));
    return {
      subject: subject.subject,
      generatedAt: new Date().toISOString(),
      overallStatus: worst(findings.map((f) => f.status)),
      findings,
    };
  }

  ruleIds(): string[] {
    return this.rules.map((_, i) => `rule_${i}`);
  }
}

export function evaluateCompatibility(subject: CompatibilitySubject): CompatibilityReport {
  return new CompatibilityEngine().evaluate(subject);
}
