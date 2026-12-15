"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  facesForModel,
  project,
  sortFaces,
  initialState,
  nextReading,
  diagnoseFault,
  FAULT_IDS,
  FAULT_LABELS,
  REFERENCE_ASSEMBLY_3D,
  type FaultId,
  type SimReading,
} from "@robotics/lab-sim";
import { buildSeedCatalog } from "@robotics/parts-catalog";
import { validateAssembly, generateBom } from "@robotics/robot-builder";
import { useI18n } from "@robotics/i18n/client";
import { referenceAssembly, referenceWorkflow } from "../lib/reference-assembly";

const CANVAS = { width: 640, height: 460 };
const UNIT_ZOOM = 46;

// ---------------------------------------------------------------------------
// 3D wireframe (SVG, painter-sorted, browser-local projection)
// ---------------------------------------------------------------------------

function Wireframe({
  yaw,
  zoom,
}: {
  yaw: number;
  zoom: number;
}) {
  const faces = useMemo(
    () => sortFaces(facesForModel(REFERENCE_ASSEMBLY_3D, yaw)),
    [yaw],
  );

  const labels = useMemo(() => {
    const boxes = REFERENCE_ASSEMBLY_3D.boxes
      .map((b) => {
        const p = project(
          // reuse the same transform for the label anchor
          (() => {
            const c = b.center;
            const yawC = Math.cos(yaw);
            const yawS = Math.sin(yaw);
            const rx = c.x * yawC + c.z * yawS;
            const rz = -c.x * yawS + c.z * yawC;
            const pitch = (22 * Math.PI) / 180;
            const cP = Math.cos(pitch);
            const sP = Math.sin(pitch);
            const ry = c.y * cP - rz * sP;
            const rz2 = c.y * sP + rz * cP;
            return { x: rx, y: ry, z: rz2 };
          })(),
          CANVAS,
          zoom,
        );
        return { id: b.id, label: b.label, x: p.x, y: p.y, depth: p.depth, color: b.color };
      })
      .sort((a, b) => b.depth - a.depth);
    return boxes;
  }, [yaw, zoom]);

  return (
    <svg
      viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`}
      role="img"
      aria-label="Reference build wireframe"
      style={{ width: "100%", height: "auto", display: "block" }}
    >
      <rect width={CANVAS.width} height={CANVAS.height} rx="12" fill="#0b1424" />
      {faces.map((f) => (
        <polygon
          key={f.id}
          points={f.points
            .map((p) => {
              const proj = project(p, CANVAS, zoom);
              return `${proj.x.toFixed(1)},${proj.y.toFixed(1)}`;
            })
            .join(" ")}
          fill={REFERENCE_ASSEMBLY_3D.boxes.find((b) => b.id === f.boxId)?.color ?? "#94a3b8"}
          fillOpacity={Math.max(0.14, f.shade * 0.42)}
          stroke={REFERENCE_ASSEMBLY_3D.boxes.find((b) => b.id === f.boxId)?.color ?? "#94a3b8"}
          strokeWidth="1.4"
          strokeOpacity={Math.max(0.25, f.shade)}
        />
      ))}
      {labels.map((l) => (
        <text
          key={l.id}
          x={l.x}
          y={l.y}
          textAnchor="middle"
          fontSize="11"
          fill={l.color}
          fontFamily="ui-monospace, monospace"
          style={{ pointerEvents: "none" }}
        >
          {l.label}
        </text>
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Electrical measurements (simulated stream)
// ---------------------------------------------------------------------------

const FAULT_OPTIONS: FaultId[] = [
  "none",
  "overcurrent",
  "short-battery",
  "stalled-motor",
  "overheating",
];

function ElectricalCard() {
  const { t, locale } = useI18n();
  const [running, setRunning] = useState(false);
  const [fault, setFault] = useState<FaultId>("none");
  const [drill, setDrill] = useState(false);
  const [hiddenFault, setHiddenFault] = useState<FaultId>("overcurrent");
  const [picked, setPicked] = useState<FaultId | null>(null);
  const [frame, setFrame] = useState<SimReading>(() => {
    const { frame } = nextReading(initialState(), "none", 0, () => 0.5);
    return frame;
  });
  const stateRef = useRef(initialState());
  const [history, setHistory] = useState<SimReading[]>([]);
  const [resetKey, setResetKey] = useState(0);

  const activeFault: FaultId = drill ? hiddenFault : fault;

  useEffect(() => {
    stateRef.current = initialState();
    setHistory([]);
    setFrame(nextReading(initialState(), drill ? hiddenFault : "none", 0, () => 0.5).frame);
    setPicked(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, drill]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const next = nextReading(stateRef.current, activeFault, 0.5);
      stateRef.current = next.state;
      setFrame(next.frame);
      setHistory((h) => [...h.slice(-39), next.frame]);
    }, 500);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, activeFault]);

  // drill: when drill is toggled on, hide a fault; when off→on we re-roll
  useEffect(() => {
    if (drill) {
      const hidden = FAULT_OPTIONS.filter((f) => f !== "none");
      setHiddenFault(hidden[Math.floor(Math.random() * hidden.length)]);
      setPicked(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drill]);

  const graded = picked !== null;
  const correct = picked === activeFault;
  const diagnosis = graded ? diagnoseFault(frame, picked) : null;

  const fmt = (v: number, digits = 2) => v.toFixed(digits);
  const fmtsoc = (v: number) => Math.round(v);

  const currentTrend = history.length
    ? history.map((f) => f.motorCurrent)
    : [];
  const sparkline = useMemo(() => {
    if (currentTrend.length < 2) return null;
    const max = Math.max(...currentTrend, 0.1);
    const min = Math.min(...currentTrend);
    const span = Math.max(0.1, max - min);
    const W = 380;
    const H = 56;
    const pts = currentTrend
      .map((v, i) => {
        const x = (i / (currentTrend.length - 1)) * W;
        const y = H - ((v - min) / span) * H;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
    return { pts, min, max };
  }, [currentTrend]);

  return (
    <div className="card" style={{ marginTop: "1rem" }}>
      <h3 style={{ marginTop: 0 }}>{t("elec.title")}</h3>
      <p className="muted">{t("elec.lead")}</p>

      {/* controls */}
      <div className="inline" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
        <button type="button" onClick={() => setRunning((v) => !v)}>
          {running ? t("elec.pause") : t("elec.start")}
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setPicked(null);
            stateRef.current = initialState();
            setHistory([]);
            setFrame(nextReading(initialState(), activeFault, 0, () => 0.5).frame);
            setResetKey((k) => k + 1);
          }}
        >
          {t("elec.reset")}
        </button>
        <label style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
          <input
            type="checkbox"
            checked={drill}
            onChange={(e) => setDrill(e.target.checked)}
          />
          {t("elec.drill")}
        </label>
      </div>

      {drill && (
        <div className="muted" style={{ marginTop: "0.5rem", fontSize: "0.82rem" }}>
          {t("elec.drillHint")}
        </div>
      )}

      {/* gauges */}
      <div className="grid" style={{ marginTop: "0.75rem" }}>
        <div className="card" style={{ padding: "0.65rem" }}>
          <span className="muted">{t("elec.thVoltage")}</span>
          <div style={{ fontSize: "1.35rem", fontWeight: 700 }}>{fmt(frame.busVoltage)} V</div>
        </div>
        <div className="card" style={{ padding: "0.65rem" }}>
          <span className="muted">{t("elec.thCurrent")}</span>
          <div style={{ fontSize: "1.35rem", fontWeight: 700 }}>{fmt(frame.motorCurrent, 2)} A</div>
        </div>
        <div className="card" style={{ padding: "0.65rem" }}>
          <span className="muted">{t("elec.thTorque")}</span>
          <div style={{ fontSize: "1.35rem", fontWeight: 700 }}>{fmt(frame.torque, 3)} N·m</div>
        </div>
        <div className="card" style={{ padding: "0.65rem" }}>
          <span className="muted">{t("elec.thTemp")}</span>
          <div style={{ fontSize: "1.35rem", fontWeight: 700 }}>{fmt(frame.temperature, 1)} °C</div>
        </div>
        <div className="card" style={{ padding: "0.65rem" }}>
          <span className="muted">{t("elec.thSoc")}</span>
          <div style={{ fontSize: "1.35rem", fontWeight: 700 }}>{fmtsoc(frame.batterySoc)} %</div>
        </div>
        <div className="card" style={{ padding: "0.65rem" }}>
          <span className="muted">{t("elec.thPower")}</span>
          <div style={{ fontSize: "1.35rem", fontWeight: 700 }}>{fmt(frame.power, 1)} W</div>
        </div>
      </div>

      {/* status + trend */}
      <div className="inline" style={{ marginTop: "0.75rem", gap: "0.75rem", alignItems: "center" }}>
        <span
          className={
            "badge " +
            (frame.status === "ok" ? "ok" : frame.status === "warning" ? "warn" : "err")
          }
        >
          {frame.status === "ok"
            ? t("elec.status.ok")
            : frame.status === "warning"
              ? t("elec.status.warning")
              : t("elec.status.fault")}
        </span>
        <span className="muted" style={{ fontSize: "0.82rem" }}>
          {t("elec.time")} {fmt(frame.t, 1)}s · {t("elec.frame")} {history.length}/40
        </span>
      </div>

      {sparkline && (
        <svg viewBox="0 0 380 56" style={{ width: "100%", height: "auto", marginTop: "0.5rem" }}>
          <polyline
            points={sparkline.pts}
            fill="none"
            stroke="#2dd4bf"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <text x="0" y="10" fontSize="9" fill="#94a3b8" fontFamily="monospace">
            {t("elec.trend")} · {sparkline.max.toFixed(2)} / {sparkline.min.toFixed(2)} A
          </text>
        </svg>
      )}

      {/* fault injector */}
      {!drill ? (
        <div style={{ marginTop: "0.75rem" }}>
          <div className="muted" style={{ fontSize: "0.8rem", marginBottom: "0.4rem" }}>
            <strong>{t("elec.injector")}</strong> — {t("elec.injectorHint")}
          </div>
          <div className="inline" style={{ flexWrap: "wrap", gap: "0.4rem" }}>
            {FAULT_OPTIONS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => {
                  setFault(f);
                  setPicked(null);
                }}
                aria-pressed={fault === f}
                style={{
                  fontSize: "0.78rem",
                  background: fault === f ? "#2dd4bf" : "transparent",
                  color: fault === f ? "#0f172a" : "#e2e8f0",
                  border: `1px solid ${fault === f ? "#2dd4bf" : "#243352"}`,
                }}
              >
                {t(`elec.fault.${f}`)}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ marginTop: "0.75rem" }}>
          <div className="muted" style={{ fontSize: "0.8rem", marginBottom: "0.4rem" }}>
            <strong>{t("elec.drillPick")}</strong>
          </div>
          <div className="inline" style={{ flexWrap: "wrap", gap: "0.4rem" }}>
            {FAULT_OPTIONS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setPicked(f)}
                disabled={graded}
                style={{
                  fontSize: "0.78rem",
                  opacity: graded ? (correct && picked === f ? 1 : 0.55) : 1,
                  background: correct && picked === f ? "#22c55e" : "transparent",
                  color: correct && picked === f ? "#0f172a" : "#e2e8f0",
                  border: `1px solid ${correct && picked === f ? "#22c55e" : "#243352"}`,
                }}
              >
                {t(`elec.fault.${f}`)}
              </button>
            ))}
          </div>
          {graded && diagnosis && (
            <div className="muted" style={{ marginTop: "0.5rem", fontSize: "0.85rem" }}>
              <strong style={{ color: correct ? "#22c55e" : "#f87171" }}>
                {correct ? t("elec.drillCorrect", { fault: t(`elec.fault.${activeFault}`) }) : t("elec.drillWrong", { fault: t(`elec.fault.${activeFault}`) })}
              </strong>
              <div style={{ marginTop: "0.25rem" }}>{diagnosis.explanation}</div>
              <button
                type="button"
                onClick={() => {
                  setPicked(null);
                  const hidden = FAULT_OPTIONS.filter((f) => f !== "none");
                  setHiddenFault(hidden[Math.floor(Math.random() * hidden.length)]);
                  setRunning(false);
                  setHistory([]);
                  stateRef.current = initialState();
                }}
                style={{ marginTop: "0.5rem" }}
              >
                {t("elec.drillAgain")}
              </button>
            </div>
          )}
        </div>
      )}

      <div className="muted" style={{ marginTop: "0.75rem", fontSize: "0.72rem" }}>
        {t("elec.note")}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------

export default function SimPanel() {
  const { t } = useI18n();
  const [yaw, setYaw] = useState(0.6);
  const [zoom, setZoom] = useState(UNIT_ZOOM);
  const [auto, setAuto] = useState(false);
  const [resetKey3d, setResetKey3d] = useState(0);
  const invRef = useRef<number | null>(null);

  // auto-rotate loop
  useEffect(() => {
    if (!auto) return;
    let frame = 0;
    const id = window.setInterval(() => {
      frame += 1;
      setYaw((y) => y + 0.012);
    }, 40);
    return () => window.clearInterval(id);
  }, [auto]);

  useEffect(() => {
    invRef.current = null;
  }, [resetKey3d]);

  const catalog = buildSeedCatalog();
  const assembly = referenceAssembly();
  const validation = validateAssembly(assembly, catalog);
  const bom = generateBom(assembly, catalog);
  const workflow = referenceWorkflow();

  const partOf = (instanceId: string) => {
    const c = assembly.components.find((x) => x.instanceId === instanceId);
    if (!c) return null;
    const comp = catalog.get(c.componentId);
    return { c, comp };
  };

  return (
    <section aria-label="3D simulation lab">
      <h2 style={{ marginTop: "2rem", marginBottom: "0.25rem", fontSize: "1.25rem" }}>
        {t("sim3d.title")}
      </h2>
      <p className="lead" style={{ marginTop: 0 }}>
        {t("sim3d.lead")}
      </p>

      {/* 3D wireframe + controls */}
      <div className="grid">
        <div className="card" style={{ gridColumn: "span 2" }}>
          <div className="inline" style={{ justifyContent: "space-between" }}>
            <h3 style={{ marginTop: 0 }}>{t("sim3d.wireframe")}</h3>
            <button type="button" onClick={() => setAuto((v) => !v)}>
              {auto ? t("sim3d.stop") : t("sim3d.autoRotate")}
            </button>
          </div>
          <Wireframe yaw={yaw} zoom={zoom} />
          <div className="inline" style={{ flexWrap: "wrap", gap: "0.85rem", marginTop: "0.5rem" }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
              {t("sim3d.yaw")}
              <input
                type="range"
                min={-180}
                max={180}
                value={Math.round(yaw * 57.2958)}
                onChange={(e) => {
                  setAuto(false);
                  setYaw((Number(e.target.value) * Math.PI) / 180);
                }}
              />
            </label>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
              {t("sim3d.zoom")}
              <input
                type="range"
                min={26}
                max={80}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
              />
            </label>
            <button type="button" onClick={() => { setAuto(false); setYaw(0.6); setZoom(UNIT_ZOOM); setResetKey3d((k) => k + 1); }}>
              {t("elec.reset")}
            </button>
          </div>
          <p className="muted" style={{ fontSize: "0.75rem", marginBottom: 0 }}>
            {t("sim3d.wireframeNote")}
          </p>
        </div>

        {/* equipment data */}
        <div className="card" style={{ gridColumn: "span 2" }}>
          <h3 style={{ marginTop: 0 }}>{t("equip.title")}</h3>
          <p className="muted" style={{ marginBottom: "0.5rem" }}>
            {t("equip.lead")}
          </p>
          <table>
            <thead>
              <tr>
                <th>{t("equip.thInstance")}</th>
                <th>{t("equip.thPart")}</th>
                <th>{t("equip.thProv")}</th>
                <th>{t("equip.thPrice")}</th>
              </tr>
            </thead>
            <tbody>
              {assembly.components.map((c) => {
                const comp = catalog.get(c.componentId);
                return (
                  <tr key={c.instanceId}>
                    <td><code>{c.instanceId}</code></td>
                    <td>{comp?.name ?? c.componentId}</td>
                    <td style={{ fontSize: "0.78rem" }}>
                      {comp ? comp.provenance.availability : "—"}
                    </td>
                    <td>
                      {comp?.metadata.priceIndicative
                        ? `${comp.metadata.priceIndicative.amount.toFixed(2)} ${comp.metadata.priceIndicative.currency}`
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div style={{ marginTop: "0.75rem" }}>
            <h4 style={{ marginTop: "0.5rem" }}>{t("equip.netsTitle")}</h4>
            <table>
              <thead>
                <tr>
                  <th>{t("equip.thNet")}</th>
                  <th>{t("equip.thVoltage")}</th>
                  <th>{t("equip.thMembers")}</th>
                </tr>
              </thead>
              <tbody>
                {assembly.nets.map((n) => (
                  <tr key={n.id}>
                    <td><code>{n.name}</code></td>
                    <td>{n.nominalVoltageV == null ? "—" : `${n.nominalVoltageV.toFixed(1)} V`}</td>
                    <td style={{ fontSize: "0.78rem" }}>{n.memberInstanceIds.join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="muted" style={{ fontSize: "0.8rem" }}>
              {t("assembly.total")}{" "}
              {bom.totalPrice
                ? `${bom.totalPrice.amount.toFixed(2)} ${bom.totalPrice.currency}`
                : t("assembly.notAvailable")}
              {" · "}
              {validation.valid ? t("assembly.valid") : t("assembly.invalid")}
            </p>
          </div>
        </div>

        {/* workflow */}
        <div className="card">
          <h3 style={{ marginTop: 0 }}>{t("wf.title")}</h3>
          <p className="muted">{t("wf.lead")}</p>
          <ol style={{ paddingLeft: "1.2rem" }}>
            {workflow.map((stage, i) => (
              <li key={stage.title} style={{ marginBottom: "0.55rem" }}>
                <strong>{i + 1}. {t(`wf.stage`)} {i + 1} — {stage.title.split("— ")[1] ?? stage.title}</strong>
                <div className="muted" style={{ fontSize: "0.82rem" }}>{stage.detail}</div>
                <div className="muted" style={{ fontSize: "0.75rem" }}>
                  <code>{stage.ids.join(" · ")}</code>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* electrical measurements */}
      <ElectricalCard />

      <div className="muted" style={{ marginTop: "0.75rem", fontSize: "0.8rem" }}>
        {t("sim3d.note")}
      </div>
    </section>
  );
}
