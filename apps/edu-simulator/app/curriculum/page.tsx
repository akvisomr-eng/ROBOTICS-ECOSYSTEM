import { listTemplates, registerBuiltinTemplates } from "@robotics/command-library";
import type { LearningLevel } from "@robotics/shared-types";

registerBuiltinTemplates();

const LEVEL_INFO: Record<string, { name: string; focus: string; outcomes: string[] }> = {
  L0: {
    name: "Introduction",
    focus: "What robots are, first motions, reading one sensor.",
    outcomes: ["Explain sensors vs actuators", "Move a robot forward safely", "Read a value with units"],
  },
  L1: {
    name: "Beginner",
    focus: "Parameters, angles, repeatable routines.",
    outcomes: ["Parameterise motion", "Rotate precisely", "Record simple telemetry"],
  },
  L2: {
    name: "Basic",
    focus: "Conditions, state machines, breadboard circuits.",
    outcomes: ["Branch on sensor input", "Wire a voltage divider", "Implement a state machine"],
  },
  L3: {
    name: "Intermediate",
    focus: "Control theory and closed loops.",
    outcomes: ["Tune a PID loop", "Explain overshoot and steady-state error", "Clamp outputs safely"],
  },
  L4: {
    name: "Advanced",
    focus: "ROS 2, navigation, middleware patterns.",
    outcomes: ["Structure nodes and topics", "Avoid obstacles reactively", "Inspect a ROS 2 graph"],
  },
  L5: {
    name: "Professional",
    focus: "Perception, SLAM, optimisation.",
    outcomes: ["Build an occupancy map", "Fuse sensor streams", "Evaluate localisation drift"],
  },
  L6: {
    name: "Expert",
    focus: "Industrial manipulation and motion planning.",
    outcomes: ["Plan pick-and-place cycles", "Respect torque and workspace limits", "Design a cell workflow"],
  },
  L7: {
    name: "Research",
    focus: "Reproducible experiments and benchmarking.",
    outcomes: ["Seed and hash experiment configs", "Train an RL policy", "Compare benchmark runs"],
  },
  L8: {
    name: "Frontier Research",
    focus: "VLA models, foundation models, sim-to-real.",
    outcomes: ["Evaluate a VLA checkpoint", "Design a sim-to-real protocol", "Document transfer gaps"],
  },
};

const ALL_LEVELS: LearningLevel[] = ["L0", "L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8"];

export default function CurriculumPage() {
  const templates = listTemplates();

  return (
    <>
      <h1>Curriculum</h1>
      <p className="lead">
        Nine levels, each with objectives, demonstrations, exercises, a graded project and a rubric.
        Templates below are the runnable workflow exercises currently published.
      </p>

      <table>
        <thead>
          <tr>
            <th>Level</th>
            <th>Name</th>
            <th>Focus</th>
            <th>Learning outcomes</th>
            <th>Published workflows</th>
          </tr>
        </thead>
        <tbody>
          {ALL_LEVELS.map((lv) => {
            const info = LEVEL_INFO[lv];
            const wfs = templates.filter((t) => t.level === lv);
            return (
              <tr key={lv}>
                <td>
                  <span className="badge">{lv}</span>
                </td>
                <td>
                  <strong>{info.name}</strong>
                </td>
                <td>{info.focus}</td>
                <td>
                  <ul style={{ margin: 0, paddingLeft: "1.1rem", fontSize: "0.85rem" }}>
                    {info.outcomes.map((o) => (
                      <li key={o}>{o}</li>
                    ))}
                  </ul>
                </td>
                <td>
                  {wfs.length === 0 ? (
                    <span className="badge warn">planned</span>
                  ) : (
                    <ul style={{ margin: 0, paddingLeft: "1.1rem", fontSize: "0.85rem" }}>
                      {wfs.map((t) => (
                        <li key={t.id}>{t.name}</li>
                      ))}
                    </ul>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
