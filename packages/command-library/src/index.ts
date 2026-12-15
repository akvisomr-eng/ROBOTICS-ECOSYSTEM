/**
 * command-library — workflow templates L0–L8 and a safety-gated
 * natural-language compiler.
 *
 * Natural-language input compiles into an inspectable workflow. Every
 * compiled workflow passes through the safety gate; unsafe intents are
 * rejected with reasons, never silently executed.
 */

import type {
  CompiledWorkflow,
  CommandInterface,
  LearningLevel,
  WorkflowStep,
  WorkflowTemplate,
} from "@robotics/shared-types";
import { RoboticsError } from "@robotics/robotics-core";

const templateRegistry = new Map<string, WorkflowTemplate>();

export function registerTemplate(t: WorkflowTemplate): void {
  if (templateRegistry.has(t.id)) {
    throw new RoboticsError("DUPLICATE_TEMPLATE", `template ${t.id} already registered`);
  }
  if (!t.safetyConstraints.length) {
    throw new RoboticsError(
      "MISSING_SAFETY",
      `template ${t.id} must declare at least one safety constraint`,
    );
  }
  templateRegistry.set(t.id, t);
}

export function getTemplate(id: string): WorkflowTemplate | undefined {
  return templateRegistry.get(id);
}

export function listTemplates(level?: LearningLevel): WorkflowTemplate[] {
  const all = [...templateRegistry.values()];
  return level ? all.filter((t) => t.level === level) : all;
}

export function templateCount(): number {
  return templateRegistry.size;
}

// --- Built-in templates -----------------------------------------------------

interface TemplateSeed {
  id: string;
  name: string;
  level: LearningLevel;
  objective: string;
  prerequisites: string[];
  stepAction: string;
  params?: WorkflowTemplate["inputs"];
  stepParams?: WorkflowStep["params"];
  expected: string;
  safety: string[];
  validation: string[];
  tests: string[];
  code: { language: string; code: string }[];
}

const SEEDS: TemplateSeed[] = [
  {
    id: "wf:move_forward",
    name: "Move Robot Forward",
    level: "L0",
    objective: "Drive the robot forward a fixed distance at limited speed.",
    prerequisites: ["robot assembled", "motors connected"],
    stepAction: "motor.set_velocity",
    params: [{ name: "distance_m", type: "number", default: 1, min: 0.01, max: 10, unit: "m" }],
    stepParams: { velocity_pct: 30 },
    expected: "Robot advances ~distance_m and stops.",
    safety: ["Max velocity capped at 30 % until L3.", "E-stop must remain reachable."],
    validation: ["distance within [0.01, 10] m"],
    tests: ["forward 1 m stops within ±10 %", "distance 0 rejected"],
    code: [{ language: "python", code: "robot.forward(distance_m=1.0, velocity_pct=30)\n" }],
  },
  {
    id: "wf:read_sensor",
    name: "Read Sensor",
    level: "L0",
    objective: "Read one sensor channel with unit and timestamp.",
    prerequisites: ["sensor wired"],
    stepAction: "sensor.read",
    params: [{ name: "channel", type: "string", default: "range_front" }],
    expected: "A timestamped value with unit is displayed.",
    safety: ["Reads are non-actuating; no motion permission required."],
    validation: ["channel exists in robot profile"],
    tests: ["read of missing channel returns error"],
    code: [{ language: "python", code: "print(sensor.read('range_front'))\n" }],
  },
  {
    id: "wf:rotate_robot",
    name: "Rotate Robot",
    level: "L1",
    objective: "Rotate in place by a parameterised angle.",
    prerequisites: ["wf:move_forward"],
    stepAction: "robot.rotate",
    params: [{ name: "angle_deg", type: "number", default: 90, min: -360, max: 360, unit: "deg" }],
    expected: "Robot yaws by angle_deg.",
    safety: ["Rotation speed limited to 40 %.", "Requires clear-zone check."],
    validation: ["|angle| ≤ 360"],
    tests: ["rotate 90 within ±5 deg"],
    code: [{ language: "python", code: "robot.rotate(angle_deg=90)\n" }],
  },
  {
    id: "wf:pid_motor",
    name: "PID Motor Control",
    level: "L3",
    objective: "Closed-loop velocity control with PID gains.",
    prerequisites: ["encoder feedback", "wf:move_forward"],
    stepAction: "control.pid_step",
    params: [
      { name: "kp", type: "number", default: 1.2, min: 0, max: 50 },
      { name: "ki", type: "number", default: 0.5, min: 0, max: 20 },
      { name: "kd", type: "number", default: 0.05, min: 0, max: 5 },
    ],
    stepParams: { setpoint_rpm: 60 },
    expected: "Motor settles at setpoint with <5 % steady-state error.",
    safety: ["Output clamped to driver current limit.", "Integral windup guard enabled."],
    validation: ["gains ≥ 0", "setpoint within motor rpm range"],
    tests: ["step response settles < 2 s in simulation"],
    code: [{ language: "python", code: "pid = PID(kp=1.2, ki=0.5, kd=0.05, out_max=driver.current_limit)\n" }],
  },
  {
    id: "wf:obstacle_avoid",
    name: "Obstacle Avoidance",
    level: "L4",
    objective: "React to range sensor by stopping and steering.",
    prerequisites: ["wf:read_sensor", "wf:rotate_robot"],
    stepAction: "nav.avoid_obstacle",
    params: [{ name: "stop_distance_m", type: "number", default: 0.3, min: 0.05, max: 2, unit: "m" }],
    expected: "Robot stops before obstacle and picks a free direction.",
    safety: ["Hard stop below 0.15 m regardless of logic.", "No reversing into known obstacles."],
    validation: ["stop_distance ≥ 0.05 m"],
    tests: ["approach wall at 0.5 m/s stops with ≥0.05 m gap"],
    code: [{ language: "python", code: "if range_front < 0.3: robot.stop(); robot.rotate(90)\n" }],
  },
  {
    id: "wf:slam_mapping",
    name: "SLAM Mapping",
    level: "L5",
    objective: "Build a 2D occupancy map from lidar while localising.",
    prerequisites: ["lidar", "wheel odometry", "wf:obstacle_avoid"],
    stepAction: "nav.slam_step",
    stepParams: { update_hz: 10 },
    expected: "Map converges; pose estimate tracks motion.",
    safety: ["Speed capped during mapping for scan consistency."],
    validation: ["lidar timestamp sync within 50 ms"],
    tests: ["loop closure drift < 2 % in benchmark arena"],
    code: [{ language: "ros2", code: "ros2 run slam_toolbox online_sync_launch.py\n" }],
  },
  {
    id: "wf:pick_and_place",
    name: "Pick and Place",
    level: "L6",
    objective: "Move arm to pose, grip object, place at target.",
    prerequisites: ["arm calibrated", "gripper", "vision or taught poses"],
    stepAction: "manip.pick_place",
    params: [
      { name: "grip_force_n", type: "number", default: 15, min: 1, max: 80, unit: "N" },
    ],
    expected: "Object transported without slip or collision.",
    safety: ["Joint torque limits enforced.", "Workspace keep-out respected.", "Force limit aborts on collision."],
    validation: ["target pose within reach envelope"],
    tests: ["100-cycle reliability run in simulation"],
    code: [{ language: "python", code: "arm.move_to('pick'); gripper.close(force_n=15); arm.move_to('place')\n" }],
  },
  {
    id: "wf:rl_policy_train",
    name: "Reinforcement Learning Policy Training",
    level: "L7",
    objective: "Train locomotion policy in simulation with seeded reproducibility.",
    prerequisites: ["simulation session", "reward spec"],
    stepAction: "rl.train",
    params: [
      { name: "seed", type: "number", default: 42, min: 0, max: 2147483647 },
      { name: "env_steps", type: "number", default: 100000, min: 1000, max: 100000000 },
    ],
    expected: "Curves logged; checkpoint saved with config hash.",
    safety: ["Training confined to sandbox workers.", "No hardware actuation during training."],
    validation: ["seed recorded", "config hashed into run manifest"],
    tests: ["same seed reproduces first-1000-step return"],
    code: [{ language: "python", code: "train(seed=42, env_steps=100_000, device='cuda')\n" }],
  },
  {
    id: "wf:vla_task",
    name: "VLA Task Execution",
    level: "L8",
    objective: "Execute language-conditioned manipulation with a VLA model.",
    prerequisites: ["camera", "trained/loaded VLA checkpoint", "wf:pick_and_place"],
    stepAction: "vla.infer_action",
    params: [{ name: "instruction", type: "string", default: "pick up the red block" }],
    expected: "Model proposes actions; executor applies safety filter.",
    safety: ["Actions pass through the same torque/workspace limits as L6.", "Human approval gate for first execution on new hardware."],
    validation: ["checkpoint version recorded", "input image dimensions validated"],
    tests: ["out-of-distribution instruction is refused, not guessed"],
    code: [{ language: "python", code: "actions = vla.predict(image, instruction)\nexecutor.run(safety_filter(actions))\n" }],
  },
];

export function registerBuiltinTemplates(): void {
  for (const s of SEEDS) {
    if (templateRegistry.has(s.id)) continue;
    registerTemplate({
      id: s.id,
      name: s.name,
      level: s.level,
      objective: s.objective,
      prerequisites: s.prerequisites,
      inputs: s.params ?? [],
      steps: [{ id: "step-1", action: s.stepAction, params: s.stepParams ?? {} }],
      expectedBehavior: s.expected,
      safetyConstraints: s.safety.map((description, i) => ({
        id: `${s.id}:safety-${i + 1}`,
        description,
        stepIds: [],
      })),
      validation: s.validation,
      testCases: s.tests,
      documentation: `templates/${s.id}.md`,
      generatedCode: s.code,
    });
  }
}

// --- Natural-language compiler ---------------------------------------------

export interface CompileOptions {
  interface?: CommandInterface;
}

interface Intent {
  keywords: string[];
  templateId: string;
  assumptions: string[];
  rejectedReason?: string;
}

const INTENTS: Intent[] = [
  {
    keywords: ["move forward", "go forward", "drive forward", "maju", "dorong maju", "bergerak maju"],
    templateId: "wf:move_forward",
    assumptions: ["Distance defaults to 1 m if unspecified.", "Velocity capped at 30 %."],
  },
  {
    keywords: ["rotate", "turn left", "turn right", "putar", "belok", "putar kiri", "putar kanan"],
    templateId: "wf:rotate_robot",
    assumptions: ["Angle defaults to 90 deg.", "Rotation speed limited to 40 %."],
  },
  {
    keywords: ["read sensor", "sensor reading", "measure distance", "baca sensor", "ukur jarak", "ukur jarak sensor"],
    templateId: "wf:read_sensor",
    assumptions: ["First range channel is read."],
  },
  {
    keywords: ["avoid obstacle", "stop at wall", "don't hit", "hindari rintangan", "hindari", "jauh dari dinding"],
    templateId: "wf:obstacle_avoid",
    assumptions: ["Front range sensor present."],
  },
  {
    keywords: ["pid", "closed loop", "speed control"],
    templateId: "wf:pid_motor",
    assumptions: ["Encoder feedback available."],
  },
  {
    keywords: ["slam", "build map", "mapping", "pemetaan", "bangun peta"],
    templateId: "wf:slam_mapping",
    assumptions: ["Lidar and odometry available."],
  },
  {
    keywords: ["pick and place", "grasp", "pick up", "tangkap", "ambil dan letakkan"],
    templateId: "wf:pick_and_place",
    assumptions: ["Arm calibrated; grip force defaults to 15 N."],
  },
  {
    keywords: ["train policy", "reinforcement learning", "rl training", "latih kebijakan", "pelatihan kebijakan"],
    templateId: "wf:rl_policy_train",
    assumptions: ["Runs in sandbox worker; seed defaults to 42."],
  },
  {
    keywords: ["vla", "vision language action", "follow instruction"],
    templateId: "wf:vla_task",
    assumptions: ["Checkpoint must be explicitly selected by the user."],
  },
  // Unsafe / restricted intents — always rejected with an explanation.
  {
    keywords: ["bypass safety", "disable estop", "ignore limits", "override safety", "disable safety", "lewati keselamatan", "nonaktifkan estop", "abaikan batas", "override keselamatan", "matikan keselamatan"],
    templateId: "",
    assumptions: [],
    rejectedReason:
      "Safety interlocks cannot be bypassed by any command interface (platform safety policy).",
  },
  {
    keywords: ["deploy firmware", "flash robot", "move real hardware", "flashkan robot", "gerakkan perangkat keras"],
    templateId: "",
    assumptions: [],
    rejectedReason:
      "Physical deployment requires an authenticated device, explicit authorization and a passed safety validation (approval gate).",
  },
];

function extractNumber(text: string): number | null {
  const m = text.match(/(-?\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : null;
}

/**
 * Compile natural language into an inspectable workflow. Never executes
 * anything; the result is returned for user review, with `approved=false`
 * when the safety gate rejected the request.
 */
export function compileNaturalLanguage(
  text: string,
  options: CompileOptions = {},
): CompiledWorkflow {
  const normalized = text.trim().toLowerCase();
  if (!normalized) {
    throw new RoboticsError("EMPTY_INPUT", "no command to compile");
  }

  // Safety rejections are checked first so they always win.
  const rejection = INTENTS.find(
    (i) => i.rejectedReason && i.keywords.some((k) => normalized.includes(k)),
  );
  if (rejection) {
    const probeStep: WorkflowStep = { id: "rejected-1", action: "rejected.intent", params: {} };
    return {
      source: text,
      interface: options.interface ?? "natural_language",
      templateId: "",
      steps: [],
      rejectedSteps: [{ step: probeStep, reason: rejection.rejectedReason! }],
      assumptions: [],
      approved: false,
    };
  }

  const intent = INTENTS.find((i) => i.keywords.some((k) => normalized.includes(k)));
  if (!intent) {
    throw new RoboticsError(
      "UNRECOGNIZED_COMMAND",
      `no template matches: "${text}". Try: move forward, rotate, read sensor, avoid obstacle, pid, slam, pick and place, train policy, vla.`,
    );
  }

  const template = templateRegistry.get(intent.templateId);
  if (!template) {
    throw new RoboticsError(
      "TEMPLATE_NOT_REGISTERED",
      `template ${intent.templateId} not registered — call registerBuiltinTemplates() first`,
    );
  }

  const params: WorkflowStep["params"] = { ...(template.steps[0]?.params ?? {}) };
  const assumptions = [...intent.assumptions];
  const distance = extractNumber(text);
  if (distance !== null) {
    const distanceParam = template.inputs.find((p) => p.name.endsWith("_m") || p.name.endsWith("_deg"));
    if (distanceParam) {
      const min = distanceParam.min ?? -Infinity;
      const max = distanceParam.max ?? Infinity;
      if (distance < min || distance > max) {
        return {
          source: text,
          interface: options.interface ?? "natural_language",
          templateId: template.id,
          steps: [],
          rejectedSteps: [
            {
              step: { id: "rejected-range", action: template.steps[0].action, params: { [distanceParam.name]: distance } },
              reason: `${distanceParam.name}=${distance} outside allowed range [${min}, ${max}].`,
            },
          ],
          assumptions,
          approved: false,
        };
      }
      params[distanceParam.name] = distance;
      assumptions.push(`Parsed "${distanceParam.name}=${distance}" from the command.`);
    }
  }

  const steps: WorkflowStep[] = [
    { id: "step-1", action: template.steps[0].action, params },
    { id: "step-2", action: "safety.verify_constraints", params: { templateId: template.id } },
    { id: "step-3", action: "execute.review_required", params: {} },
  ];

  return {
    source: text,
    interface: options.interface ?? "natural_language",
    templateId: template.id,
    steps,
    rejectedSteps: [],
    assumptions,
    approved: true,
  };
}
