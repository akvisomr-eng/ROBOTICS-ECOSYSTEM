"use client";

import { useState } from "react";
import {
  askCopilot,
  COPILOT_MODES,
  KNOWLEDGE_BASE,
  type CopilotMode,
  type CopilotResponse,
} from "@robotics/ai-copilot";

const MODE_BLURBS: Record<CopilotMode, string> = {
  teach: "Curated instruction from the internal knowledge base",
  design: "Compatibility-engine answers on parts pairs",
  build: "Assembly validation + auto-BOM on real data",
  code: "NL → inspectable workflow compilation",
  debug: "Validation-grounded diagnosis",
  test: "Template test plans",
  research: "Primary-source reading lists",
  autonomous: "Double-gated plan generator (plan-only)",
};

export default function CopilotPage() {
  const [mode, setMode] = useState<CopilotMode>("teach");
  const [input, setInput] = useState("");
  const [tier, setTier] = useState("free_education");
  const [role, setRole] = useState("student");
  const [resp, setResp] = useState<CopilotResponse | null>(null);

  function run() {
    try {
      setResp(
        askCopilot({
          mode,
          input,
          tier: tier as never,
          role: role as never,
          // Demo sessions run as the signed-in browser user when auth is wired;
          // anonymous demo → no actor id (autonomous safety gate will deny).
          actorUserId: null,
        }),
      );
    } catch (err) {
      setResp(null);
      window.alert(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <main className="space-y-8">
      <header className="space-y-2">
        <p className="text-sm uppercase tracking-widest text-sky-700">
          Robotics Advanced R&amp;D Lab
        </p>
        <h1 className="text-3xl font-bold text-slate-900">AI Engineering Copilot</h1>
        <p className="max-w-3xl text-slate-600">
          Explainable, engine-backed engineering assistance across 8 modes. Every answer
          cites its engine, rule id, or knowledge-base provenance — no free-form
          invention, no black boxes.
        </p>
        <p className="max-w-3xl rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <strong>Architecture note:</strong> this build has no LLM — responses are
          deterministic, derived from the ecosystem&apos;s own engines (compatibility,
          builder, command compiler, safety, entitlements) and a curated knowledge base
          tagged with provenance. Paid LLM APIs require explicit owner approval
          (provider + cost + alternatives).
        </p>
      </header>

      <section className="grid gap-3 md:grid-cols-2">
        {COPILOT_MODES.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded border p-3 text-left transition ${
              mode === m
                ? "border-sky-500 bg-sky-50"
                : "border-slate-200 bg-white hover:border-slate-300"
            }`}
          >
            <span className="font-mono text-sm font-semibold text-slate-900">{m}</span>
            <span className="block text-sm text-slate-600">{MODE_BLURBS[m]}</span>
            {m === "autonomous" && (
              <span className="mt-1 block text-xs font-semibold text-rose-600">
                permission-gated · plan-only · never executes
              </span>
            )}
          </button>
        ))}
      </section>

      <section className="rounded border border-slate-200 bg-white p-4 space-y-3">
        <label className="block text-sm font-medium text-slate-700">
          Question / instruction
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={2}
            placeholder={
              mode === "design"
                ? "component ids are passed via the API; empty here → asks for components"
                : mode === "teach"
                  ? "e.g. explain PID control"
                  : "e.g. move forward 2 meters"
            }
            className="mt-1 w-full rounded border border-slate-300 p-2 font-mono text-sm"
          />
        </label>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-medium text-slate-700">
            Tier
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value)}
              className="mt-1 block rounded border border-slate-300 p-2 text-sm"
            >
              <option value="free_education">free_education</option>
              <option value="professional">professional</option>
              <option value="research_lab">research_lab</option>
              <option value="enterprise">enterprise</option>
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Role
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="mt-1 block rounded border border-slate-300 p-2 text-sm"
            >
              <option value="student">student</option>
              <option value="engineer">engineer</option>
              <option value="researcher">researcher</option>
              <option value="enterprise_admin">enterprise_admin</option>
            </select>
          </label>
          <button
            type="button"
            onClick={run}
            className="rounded bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
          >
            Ask copilot
          </button>
        </div>
      </section>

      {resp && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded bg-slate-900 px-2 py-1 font-mono text-white">
              {resp.mode}
            </span>
            <span
              className={`rounded px-2 py-1 font-semibold ${
                resp.confidence === "derived"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              confidence: {resp.confidence}
            </span>
            {resp.gate && (
              <span
                className={`rounded px-2 py-1 font-semibold ${
                  resp.gate.planAllowed
                    ? "bg-sky-100 text-sky-800"
                    : "bg-rose-100 text-rose-800"
                }`}
              >
                {resp.gate.planAllowed ? "plan allowed · execution blocked" : "blocked"}
              </span>
            )}
          </div>

          {resp.gate && (
            <div className="rounded border border-slate-200 bg-slate-50 p-3">
              <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">
                Gate chain
              </p>
              <ul className="space-y-1 text-sm">
                {resp.gate.checks.map((c) => (
                  <li key={c.name} className="font-mono">
                    <span className={c.passed ? "text-emerald-600" : "text-rose-600"}>
                      {c.passed ? "PASS" : "FAIL"}
                    </span>{" "}
                    <span className="text-slate-700">{c.name}</span>
                    <span className="text-slate-500"> — {c.detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {resp.sections.map((s) => (
            <article key={s.heading} className="rounded border border-slate-200 bg-white p-4">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                {s.heading}
              </h2>
              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap font-mono text-sm text-slate-800">
                {s.body}
              </pre>
            </article>
          ))}

          {resp.assumptions.length > 0 && (
            <div className="rounded border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
              <p className="mb-1 font-bold">Assumptions</p>
              <ul className="list-inside list-disc">
                {resp.assumptions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <section className="rounded border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
          Curated knowledge base ({KNOWLEDGE_BASE.length} entries, provenance-tagged)
        </h2>
        <ul className="mt-2 space-y-1 text-sm text-slate-700">
          {KNOWLEDGE_BASE.map((k) => (
            <li key={k.id} className="font-mono">
              <span className="text-slate-500">{k.id}</span> — {k.topic} ({k.level}){" "}
              <span className="text-slate-400">· provenance: {k.provenance}</span>
              <span className="block text-xs text-slate-500">{k.summary}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
