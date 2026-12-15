"use client";

import { useState } from "react";
import {
  defaultOrchestrator,
  pointMassModel,
  pendulumModel,
} from "@robotics/simulation-orchestrator";
import { useI18n } from "@robotics/i18n/client";
import SimPanel from "../../components/SimPanel";
import type {
  EngineId,
  SimulationResult,
  SelectionReason,
  SimulationTaskKind,
} from "@robotics/simulation-orchestrator";

const TASK_KINDS: SimulationTaskKind[] = [
  "kinematics",
  "rigid_body_dynamics",
  "contact_rich",
  "sensor_ray_tracing",
  "control_loop",
  "learned_policy_rollout",
];

type ModelKey = "point_mass" | "pendulum";

export default function SimulationPage() {
  const { t } = useI18n();
  const [modelKey, setModelKey] = useState<ModelKey>("pendulum");
  const [taskKind, setTaskKind] = useState<SimulationTaskKind>("kinematics");
  const [preferredEngine, setPreferredEngine] = useState<EngineId | "auto">("auto");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ result: SimulationResult; selection: SelectionReason[] } | null>(
    null,
  );

  async function run() {
    setRunning(true);
    setError(null);
    setResult(null);
    try {
      const model = modelKey === "pendulum" ? pendulumModel() : pointMassModel(1, 2);
      const out = await defaultOrchestrator.run(
        model,
        { kind: taskKind, browserPreferred: true, deterministic: true },
        preferredEngine === "auto" ? { maxFrames: 200 } : { maxFrames: 200, engine: preferredEngine },
      );
      setResult(out);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false);
    }
  }

  const engines = defaultOrchestrator.list();

  return (
    <>
      <h1>{t("sim.title")}</h1>
      <p className="lead">{t("sim.lead")}</p>

      <SimPanel />

      <div className="card" style={{ marginTop: "1.25rem" }}>
        <h3 style={{ marginTop: 0 }}>{t("sim.configure")}</h3>
        <form
          className="inline"
          onSubmit={(e) => {
            e.preventDefault();
            void run();
          }}
        >
          <label>
            {t("sim.model")}{" "}
            <select value={modelKey} onChange={(e) => setModelKey(e.target.value as ModelKey)}>
              <option value="pendulum">{t("sim.pendulum")}</option>
              <option value="point_mass">{t("sim.pointMass")}</option>
            </select>
          </label>
          <label>
            {t("sim.task")}{" "}
            <select
              value={taskKind}
              onChange={(e) => setTaskKind(e.target.value as SimulationTaskKind)}
            >
              {TASK_KINDS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("sim.engine")}{" "}
            <select
              value={preferredEngine}
              onChange={(e) => setPreferredEngine(e.target.value as EngineId | "auto")}
            >
              <option value="auto">{t("sim.auto")}</option>
              {engines.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.id}
                  {a.availability().status === "unavailable" ? t("sim.unavailable") : ""}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={running}>
            {running ? t("sim.running") : t("sim.run")}
          </button>
        </form>
        {error && (
          <div className="rejected" style={{ marginTop: "0.75rem" }}>
            <strong>{t("sim.refused")}</strong> {error}
          </div>
        )}
      </div>

      {result && (
        <>
          <div className="card" style={{ marginTop: "1rem" }}>
            <h3 style={{ marginTop: 0 }}>
              {t("sim.resultTitle")} <code>{result.result.engine}</code>
            </h3>
            <table>
              <tbody>
                <tr>
                  <th>{t("sim.thTiming")}</th>
                  <td>
                    <span className="badge warn">{result.result.timingClass}</span>{" "}
                    {t("sim.noHardRt")}
                  </td>
                </tr>
                <tr>
                  <th>{t("sim.thOrigin")}</th>
                  <td>
                    <span className="badge">{result.result.origin}</span>
                  </td>
                </tr>
                <tr>
                  <th>{t("sim.thFrames")}</th>
                  <td>
                    {result.result.frames.length} × {result.result.dt}s ={" "}
                    {(result.result.frames.length * result.result.dt).toFixed(2)} {t("sim.simulated")}
                  </td>
                </tr>
                <tr>
                  <th>{t("sim.thWallClock")}</th>
                  <td>{result.result.wallClockMs.toFixed(1)} ms</td>
                </tr>
                <tr>
                  <th>{t("sim.thFinalState")}</th>
                  <td>
                    {result.result.frames.length > 0
                      ? result.result.frames[result.result.frames.length - 1].state
                          .map((v, i) => `${v.toFixed(4)}`)
                          .join(", ")
                      : t("sim.empty")}
                  </td>
                </tr>
              </tbody>
            </table>
            <ul className="assumption-list">
              {result.result.notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </div>

          <div className="card" style={{ marginTop: "1rem" }}>
            <h3 style={{ marginTop: 0 }}>{t("sim.traceTitle")}</h3>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Engine</th>
                  <th>{t("sim.thScore")}</th>
                  <th>{t("sim.thWhy")}</th>
                </tr>
              </thead>
              <tbody>
                {result.selection.map((s, i) => (
                  <tr key={s.engine}>
                    <td>{i + 1}</td>
                    <td>
                      <code>{s.engine}</code>
                    </td>
                    <td>{s.score}</td>
                    <td style={{ fontSize: "0.8rem" }}>{s.factors.join(" · ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="card" style={{ marginTop: "1rem" }}>
        <h3 style={{ marginTop: 0 }}>{t("sim.adaptersTitle")}</h3>
        <table>
          <thead>
            <tr>
              <th>Engine</th>
              <th>{t("sim.thStatus")}</th>
              <th>{t("sim.thTimingCol")}</th>
              <th>{t("sim.thDescription")}</th>
            </tr>
          </thead>
          <tbody>
            {engines.map((a) => {
              const avail = a.availability();
              return (
                <tr key={a.id}>
                  <td>
                    <strong>{a.name}</strong>
                  </td>
                  <td>
                    {avail.status === "available" ? (
                      <span className="badge ok">{t("sim.available")}</span>
                    ) : (
                      <span className="badge mute">{t("sim.unavailableStatus")}</span>
                    )}
                  </td>
                  <td>
                    <span className="badge">{a.timingClass}</span>
                  </td>
                  <td style={{ fontSize: "0.82rem" }}>
                    {avail.status === "available" ? avail.detail : avail.reason}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
