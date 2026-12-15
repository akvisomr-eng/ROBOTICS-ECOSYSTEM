import Link from "next/link";
import { listTemplates, registerBuiltinTemplates } from "@robotics/command-library";
import { buildSeedCatalog } from "@robotics/parts-catalog";

registerBuiltinTemplates();

const LEVELS = [
  { id: "L0", name: "Introduction", desc: "First commands, sensors and motion concepts." },
  { id: "L1", name: "Beginner", desc: "Parameterised commands, loops and basic logic." },
  { id: "L2", name: "Basic", desc: "Conditions, state machines, simple circuits." },
  { id: "L3", name: "Intermediate", desc: "Control systems, PID, closed-loop feedback." },
  { id: "L4", name: "Advanced", desc: "ROS 2 fundamentals, navigation, middleware." },
  { id: "L5", name: "Professional", desc: "Perception, SLAM, optimisation." },
  { id: "L6", name: "Expert", desc: "Industrial-grade manipulation and planning." },
  { id: "L7", name: "Research", desc: "Reproducible experiments, RL, benchmarking." },
  { id: "L8", name: "Frontier Research", desc: "VLA, foundation models, sim-to-real." },
];

export default function DashboardPage() {
  const catalog = buildSeedCatalog();
  const templates = listTemplates();

  return (
    <>
      <h1>Student Dashboard</h1>
      <p className="lead">
        Progress through nine levels from first command to frontier robotics research. Every level
        ends in a graded project with a rubric.
      </p>

      <div className="grid">
        <div className="card">
          <span className="badge">{templates.length} workflows</span>
          <h3>Command templates ready</h3>
          <p>L0–L8 workflow templates with safety constraints and test cases.</p>
        </div>
        <div className="card">
          <span className="badge">{catalog.size()} parts</span>
          <h3>Parts universe</h3>
          <p>Components with datasheet provenance — verified vs estimated is always labelled.</p>
        </div>
        <div className="card">
          <span className="badge ok">safety gated</span>
          <h3>Safe by default</h3>
          <p>Natural-language commands compile to inspectable workflows; safety bypass is refused.</p>
        </div>
      </div>

      <h2 style={{ marginTop: "2rem", fontSize: "1.15rem" }}>Learning levels</h2>
      <div className="grid">
        {LEVELS.map((l) => (
          <div className="card" key={l.id}>
            <span className="badge">{l.id}</span>
            <h3>{l.name}</h3>
            <p>{l.desc}</p>
          </div>
        ))}
      </div>

      <p style={{ marginTop: "1.5rem" }}>
        Start in the <Link href="/curriculum">Curriculum</Link>, experiment in the{" "}
        <Link href="/parts">Parts Lab</Link>, or write your first command in the{" "}
        <Link href="/commands">Command Lab</Link>.
      </p>
    </>
  );
}
