"use client";

import dynamic from "next/dynamic";
import { useMemo, useRef, useState } from "react";
import type { Component, PartCategory } from "@robotics/shared-types";
import { buildSeedCatalog } from "@robotics/parts-catalog";
import {
  bomToCsv,
  buildStudioAssembly,
  generateBom,
  studioSlotForCategory,
  validateAssembly,
  type StudioSlot,
} from "@robotics/robot-builder";
import {
  schematicBoxesForAssembly,
  type Box,
  type SchematicPlacement,
} from "@robotics/lab-sim";
import {
  boardsWithScriptSupport,
  generateAssemblyScript,
  type AssemblyScriptDraft,
} from "@robotics/board-scripts";
import { compileNaturalLanguage, registerBuiltinTemplates } from "@robotics/command-library";
import { useI18n } from "@robotics/i18n/client";

const PhotoSimView = dynamic(() => import("../../../components/PhotoSimView"), {
  ssr: false,
  loading: () => <div className="studio-fallback">Loading client-side schematic render…</div>,
});

const catalog = buildSeedCatalog();
const SLOT_ORDER: StudioSlot[] = ["board", "driver", "motor", "sensor", "power", "mobility", "chassis", "other"];
const IMAGE_BY_PART: Record<string, string> = {
  "rc:comp:esp32-wroom-32": "/parts/esp32-wroom-32.png",
  "rc:comp:raspberry-pi-5": "/parts/raspberry-pi-5.png",
  "rc:comp:raspberry-pi-pico-w": "/parts/raspberry-pi-pico-w.png",
  "rc:comp:arduino-uno-r3": "/parts/arduino-uno-r3.png",
  "rc:comp:tb6612fng": "/parts/tb6612fng-driver.png",
  "rc:comp:nema17-42bygh": "/parts/nema17-42bygh.png",
  "rc:comp:vl53l0x-tof": "/parts/vl53l0x-tof.png",
  "rc:comp:lipo-3s-5200": "/parts/lipo-3s-5200.png",
  "rc:comp:mpu6050-imu": "/parts/mpu6050-imu.png",
};

function slotText(t: (key: string) => string, slot: StudioSlot) {
  return t(`studio.slot.${slot}`);
}
function prettyCategory(category: PartCategory) {
  return category.replaceAll("_", " ");
}
function safeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export default function AssemblyStudioPage() {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<PartCategory | "all">("all");
  const [placements, setPlacements] = useState<Array<{ instanceId: string; componentId: string }>>([]);
  const [intent, setIntent] = useState("");
  const [draft, setDraft] = useState<AssemblyScriptDraft | null>(null);
  const [compileNotice, setCompileNotice] = useState("");
  const [chosenBoardId, setChosenBoardId] = useState("");
  const placementSerial = useRef(0);
  const [dragTarget, setDragTarget] = useState<StudioSlot | null>(null);
  const [webglFailure, setWebglFailure] = useState(false);
  const [simRunning, setSimRunning] = useState(false);
  const [simMessage, setSimMessage] = useState("");
  const [clawValue, setClawValue] = useState(50);
  const [overviewOpen, setOverviewOpen] = useState(true);
  const supportedBoards = useMemo(() => boardsWithScriptSupport(catalog), []);

  const allParts = useMemo(() => catalog.search().sort((a, b) => a.name.localeCompare(b.name)), []);
  const categories = useMemo(() => [...new Set(allParts.map((p) => p.metadata.category))].sort(), [allParts]);
  const parts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allParts.filter((p) => {
      if (category !== "all" && p.metadata.category !== category) return false;
      if (!q) return true;
      return `${p.name} ${p.metadata.manufacturer} ${p.metadata.manufacturerPartNumber} ${p.metadata.subcategory ?? ""}`.toLowerCase().includes(q);
    });
  }, [allParts, category, query]);
  const partById = useMemo(() => new Map(allParts.map((p) => [p.id, p])), [allParts]);
  const boardPlacement = placements.find((p) => {
    const component = partById.get(p.componentId);
    return component && studioSlotForCategory(component.metadata.category) === "board";
  });
  const placedBoardIds = placements.filter((p) => supportedBoards.some((board) => board.id === p.componentId)).map((p) => p.componentId);
  const selectedBoard = placedBoardIds.includes(chosenBoardId) ? chosenBoardId : (boardPlacement?.componentId ?? "");
  const assembly = useMemo(() => buildStudioAssembly({ placements, catalog }), [placements]);
  const validation = useMemo(() => validateAssembly(assembly, catalog), [assembly]);
  const bom = useMemo(() => generateBom(assembly, catalog), [assembly]);
  const schematic = useMemo(() => {
    const items: SchematicPlacement[] = placements.flatMap((p) => {
      const part = partById.get(p.componentId);
      if (!part) return [];
      return [{ slot: studioSlotForCategory(part.metadata.category), label: part.name }];
    });
    return schematicBoxesForAssembly(items).model.boxes as Box[];
  }, [placements, partById]);

  const addPart = (part: Component) => {
    placementSerial.current += 1;
    const instanceId = `studio-${part.id.replace(/[^a-zA-Z0-9]/g, "-")}-${placementSerial.current}`;
    setPlacements((current) => [...current, { instanceId, componentId: part.id }]);
    if (studioSlotForCategory(part.metadata.category) === "board" && !chosenBoardId) setChosenBoardId(part.id);
    setDraft(null);
    setCompileNotice("");
  };
  const removePart = (instanceId: string) => {
    const removed = placements.find((p) => p.instanceId === instanceId);
    setPlacements((current) => current.filter((p) => p.instanceId !== instanceId));
    if (removed?.componentId === chosenBoardId) setChosenBoardId("");
    setDraft(null);
    setCompileNotice("");
  };
  const handleDrop = (slot: StudioSlot, event: React.DragEvent) => {
    event.preventDefault();
    setDragTarget(null);
    const id = event.dataTransfer.getData("text/plain");
    const part = partById.get(id);
    if (part && studioSlotForCategory(part.metadata.category) === slot) addPart(part);
  };
  const generateScript = () => {
    if (!selectedBoard || !intent.trim()) return;
    try {
      registerBuiltinTemplates();
      let compiled: ReturnType<typeof compileNaturalLanguage> | null = null;
      let notice = "";
      try {
        compiled = compileNaturalLanguage(intent.trim());
        if (!compiled.approved) {
          setDraft(null);
          setCompileNotice(compiled.rejectedSteps.map((step) => step.reason).join(" "));
          return;
        }
      } catch (error) {
        // Unknown free text remains a visible intent comment, but isn't falsely
        // presented as a structured or executable command.
        notice = error instanceof Error ? error.message : "No command template matched.";
      }
      const result = generateAssemblyScript({
        boardId: selectedBoard,
        parts: placements,
        intentText: intent.trim(),
        compiled: compiled ? {
          templateId: compiled.templateId,
          steps: compiled.steps.map((step) => ({ action: step.action, params: step.params })),
          assumptions: compiled.assumptions,
          approved: compiled.approved,
        } : null,
        assembly,
      }, catalog);
      setDraft(result);
      setCompileNotice(notice);
    } catch (error) {
      setDraft(null);
      setCompileNotice(error instanceof Error ? error.message : "Unable to generate a draft.");
    }
  };
  const downloadScript = () => {
    if (!draft) return;
    const blob = new Blob([draft.code], { type: "text/plain;charset=utf-8" });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = safeFileName(draft.fileName);
    anchor.click();
    URL.revokeObjectURL(href);
  };
  const downloadBom = () => {
    const blob = new Blob([bomToCsv(bom)], { type: "text/csv;charset=utf-8" });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = "assembly-studio-bom.csv";
    anchor.click();
    URL.revokeObjectURL(href);
  };
  const statCount = (slot: StudioSlot) => placements.filter((p) => {
    const component = partById.get(p.componentId);
    return component && studioSlotForCategory(component.metadata.category) === slot;
  }).length;

  return (
    <section className="rnd-page">
      <header className="rnd-page-header">
        <div>
          <div className="eyebrow">R&amp;D LAB / BUILD TOOLS</div>
          <h1>{t("studio.title")}</h1>
          <p className="lead">{t("studio.lead")}</p>
        </div>
        <span className="badge">DETERMINISTIC · NO LLM</span>
      </header>

      <section className="studio-overview" aria-labelledby="studio-overview-title">
        <button className="studio-overview-toggle" type="button" aria-expanded={overviewOpen} onClick={() => setOverviewOpen((open) => !open)}>
          <span><span className="eyebrow">BACKGROUND / R&amp;D WORKFLOW</span><strong id="studio-overview-title">{t("studio.overview.title")}</strong></span>
          <span aria-hidden="true">{overviewOpen ? "−" : "+"}</span>
        </button>
        {overviewOpen && <div className="studio-overview-body">
          <p>{t("studio.overview.intro")}</p>
          <div className="studio-overview-grid">
            <article><b>{t("studio.overview.designTitle")}</b><span>{t("studio.overview.design")}</span></article>
            <article><b>{t("studio.overview.simTitle")}</b><span>{t("studio.overview.sim")}</span></article>
            <article><b>{t("studio.overview.codeTitle")}</b><span>{t("studio.overview.code")}</span></article>
            <article><b>{t("studio.overview.offlineTitle")}</b><span>{t("studio.overview.offline")}</span></article>
          </div>
          <p className="studio-caveat">{t("studio.overview.caveat")}</p>
        </div>}
      </section>

      <section className="studio-bench" aria-label={t("studio.bench.title")}>
        <div className="studio-bench-toolbar">
          <div><span className="eyebrow">VIRTUAL ROBOTICS BENCH</span><h2>{t("studio.bench.title")}</h2></div>
          <div className="studio-bench-status"><span className={simRunning ? "studio-led studio-led-on" : "studio-led"} />{simRunning ? t("studio.bench.simRunning") : t("studio.bench.simIdle")}<span className="studio-real-offline">{t("studio.bench.realOffline")}</span></div>
        </div>
        <div className="studio-bench-grid">
          <aside className="studio-bench-console">
            <div className="studio-console-section studio-explorer"><h3>{t("studio.bench.explorer")}</h3>
              <div className="studio-tree-row studio-tree-root">▾ <span>▣</span> {t("studio.bench.workcell")}</div>
              <div className="studio-tree-row studio-tree-child">▾ <span>◉</span> {t("studio.bench.robotArm")}</div>
              <div className="studio-tree-row studio-tree-leaf">◇ {placements.length ? t("studio.sheet.count", { n: placements.length }) : t("studio.bench.referenceArm")}</div>
              <div className="studio-tree-row studio-tree-child">▸ <span>▦</span> {t("studio.bench.boardNode")}</div>
              <div className="studio-tree-row studio-tree-leaf">{selectedBoard ? partById.get(selectedBoard)?.name : t("studio.bench.noBoard")}</div>
              <div className="studio-tree-row studio-tree-child">▸ <span>⌘</span> {t("studio.bench.programNode")}</div>
              <div className="studio-tree-row studio-tree-leaf">{draft ? draft.fileName : t("studio.script.noScript")}</div>
              {placements.length > 0 && <div className="studio-tree-parts">{placements.map((p) => <div className="studio-tree-row studio-tree-leaf" key={p.instanceId}>• {partById.get(p.componentId)?.name}</div>)}</div>}
            </div>
            <div className="studio-console-section"><h3>{t("studio.bench.services")}</h3>
              {[
                [t("studio.bench.serviceAssembly"), placements.length ? t("studio.bench.ready") : t("studio.bench.waiting")],
                [t("studio.bench.serviceScript"), draft ? t("studio.bench.ready") : t("studio.bench.waiting")],
                [t("studio.bench.serviceTelemetry"), simRunning ? t("studio.bench.synthetic") : t("studio.bench.inactive")],
                [t("studio.bench.serviceHardware"), t("studio.bench.offline")],
              ].map(([name, status]) => <div className="studio-service-row" key={name}><span>{name}</span><small>{status}</small></div>)}
            </div>
            <div className="studio-console-section"><h3>{t("studio.bench.sensors")}</h3>
              <div className="studio-sensor-row"><span>{t("studio.bench.light")}</span><b>{simRunning ? "65.7 lx" : "—"}</b></div>
              <div className="studio-sensor-row"><span>{t("studio.bench.range")}</span><b>{simRunning ? "255 cm" : "—"}</b></div>
              <div className="studio-synthetic-label">{t("studio.bench.syntheticNote")}</div>
            </div>
            <div className="studio-console-section"><h3>{t("studio.bench.drive")}</h3>
              <div className="studio-dpad" role="group" aria-label={t("studio.bench.drive")}>
                <span />
                <button type="button" disabled={!simRunning} aria-label={t("studio.bench.forward")} onClick={() => setSimMessage(t("studio.bench.inputPreview"))}>▲</button>
                <span />
                <button type="button" disabled={!simRunning} aria-label={t("studio.bench.left")} onClick={() => setSimMessage(t("studio.bench.inputPreview"))}>◀</button>
                <button type="button" disabled={!simRunning} aria-label={t("studio.bench.stop")} onClick={() => setSimMessage(t("studio.bench.stopPreview"))}>■</button>
                <button type="button" disabled={!simRunning} aria-label={t("studio.bench.right")} onClick={() => setSimMessage(t("studio.bench.inputPreview"))}>▶</button>
                <span />
                <button type="button" disabled={!simRunning} aria-label={t("studio.bench.backward")} onClick={() => setSimMessage(t("studio.bench.inputPreview"))}>▼</button>
                <span />
              </div>
            </div>
            <div className="studio-console-section"><h3>{t("studio.bench.claw")}</h3>
              <label className="studio-claw-slider"><span>{t("studio.bench.clawOpen")}</span><input type="range" min="0" max="100" value={clawValue} onChange={(event) => setClawValue(Number(event.target.value))} disabled={!simRunning} /><span>{t("studio.bench.clawClose")}</span></label>
            </div>
            <div className="studio-console-buttons">
              <button type="button" onClick={() => { setSimRunning((running) => !running); setSimMessage(""); }}>{simRunning ? t("studio.bench.stopSim") : t("studio.bench.runSim")}</button>
              <button type="button" onClick={() => setSimMessage(t("studio.bench.configureNote"))}>{t("studio.bench.configure")}</button>
              <button type="button" disabled>{t("studio.bench.connectReal")}</button>
            </div>
            {simMessage && <p className="studio-sim-message" role="status">{simMessage}</p>}
          </aside>
          <div className="studio-viewport-panel">
            <div className="studio-viewport-header"><span>{t("studio.bench.viewport")}</span><span className="badge">{t("studio.result.3d")}</span></div>
            {webglFailure ? <div className="studio-bench-empty"><p>{t("studio.result.fallback")}</p>{placements.length > 0 && <ul>{placements.map((placement) => <li key={placement.instanceId}>{partById.get(placement.componentId)?.name}</li>)}</ul>}</div> : <div className="studio-bench-render"><PhotoSimView boxes={schematic} showWorkcellArm={!placements.length} ariaLabel={placements.length ? t("studio.result.3d") : t("studio.bench.robotArm")} autoRotate onWebGLFailure={() => setWebglFailure(true)} /></div>}
            <div className="studio-viewport-footer"><span>{placements.length ? t("studio.result.note") : t("studio.bench.referenceArm")}</span><span>{t("studio.sheet.count", { n: placements.length })}</span></div>
            <div className="studio-output-panel"><h3>{t("studio.bench.output")}</h3>
              <div className="studio-output-line"><span>INFO</span>{t("studio.bench.logReady")}</div>
              <div className="studio-output-line"><span>SIM</span>{t("studio.bench.logModel")}</div>
              <div className="studio-output-line"><span>HW</span>{t("studio.bench.logHardware")}</div>
              {simMessage && <div className="studio-output-line studio-output-warning"><span>UI</span>{simMessage}</div>}
            </div>
          </div>
        </div>
      </section>

      <div className="studio-layout">
        <aside className="studio-menu" aria-label={t("studio.menu.title")}>
          <h2>{t("studio.menu.title")} <span className="muted">({allParts.length})</span></h2>
          <div className="studio-search-row">
            <input aria-label={t("studio.menu.search")} placeholder={t("studio.menu.placeholder")} value={query} onChange={(e) => setQuery(e.target.value)} />
            <select aria-label={t("studio.menu.allCategories")} value={category} onChange={(e) => setCategory(e.target.value as PartCategory | "all")}>
              <option value="all">{t("studio.menu.allCategories")}</option>
              {categories.map((value) => <option value={value} key={value}>{prettyCategory(value)}</option>)}
            </select>
          </div>
          <div className="studio-part-list">
            {parts.map((part) => {
              const image = IMAGE_BY_PART[part.id];
              const count = placements.filter((p) => p.componentId === part.id).length;
              return <article className="studio-part" key={part.id} draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", part.id)}>
                {image ? <img src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${image}`} alt={`${part.name} — ${t("studio.menu.illustrative")}`} loading="lazy" /> : <div className="studio-part-img-fallback">{prettyCategory(part.metadata.category)}</div>}
                <div className="studio-part-copy">
                  <div className="studio-part-name">{part.name}</div>
                  <div className="studio-part-meta">{part.metadata.manufacturer} · {part.metadata.manufacturerPartNumber}</div>
                  <div className="studio-part-meta">{part.metadata.subcategory ?? prettyCategory(part.metadata.category)} · {t("studio.menu.illustrative")}</div>
                  <div className="studio-part-actions"><button type="button" onClick={() => addPart(part)}>{t("studio.menu.place")}</button>{count > 0 && <span className="studio-count-hint">{count} {t("studio.menu.inCart")}</span>}</div>
                </div>
              </article>;
            })}
            {parts.length === 0 && <p className="muted">{t("studio.menu.noParts")}</p>}
          </div>
        </aside>

        <section className="studio-canvas">
          <div className="studio-sheet-head">
            <div><h2>{t("studio.sheet.title")}</h2><span className="muted">{t("studio.sheet.count", { n: placements.length })}</span></div>
            {placements.length > 0 && <button type="button" className="studio-clear" onClick={() => { setPlacements([]); setChosenBoardId(""); setDraft(null); setCompileNotice(""); }}>{t("studio.sheet.clear")}</button>}
          </div>
          <p className="studio-sheet-hint">{t("studio.sheet.hint")}</p>
          <div className="studio-bays">
            {SLOT_ORDER.map((slot) => {
              const members = placements.filter((p) => {
                const component = partById.get(p.componentId);
                return component && studioSlotForCategory(component.metadata.category) === slot;
              });
              return <div key={slot} className={`studio-bay ${dragTarget === slot ? "drag-over" : ""}`} onDragOver={(event) => { event.preventDefault(); setDragTarget(slot); }} onDragLeave={() => setDragTarget(null)} onDrop={(event) => handleDrop(slot, event)}>
                <div className="studio-bay-title">{slotText(t, slot)} <span className="studio-bay-count">{members.length}</span></div>
                {members.length ? <div className="studio-chips">{members.map((placement) => <span className="studio-chip" key={placement.instanceId} title={placement.componentId}><span className="studio-chip-dot" />{partById.get(placement.componentId)?.name}<button type="button" aria-label={`${t("studio.remove")} ${partById.get(placement.componentId)?.name}`} onClick={() => removePart(placement.instanceId)}>×</button></span>)}</div> : <div className="studio-bay-empty">{t("studio.drop.hint")}</div>}
              </div>;
            })}
          </div>
          <div className="studio-result">
            <div className="studio-sheet-head"><h2>{t("studio.result.title")}</h2><span className="badge">{t("studio.preview.badge")}</span></div>
            <div className="studio-stats">
              {(["motor", "sensor", "power"] as StudioSlot[]).map((slot) => <div className="studio-stat" key={slot}><strong>{statCount(slot)}</strong>{t(`studio.stats.${slot === "motor" ? "motors" : slot === "sensor" ? "sensors" : "power"}`)}</div>)}
              <div className="studio-stat"><strong>{assembly.nets.length}</strong>{t("studio.stats.nets")}</div>
            </div>
            <div className="studio-validation">
              <h3>{t("studio.validation")} · <span className={validation.valid ? "status-ok" : "status-error"}>{validation.valid ? t("studio.valid") : t("studio.invalid")}</span></h3>
              {validation.issues.length ? <ul className="studio-issues">{validation.issues.map((issue, i) => <li key={`${issue.code}-${i}`}><strong>{issue.severity} / {issue.code}:</strong> {issue.message}</li>)}</ul> : <p className="muted">{t("assembly.noIssues")}</p>}
            </div>
            <div className="studio-bom">
              <div className="studio-sheet-head"><strong>{t("assembly.bomTitle")} · {t("studio.bomLines", { n: bom.lines.length })}</strong><button type="button" className="studio-clear" disabled={!bom.lines.length} onClick={downloadBom}>CSV</button></div>
              {bom.lines.map((line) => <div className="studio-bom-line" key={line.componentId}><span>{line.quantity}× {line.name}</span><span>{line.unitPrice ? `${line.unitPrice.amount.toFixed(2)} ${line.unitPrice.currency}` : t("studio.bomUnpriced")}</span></div>)}
              {bom.lines.length > 0 && <div className="studio-bom-line"><strong>{t("assembly.total")}</strong><strong>{bom.totalPrice ? `${bom.totalPrice.amount.toFixed(2)} ${bom.totalPrice.currency}` : t("assembly.notAvailable")}</strong></div>}
              {bom.caveats.map((caveat) => <p className="studio-result-note" key={caveat}>{caveat}</p>)}
            </div>
          </div>
        </section>

        <aside className="studio-cmd">
          <h2>{t("studio.cmd.title")}</h2>
          <label className="studio-field">{t("studio.cmd.intent")}
            <textarea value={intent} onChange={(e) => setIntent(e.target.value)} placeholder={t("studio.cmd.intentPlaceholder")} />
          </label>
          <label className="studio-field">{t("studio.cmd.board")}
            <select value={selectedBoard} disabled={!placedBoardIds.length} onChange={(event) => { setChosenBoardId(event.target.value); setDraft(null); setCompileNotice(""); }}>
              {!placedBoardIds.length && <option value="">{t("studio.cmd.boardNone")}</option>}
              {supportedBoards.filter((board) => placedBoardIds.includes(board.id)).map((board) => <option value={board.id} key={board.id}>{partById.get(board.id)?.name ?? board.id} · {board.target}</option>)}
            </select>
          </label>
          <button className="studio-generate" type="button" disabled={!selectedBoard || !intent.trim()} onClick={generateScript}>{t("studio.cmd.generate")}</button>
          <p className="studio-hint">{t("studio.cmd.hint")}</p>
          {selectedBoard && <p className="studio-note">{supportedBoards.find((b) => b.id === selectedBoard)?.note}</p>}
          {compileNotice && <p className="studio-note">{compileNotice}</p>}
          <div className="studio-script">
            <div className="studio-script-head"><h3>{t("studio.script.title")}</h3>{draft && <button type="button" className="studio-clear" onClick={downloadScript}>↓ {draft.fileName}</button>}</div>
            {draft ? <>
              <div className="studio-script-meta">{t("studio.script.target")}: <code>{draft.target}</code> · {t("studio.script.file")}: <code>{draft.fileName}</code></div>
              <div className="studio-script-banner">{t("studio.script.banner")}</div>
              <pre className="studio-script-code"><code>{draft.code}</code></pre>
              {draft.pins.length > 0 && <><h4>{t("studio.script.pins")}</h4><table className="studio-script-pins"><thead><tr><th>Role</th><th>Pin</th><th>Note</th></tr></thead><tbody>{draft.pins.map((pin, i) => <tr key={`${pin.role}-${i}`}><td>{pin.role}</td><td><code>{pin.pin}</code></td><td>{pin.note}</td></tr>)}</tbody></table></>}
              {draft.warnings.length > 0 && <><h4>{t("studio.script.warnings")}</h4><ul className="studio-script-warnings">{draft.warnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul></>}
              {draft.assumptions.length > 0 && <><h4>{t("studio.script.assumptions")}</h4><ul className="studio-script-assumptions">{draft.assumptions.map((assumption, i) => <li key={i}>{assumption}</li>)}</ul></>}
              <div className="studio-script-stats"><strong>{t("studio.script.stats")}:</strong> {t("studio.script.statsN", { n: draft.stats.components })} · {t("studio.script.statsMotors", { n: draft.stats.motors })} · {t("studio.script.statsSensors", { n: draft.stats.sensors })} · {t("studio.script.statsDrivers", { n: draft.stats.drivers })} · {t("studio.script.statsJoints", { n: draft.stats.joints })} · {t("studio.script.statsNets", { n: draft.stats.nets })}</div>
            </> : <p className="muted">{t("studio.script.noScript")}</p>}
          </div>
        </aside>
      </div>
    </section>
  );
}
