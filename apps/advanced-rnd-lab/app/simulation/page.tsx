"use client";

import { useState } from "react";
import {
  defaultOrchestrator,
  pointMassModel,
  pendulumModel,
} from "@robotics/simulation-orchestrator";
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
      <h1>Simulation Workspace</h1>
      <p className="lead">
        Multi-engine orchestration: the router picks an adapter for the task and shows exactly
        why. Engines that are not wired in this environment refuse to run — they never
        fabricate output. Browser execution is soft real-time only; no hard real-time claims.
      </p>

      <div className="card" style={{ marginTop: "1.25rem" }}>
        <h3 style={{ marginTop: 0}}>Configure run</h3>
        <form
          className="inline"
          onSubmit={(e) => {
            e.preventDefault();
            void run();
          }}
        >
          <label>
            Model{" "}
            <select value={modelKey} onChange={(e) => setModelKey(e.target.value as ModelKey)}>
              <option value="pendulum">Simple pendulum (1 DoF)</option>
              <option value="point_mass">1-D point mass (2 N)</option>
            </select>
          </label>
          <label>
            Task{" "}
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
            Engine{" "}
            <select
              value={preferredEngine}
              onChange={(e) => setPreferredEngine(e.target.value as EngineId | "auto")}
            >
              <option value="auto">auto (router decides)</option>
              {engines.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.id}
                  {a.availability().status === "unavailable" ? " (unavailable)" : ""}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={running}>
            {running ? "Running…" : "Run simulation"}
          </button>
        </form>
        {error && (
          <div className="rejected" style={{ marginTop: "0.75rem" }}>
            <strong>Refused:</strong> {error}
          </div>
        )}
      </div>

      {result && (
        <>
          <div className="card" style={{ marginTop: "1rem" }}>
            <h3 style={{ marginTop: 0 }}>
              Result — engine <code>{result.result.engine}</code>
            </h3>
            <table>
              <tbody>
                <tr>
                  <th>Timing class</th>
                  <td>
                    <span className="badge warn">{result.result.timingClass}</span> (no hard
                    real-time guarantee)
                  </td>
                </tr>
                <tr>
                  <th>Signal origin</th>
                  <td>
                    <span className="badge">{result.result.origin}</span>
                  </td>
                </tr>
                <tr>
                  <th>Frames / dt</th>
                  <td>
                    {result.result.frames.length} × {result.result.dt}s ={" "}
                    {(result.result.frames.length * result.result.dt).toFixed(2)} s simulated
                  </td>
                </tr>
                <tr>
                  <th>Wall clock</th>
                  <td>{result.result.wallClockMs.toFixed(1)} ms</td>
                </tr>
                <tr>
                  <th>Final state</th>
                  <td>
                    {result.result.frames.length > 0
                      ? result.result.frames[result.result.frames.length - 1].state
                          .map((v, i) => `${v.toFixed(4)}`)
                          .join(", ")
                      : "(empty)"}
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
            <h3 style={{ marginTop: 0 }}>Engine selection trace</h3>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Engine</th>
                  <th>Score</th>
                  <th>Why</th>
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
        <h3 style={{ marginTop: 0 }}>Registered adapters</h3>
        <table>
          <thead>
            <tr>
              <th>Engine</th>
              <th>Status</th>
              <th>Timing</th>
              <th>Description</th>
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
                      <span className="badge ok">available</span>
                    ) : (
                      <span className="badge mute">unavailable</span>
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
