import Link from "next/link";
import { buildSeedCatalog } from "@robotics/parts-catalog";

const MODULES = [
  {
    href: "/compatibility",
    title: "Compatibility Engine",
    desc: "Traceable rule-based checks: voltage windows, current budgets, logic levels, protocols, torque margin, provenance.",
    status: "tested",
  },
  {
    href: "/assembly",
    title: "Assembly & BOM",
    desc: "Assembly validation (dangling joints/nets, floating parts) and procurement BOM derived strictly from assembly data.",
    status: "tested",
  },
  {
    href: "/simulation",
    title: "Simulation Orchestration",
    desc: "Multi-engine adapters (MuJoCo, Gazebo, Isaac, Drake, Rapier) with task-based engine selection and honest availability.",
    status: "tested",
  },
  {
    href: "/copilot",
    title: "AI Engineering Copilot",
    desc: "8-mode explainable copilot: engine-backed answers, provenance-tagged knowledge, permission-gated plan-only autonomous mode.",
    status: "tested",
  },
  {
    href: "#",
    title: "Real-Time Laboratory",
    desc: "Virtual/physical/hybrid instrument modes with provenance-tagged readings and recording.",
    status: "planned",
  },
  {
    href: "#",
    title: "CAD & Electronics",
    desc: "Parametric CAD, circuit design, PCB integration and manufacturing preparation workflows.",
    status: "planned",
  },
  {
    href: "#",
    title: "Research Workflows",
    desc: "Reproducible experiments, seeded runs, benchmark comparison and technical reports.",
    status: "planned",
  },
];

export default function WorkspacePage() {
  const catalog = buildSeedCatalog();

  return (
    <>
      <h1>Engineering Workspace</h1>
      <p className="lead">
        Professional workspace for engineers and researchers. Honest status per module:{" "}
        <span className="badge ok">tested</span> modules have automated acceptance tests;{" "}
        <span className="badge mute">planned</span> modules are not yet implemented.
      </p>

      <div className="grid">
        {MODULES.map((m) => (
          <div className="card" key={m.title}>
            <span className={"badge " + (m.status === "tested" ? "ok" : "mute")}>{m.status}</span>
            <h3>
              {m.href !== "#" ? (
                <Link href={m.href} style={{ color: "#5eead4", textDecoration: "none" }}>
                  {m.title}
                </Link>
              ) : (
                m.title
              )}
            </h3>
            <p>{m.desc}</p>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginTop: "1.5rem" }}>
        <span className="badge">{catalog.size()} components</span>
        <h3>Global Parts Universe — seed</h3>
        <p className="muted" style={{ marginTop: "0.5rem" }}>
          Seed catalog includes ESP32-WROOM-32, NEMA 17 steppers, MG996R servo, TB6600/TB6612
          drivers, 608ZZ bearings, 3S LiPo, VL53L0X, MPU-6050, Raspberry Pi 5 — each with
          provenance labels (manufacturer / distributor / community / estimated / unknown).
          Datasheet ingestion, distributor connectors and User Component Studio arrive with Parts
          Universe phases 2–3.
        </p>
      </div>
    </>
  );
}
