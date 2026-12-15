"use client";

/**
 * Floating AI Companion widget — present in every page of the app.
 *
 * Renders a compact mentor/analyst/reviewer/progress console. Fully
 * browser-local: profile storage in localStorage, voice via the browser's
 * own speech engine. Never executes anything; never bypasses safety.
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  createSpeaker,
  emptyProfile,
  overallReadiness,
  parseProfile,
  runCompanion,
  runRoute,
  type AgentAnswer,
  type AbilityProfile,
  type CompanionAgentId,
} from "@robotics/ai-companion";
import { useI18n } from "@robotics/i18n/client";

export const PROFILE_KEY = "robotics.abilityProfile.v1";
export const VOICE_KEY = "robotics.voiceEnabled.v1";

export function loadProfile(): AbilityProfile {
  try {
    if (typeof window === "undefined") return emptyProfile();
    return parseProfile(JSON.parse(window.localStorage.getItem(PROFILE_KEY) ?? "null"));
  } catch {
    return emptyProfile();
  }
}

export function saveProfile(p: AbilityProfile): void {
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
  } catch {
    // ignore — session-only
  }
}

export function loadVoice(): boolean {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(VOICE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveVoice(on: boolean): void {
  try {
    window.localStorage.setItem(VOICE_KEY, on ? "1" : "0");
  } catch {
    // ignore
  }
}

type AgentChoice = CompanionAgentId | "auto";

const AGENT_CHOICES: AgentChoice[] = ["auto", "mentor", "analyst", "reviewer", "progress"];

export default function CompanionWidget({ linkHref }: { linkHref?: string }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [choice, setChoice] = useState<AgentChoice>("auto");
  const [answers, setAnswers] = useState<AgentAnswer[]>([]);
  const [routeNote, setRouteNote] = useState<string | null>(null);
  const [voiceOn, setVoiceOn] = useState(false);
  const [profile, setProfile] = useState<AbilityProfile>(emptyProfile());
  const speakerRef = useRef<ReturnType<typeof createSpeaker> | null>(null);

  useEffect(() => {
    setProfile(loadProfile());
    setVoiceOn(loadVoice());
  }, []);

  useEffect(() => {
    speakerRef.current?.cancel();
    speakerRef.current = createSpeaker({ locale });
    return () => speakerRef.current?.cancel();
  }, [locale]);

  useEffect(() => {
    if (!voiceOn) speakerRef.current?.cancel();
    saveVoice(voiceOn);
  }, [voiceOn]);

  function speak(text: string) {
    if (!voiceOn || !speakerRef.current?.capable) return;
    speakerRef.current.speak(text, { locale });
  }

  function ask() {
    const trimmed = input.trim();
    if (!trimmed) return;
    if (choice === "auto") {
      const { answers: routeAnswers, route } = runRoute(trimmed, { locale, progress: profile });
      setAnswers(routeAnswers);
      setRouteNote(t("companion.routed", { agents: route.agents.join(", ") }));
      const speakable = routeAnswers[0];
      if (speakable) speak(`${speakable.headline}. ${speakable.sections[0]?.body ?? ""}`);
    } else {
      const answer = runCompanion(choice, trimmed, { locale, progress: profile });
      setAnswers([answer]);
      setRouteNote(null);
      speak(`${answer.headline}. ${answer.sections[0]?.body ?? ""}`);
    }
    setInput("");
  }

  const overall = overallReadiness(profile);
  const latest = answers[answers.length - 1];

  return (
    <>
      {!open && (
        <button
          type="button"
          aria-label={t("companion.fab")}
          onClick={() => setOpen(true)}
          className="comp-fab"
        >
          <span aria-hidden>✦</span>
          <span className="comp-fab-label">{t("companion.fab")}</span>
        </button>
      )}

      {open && (
        <aside className="comp-drawer" role="dialog" aria-label={t("companion.fab")}>
          <header className="comp-header">
            <div>
              <strong>{t("companion.title")}</strong>
              <div className="comp-muted">{t("companion.drawerNote")}</div>
            </div>
            <button type="button" aria-label={t("companion.close")} onClick={() => setOpen(false)}>
              ×
            </button>
          </header>

          <div className="comp-status">
            <span className="badge">{t("companion.overall")}: {overall}%</span>
            <button
              type="button"
              aria-pressed={voiceOn}
              onClick={() => setVoiceOn((v) => !v)}
              className="comp-voice"
            >
              {voiceOn ? t("companion.voiceOn") : t("companion.voiceOff")}
            </button>
          </div>

          <div className="comp-chips">
            {AGENT_CHOICES.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={choice === c}
                onClick={() => setChoice(c)}
                className={"comp-chip" + (choice === c ? " active" : "")}
              >
                {t(`companion.agent.${c}`)}
              </button>
            ))}
          </div>

          <div className="comp-convo">
            {routeNote && <div className="comp-route">{routeNote}</div>}
            {answers.length === 0 && <div className="comp-muted">{t("companion.empty")}</div>}
            {answers.map((a, i) => (
              <div key={`${a.agent}-${i}`} className="comp-answer">
                <div className="comp-answer-head">
                  <strong>{t(`companion.agent.${a.agent}`)}</strong>
                  <span className="comp-muted">{a.headline}</span>
                </div>
                {a.sections.map((s, j) => (
                  <div key={j} className="comp-section">
                    <div className="comp-section-h">{s.heading}</div>
                    <div className="comp-section-b">
                      <p>{s.body}</p>
                      {s.items && s.items.length > 0 && (
                        <ul>
                          {s.items.map((it, k) => (
                            <li key={k}>{it}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                ))}
                <div className="comp-meta">
                  <span>{t("companion.engine", { value: a.engineUsed })}</span>
                  <span>{t("companion.provenance", { value: a.provenance })}</span>
                  <span>{t("companion.confidence", { value: a.confidence })}</span>
                </div>
                {a.nextPrompt && (
                  <div className="comp-next">{t("companion.next", { next: a.nextPrompt })}</div>
                )}
              </div>
            ))}
          </div>

          {latest?.nextPrompt && (
            <button type="button" className="comp-next-action" onClick={() => setInput(latest.nextPrompt ?? "")}>
              → {latest.nextPrompt}
            </button>
          )}

          <div className="comp-input">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") ask();
              }}
              placeholder={t("companion.placeholder")}
              aria-label={t("companion.askLabel")}
            />
            <button type="button" onClick={ask}>
              {t("companion.send")}
            </button>
          </div>

          {linkHref && (
            <Link href={linkHref} className="comp-studio" onClick={() => setOpen(false)}>
              {t("companion.studioCta")} →
            </Link>
          )}

          <div className="comp-muted" style={{ marginTop: "0.35rem", fontSize: "0.7rem" }}>
            {t("companion.drawerNote")}
          </div>
        </aside>
      )}
    </>
  );
}
