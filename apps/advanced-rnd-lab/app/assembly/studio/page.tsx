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
            {schematic.length ? (webglFailure ? <div className="studio-fallback"><p>{t("studio.result.fallback")}</p><ul>{placements.map((placement) => <li key={placement.instanceId}>{partById.get(placement.componentId)?.name}</li>)}</ul></div> : <div className="studio-3d"><PhotoSimView boxes={schematic} ariaLabel={t("studio.result.3d")} autoRotate onWebGLFailure={() => setWebglFailure(true)} /></div>) : <div className="studio-fallback"><p>{t("studio.result.empty")}</p></div>}
            <p className="studio-result-note">{t("studio.result.note")}</p>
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
