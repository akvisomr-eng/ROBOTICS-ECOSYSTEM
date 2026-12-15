/**
 * AI Companion — deterministic multi-agent system + voice.
 *
 * 4 agents (mentor, analyst, reviewer, progress) routed through the
 * platform's real engines. No LLM. No fabricated responses. Fully
 * bilingual EN/ID (companion strings come from the bundled dictionary;
 * lesson content flows through the app's own dictionary).
 *
 * Single-file convention: this matches the other @robotics/* packages.
 */

// ---------------------------------------------------------------------------
// Text — bilingual strings
// ---------------------------------------------------------------------------
import { defineDict, type I18nDicts, type Locale } from "@robotics/i18n";

export const companionDict = defineDict({
  en: {
    "agents.mentor": "Mentor",
    "agents.analyst": "Analyst",
    "agents.reviewer": "Reviewer",
    "agents.progress": "Progress",
    "agents.companion": "Companion",
    "agents.none": "Unassigned",

    "mentor.goal": "Goal: {goal}",
    "mentor.focus": "Focus — {focus}",
    "mentor.outcomesTitle": "What you should be able to:",
    "mentor.hintTeaser": "Hint {n} of 3",
    "mentor.hint1": "Start with the goal — what does this step actually move you closer to?",
    "mentor.hint2": "Break the step into the smallest test: define input, expected output, constraints.",
    "mentor.hint3": "Re-read the definition of done and check each outcome against it.",
    "mentor.next": "Try the next level after this one — or ask the reviewer to grade your work.",

    "analyst.notCompiled": "No workflow to analyze — describe the intent, or paste a workflow.",
    "analyst.safety": "Safety check: {state}",
    "analyst.safetyPassed": "{n} step(s) approved · {r} rejected",
    "analyst.safetyRejected": "safety gate rejected {r} step(s)",
    "analyst.assumption": "Assumptions",
    "analyst.noAssumptions": "No assumptions declared.",
    "analyst.quality": "Quality review",
    "analyst.qualityClean": "Clean — nothing to flag.",
    "analyst.qualityCaveat": "Check rejected steps and assumptions before using this.",

    "reviewer.notWork": "Paste a draft workflow or NL command and ask for a review.",
    "reviewer.goal": "Goal: {goal}",
    "reviewer.checklist": "Checklist",
    "reviewer.c.goal": "Goal matches the draft",
    "reviewer.c.safety": "Safety gate passed",
    "reviewer.c.rejectedSteps": "No rejected steps",
    "reviewer.c.assumptions": "Assumptions declared",
    "reviewer.c.steps": "Steps compiled",
    "reviewer.score": "Score: {score}/100",
    "reviewer.verdict.excellent": "Excellent",
    "reviewer.verdict.pass": "Pass",
    "reviewer.verdict.needsWork": "Needs work",
    "reviewer.next": "Fix the failing checks and re-run the review.",

    "progress.intro": "Track ability development across L0–L8.",
    "progress.level": "{level} — readiness {percent}% ({label})",
    "progress.overall": "Overall readiness: {percent}%",
    "progress.missing": "No attempts recorded yet — log an attempt to start.",
    "progress.label.none": "untested",
    "progress.label.weak": "weak",
    "progress.label.developing": "developing",
    "progress.label.proficient": "proficient",
    "progress.label.mastered": "mastered",
    "progress.recommend": "Next — {level}",
    "progress.recommendNone": "You're mastered — review the ladder and challenge others.",
    "progress.next.none": "Attempt an exercise at this level.",
    "progress.next.weak": "Keep practicing — aim for 70%+.",
    "progress.next.developing": "More runs — push past 70%.",
    "progress.next.proficient": "Strong — hold the standard, add edge cases.",
    "progress.next.mastered": "Mastered — review and challenge others.",

    "companion.router": "Routed to {agents}",
    "companion.how": "Ask in plain language — the companion routes your ask to the right agent.",
    "companion.routed": "Routed to {agents}",
    "companion.voice": "Voice",
    "companion.voiceOn": "Voice on",
    "companion.voiceOff": "Voice off",
    "companion.voiceUnsupported": "Voice unavailable in this browser",
  },
  id: {
    "agents.mentor": "Mentor",
    "agents.analyst": "Analis",
    "agents.reviewer": "Reviewer",
    "agents.progress": "Progres",
    "agents.companion": "Companion",
    "agents.none": "Tidak ditetapkan",

    "mentor.goal": "Tujuan: {goal}",
    "mentor.focus": "Fokus — {focus}",
    "mentor.outcomesTitle": "Ketika selesai, kamu harus bisa:",
    "mentor.hintTeaser": "Petunjuk {n} dari 3",
    "mentor.hint1": "Mulai dari tujuan — apa langkah ini sebenarnya mendekatkanmu ke?",
    "mentor.hint2": "Pecah langkah menjadi uji terkecil: tentukan input, output yang diharapkan, batasan.",
    "mentor.hint3": "Baca definisi selesai lagi dan cek setiap tujuan terhadapnya.",
    "mentor.next": "Coba level berikutnya — atau minta reviewer menilai pekerjaanmu.",

    "analyst.notCompiled": "Tidak ada alur kerja untuk dianalisis — jelaskan maksudmu, atau tempel alur kerja.",
    "analyst.safety": "Pemeriksaan keselamatan: {state}",
    "analyst.safetyPassed": "{n} langkah disetujui · {r} ditolak",
    "analyst.safetyRejected": "gerbang keselamatan menolak {r} langkah",
    "analyst.assumption": "Asumsi",
    "analyst.noAssumptions": "Tidak ada asumsi yang dideklarasikan.",
    "analyst.quality": "Tinjauan kualitas",
    "analyst.qualityClean": "Bersih — tidak ada yang perlu ditandai.",
    "analyst.qualityCaveat": "Periksa langkah yang ditolak dan asumsi sebelum memakainya.",

    "reviewer.notWork": "Tempel draft alur kerja atau perintah NL lalu minta review.",
    "reviewer.goal": "Tujuan: {goal}",
    "reviewer.checklist": "Daftar periksa",
    "reviewer.c.goal": "Tujuan cocok dengan draft",
    "reviewer.c.safety": "Gerbang keselamatan lolos",
    "reviewer.c.rejectedSteps": "Tidak ada langkah ditolak",
    "reviewer.c.assumptions": "Asumsi dideklarasikan",
    "reviewer.c.steps": "Langkah terkompilasi",
    "reviewer.score": "Skor: {score}/100",
    "reviewer.verdict.excellent": "Luar biasa",
    "reviewer.verdict.pass": "Lolos",
    "reviewer.verdict.needsWork": "Perlu perbaikan",
    "reviewer.next": "Perbaiki pemeriksaan yang gagal lalu jalankan ulang review.",

    "progress.intro": "Pantau perkembangan kemampuan di L0–L8.",
    "progress.level": "{level} — kesiapan {percent}% ({label})",
    "progress.overall": "Kesiapan keseluruhan: {percent}%",
    "progress.missing": "Belum ada percobaan tercatat — catat percobaan untuk mulai.",
    "progress.label.none": "belum diuji",
    "progress.label.weak": "lemah",
    "progress.label.developing": "mengembangkan",
    "progress.label.proficient": "mahir",
    "progress.label.mastered": "menguasai",
    "progress.recommend": "Berikutnya — {level}",
    "progress.recommendNone": "Kamu menguasai — tinjau tangga dan tantang orang lain.",
    "progress.next.none": "Coba latihan pada level ini.",
    "progress.next.weak": "Praktik terus — targetkan 70%+.",
    "progress.next.developing": "Latihan lebih banyak — lulus 70%.",
    "progress.next.proficient": "Kuat — pertahankan, tambahkan skenario tepi.",
    "progress.next.mastered": "Menguasai — tinjau dan tantang orang lain.",

    "companion.router": "Diarahkan ke {agents}",
    "companion.how": "Tanya dengan bahasa Inggris/Indonesia — companion mengarahkan ask-mu ke agen yang tepat.",
    "companion.routed": "Diarahkan ke {agents}",
    "companion.voice": "Suara",
    "companion.voiceOn": "Suara aktif",
    "companion.voiceOff": "Suara mati",
    "companion.voiceUnsupported": "Suara tidak tersedia di browser ini",
  },
});

export type CompanionDict = typeof companionDict;

/** Translate a companion string with en fallback; supports {var} interpolation. */
export function companionText(
  locale: Locale,
  key: string,
  vars?: Record<string, string | number>,
): string {
  const raw =
    (locale === "id" && (companionDict.id as Record<string, string>)[key]) ||
    (companionDict.en as Record<string, string>)[key] ||
    key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (m: string, n: string) =>
    n in vars ? String(vars[n]) : m,
  );
}

// ---------------------------------------------------------------------------
// Ability model — local, deterministic, ratio-based
// ---------------------------------------------------------------------------
import type { LearningLevel } from "@robotics/shared-types";

export const LEARNING_LEVELS: readonly LearningLevel[] = [
  "L0", "L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8",
] as const;

export type ReadinessLabel = "none" | "weak" | "developing" | "proficient" | "mastered";

export interface LevelProgress {
  attempts: number;
  passed: number;
  score: number; // 0-100
  lastAt: string | null;
}

export interface AbilityProfile {
  levels: Record<LearningLevel, LevelProgress>;
  updatedAt: string;
}

export function emptyLevelProgress(): LevelProgress {
  return { attempts: 0, passed: 0, score: 0, lastAt: null };
}

export function emptyProfile(): AbilityProfile {
  const levels = {} as Record<LearningLevel, LevelProgress>;
  for (const l of LEARNING_LEVELS) levels[l] = emptyLevelProgress();
  return { levels, updatedAt: new Date(0).toISOString() };
}

export function recordAttempt(
  profile: AbilityProfile,
  level: LearningLevel,
  passed: boolean,
  at: string = new Date().toISOString(),
): AbilityProfile {
  const lv = profile.levels[level];
  const attempts = lv.attempts + 1;
  const passedN = lv.passed + (passed ? 1 : 0);
  const score = Math.round((passedN / attempts) * 100);
  return {
    levels: {
      ...profile.levels,
      [level]: { attempts, passed: passedN, score, lastAt: at },
    },
    updatedAt: at,
  };
}

export function readinessLabel(attempts: number, score: number): ReadinessLabel {
  if (attempts === 0) return "none";
  if (score < 40) return "weak";
  if (score < 70) return "developing";
  if (score < 90) return "proficient";
  return "mastered";
}

export interface LevelReadiness {
  level: LearningLevel;
  attempts: number;
  score: number;
  percent: number;
  label: ReadinessLabel;
  next: string;
}

export function levelReadiness(profile: AbilityProfile, level: LearningLevel): LevelReadiness {
  const lv = profile.levels[level];
  const label = readinessLabel(lv.attempts, lv.score);
  return {
    level,
    attempts: lv.attempts,
    score: lv.score,
    percent: lv.score,
    label,
    next: `next-${label}`,
  };
}

export function overallReadiness(profile: AbilityProfile): number {
  let total = 0;
  let tested = 0;
  for (const l of LEARNING_LEVELS) {
    const lv = profile.levels[l];
    if (lv.attempts > 0) {
      tested++;
      total += lv.score;
    }
  }
  if (tested === 0) return 0;
  return Math.round(total / LEARNING_LEVELS.length);
}

export function recommendNextLevel(profile: AbilityProfile): LearningLevel | null {
  // lowest unattempted, else lowest below proficient
  for (const l of LEARNING_LEVELS) {
    if (profile.levels[l].attempts === 0) return l;
  }
  for (const l of LEARNING_LEVELS) {
    const lv = profile.levels[l];
    if (lv.score < 70) return l;
  }
  return null;
}

export function parseProfile(raw: unknown): AbilityProfile {
  const safe = emptyProfile();
  if (!raw || typeof raw !== "object") return safe;
  const obj = raw as Record<string, unknown>;
  const levels = (obj.levels ?? {}) as Record<string, unknown>;
  for (const l of LEARNING_LEVELS) {
    const r = levels[l];
    if (!r || typeof r !== "object") continue;
    const p = r as Record<string, unknown>;
    const attempts = Number(p.attempts) || 0;
    const passed = Number(p.passed) || 0;
    const score = Number(p.score) || 0;
    const lastAt = typeof p.lastAt === "string" ? p.lastAt : null;
    safe.levels[l] = { attempts, passed, score: Math.max(0, Math.min(100, score)), lastAt };
  }
  if (typeof obj.updatedAt === "string") safe.updatedAt = obj.updatedAt;
  for (const l of LEARNING_LEVELS) {
    // recompute score from ratio — the source of truth
    const lv = safe.levels[l];
    lv.score = lv.attempts > 0 ? Math.round((lv.passed / lv.attempts) * 100) : 0;
  }
  return safe;
}

export function profileToCsv(profile: AbilityProfile): string {
  const head = ["level", "attempts", "passed", "score", "lastAt"].join(",");
  const rows = LEARNING_LEVELS.map((l) => {
    const lv = profile.levels[l];
    return [l, String(lv.attempts), String(lv.passed), String(lv.score), lv.lastAt ?? ""].join(",");
  });
  return [head, ...rows].join("\n");
}

export function parseProfileCsv(text: string): AbilityProfile {
  const safe = emptyProfile();
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return safe;
  const headCell = lines[0].split(",").map((c) => c.trim().toLowerCase());
  const idx = (key: string) => headCell.indexOf(key);
  const li = idx("level");
  const ai = idx("attempts");
  const pi = idx("passed");
  const si = idx("score");
  const ti = idx("lastat");
  if (li === -1) {
    void headCell; // silence unused warning
    return safe;
  }
  for (const line of lines.slice(1)) {
    const cells = line.split(",");
    const lvl = (cells[li] ?? "").trim();
    if (!LEARNING_LEVELS.includes(lvl as LearningLevel)) continue;
    const attempts = ai >= 0 ? Number(cells[ai]) || 0 : 0;
    const passed = pi >= 0 ? Number(cells[pi]) || 0 : 0;
    const lastAt = ti >= 0 ? (cells[ti] || null) : null;
    safe.levels[lvl as LearningLevel] = {
      attempts,
      passed,
      score: attempts > 0 ? Math.round((passed / attempts) * 100) : 0,
      lastAt,
    };
  }
  safe.updatedAt = new Date().toISOString();
  return safe;
}

// ---------------------------------------------------------------------------
// Voice — browser SpeechSynthesis, zero paid APIs
// ---------------------------------------------------------------------------

export interface VoiceOption {
  name: string;
  lang: string;
}

const LOCALE_PREFIX: Record<Locale, string> = {
  en: "en",
  id: "id",
};

export function pickVoice(
  voices: VoiceOption[],
  locale: Locale,
  preferredName?: string | null,
): VoiceOption | null {
  if (!voices || voices.length === 0) return null;
  if (preferredName) {
    const pin = voices.find((v) => v.name === preferredName);
    if (pin) return pin;
  }
  const prefix = LOCALE_PREFIX[locale];
  return voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ?? null;
}

export interface Speaker {
  speak(text: string, opts?: { locale?: Locale }): void;
  cancel(): void;
  capable: boolean;
  note: string | null;
}

export function createSpeaker(opts: {
  locale?: Locale;
  preferredVoiceName?: string | null;
  rate?: number;
} = {}): Speaker {
  const requestedLocale = opts.locale ?? "en";
  const preferredVoiceName = opts.preferredVoiceName ?? null;
  const rate = opts.rate ?? 1;

  const browserSupported =
    typeof window !== "undefined" &&
    typeof window.speechSynthesis !== "undefined" &&
    typeof window.SpeechSynthesisUtterance !== "undefined";

  if (!browserSupported) {
    return {
      speak: () => undefined,
      cancel: () => undefined,
      capable: false,
      note: "browser_unsupported",
    };
  }

  const synth = window.speechSynthesis;
  const Utterance = window.SpeechSynthesisUtterance;

  function getVoices(): VoiceOption[] {
    try {
      return (synth.getVoices() ?? []).map((v) => ({ name: v.name, lang: v.lang }));
    } catch {
      return [];
    }
  }

  return {
    capable: true,
    note: null,
    speak(text: string, speakOpts) {
      if (!text) return;
      const locale = speakOpts?.locale ?? requestedLocale;
      const utter = new Utterance(text);
      utter.lang = locale === "id" ? "id-ID" : "en-US";
      utter.rate = rate;
      try {
        const voices = getVoices();
        const preferred = pickVoice(voices, locale, preferredVoiceName);
        if (preferred) {
          utter.voice = synth.getVoices().find((v) => v.name === preferred.name) ?? null;
        }
      } catch {
        // voice selection is best-effort; utterance falls back to default
      }
      try {
        synth.cancel();
        synth.speak(utter);
      } catch {
        // ignore
      }
    },
    cancel() {
      try {
        synth.cancel();
      } catch {
        // ignore
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Agents — mentor / analyst / reviewer / progress + orchestrator
// ---------------------------------------------------------------------------
import { compileNaturalLanguage, registerBuiltinTemplates } from "@robotics/command-library";
import type { CompiledWorkflow } from "@robotics/shared-types";

export type CompanionAgentId = "mentor" | "analyst" | "reviewer" | "progress";

export const COMPANION_AGENTS: readonly CompanionAgentId[] = [
  "mentor",
  "analyst",
  "reviewer",
  "progress",
];

export interface LessonContext {
  level: LearningLevel;
  name: string;
  focus: string;
  outcomes: string[];
  goal?: string;
}

export interface CompanionInput {
  agent?: CompanionAgentId;
  input: string;
  locale?: Locale;
  lesson?: LessonContext;
  hintDepth?: 1 | 2 | 3;
  workflow?: CompiledWorkflow;
  goal?: string;
  progress?: AbilityProfile;
  level?: LearningLevel;
}

export interface AgentSection {
  heading: string;
  body: string;
  items?: string[];
}

export interface AgentAnswer {
  agent: CompanionAgentId;
  agentName: string;
  headline: string;
  sections: AgentSection[];
  engineUsed: string;
  provenance: string;
  confidence: "derived" | "insufficient_data";
  nextPrompt?: string;
}

export interface CompanionRoute {
  agents: CompanionAgentId[];
  confidence: "high" | "low";
  reason: string;
}

// ---- router ----

const AGENT_MENTOR_ONLY = /\b(mentor|jelaskan|ajar|hint|pelajaran)\b/i;
const MENTOR_PATTERN = /(jelaskan|lesson|pelajaran|belajar|pelajar|l[0-8]|kurikulum|hint|bimbing)/i;
const ANALYST_PATTERN = /(analyze|anal[ií]sis|analisis|analiz|program|workflow|alur|step|langkah)/i;
const REVIEWER_PATTERN = /(review|periksa|check|teliti|telusuri|penilaian|score|skor|evaluasi|menguji)/i;
const PROGRESS_PATTERN = /(progress|perkembangan|progres|kemampuan|ability|readiness|siap|badge|level up|lanjutkan|naik|tingkatkan)/i;

export function routeCompanion(input: string): CompanionRoute {
  const raw = input.trim();
  if (!raw) {
    return { agents: ["mentor"], confidence: "low", reason: "empty input — defaulting to mentor" };
  }
  const hits: CompanionAgentId[] = [];
  if (MENTOR_PATTERN.test(raw)) hits.push("mentor");
  if (ANALYST_PATTERN.test(raw)) hits.push("analyst");
  if (REVIEWER_PATTERN.test(raw)) hits.push("reviewer");
  if (PROGRESS_PATTERN.test(raw)) hits.push("progress");
  if (hits.length === 0) {
    return { agents: ["mentor"], confidence: "low", reason: "no keyword match — defaulting to mentor" };
  }
  return { agents: hits, confidence: hits.length === 1 ? "high" : "low", reason: "keyword routing" };
}

// ---- mentor ----

function agentMentor(
  input: string,
  opts: { locale: Locale; lesson?: LessonContext; hintDepth?: 1 | 2 | 3 },
): AgentAnswer {
  const { locale } = opts;
  const t = (k: string, vars?: Record<string, string | number>) => companionText(locale, k, vars);
  const lesson = opts.lesson;

  if (!lesson) {
    return {
      agent: "mentor",
      agentName: t("agents.mentor"),
      headline: t("mentor.next"),
      sections: [
        {
          heading: t("mentor.outcomesTitle"),
          body: locale === "id" ? "Pilih level dulu — mis. L3" : "Pick a level first — e.g. L3",
        },
      ],
      engineUsed: "i18n",
      provenance: "ui_input",
      confidence: "insufficient_data",
      nextPrompt: locale === "id" ? "Jelaskan L3" : "Explain L3",
    };
  }

  const goal = lesson.goal ?? lesson.focus;
  const outcomes = lesson.outcomes.length
    ? lesson.outcomes
    : [locale === "id" ? "(tidak ada tujuan tercatat)" : "(no outcomes recorded)"];
  const depth = opts.hintDepth ?? 1;

  const sections: AgentSection[] = [
    {
      heading: t("mentor.goal", { goal }),
      body: t("mentor.focus", { focus: lesson.focus }),
    },
    {
      heading: t("mentor.outcomesTitle"),
      body: locale === "id" ? "Ketika selesai, kamu harus bisa:" : "When you finish, you should be able to:",
      items: outcomes,
    },
    {
      heading: t("mentor.hintTeaser", { n: depth }),
      body: [t("mentor.hint1"), t("mentor.hint2"), t("mentor.hint3")][depth - 1],
    },
  ];

  return {
    agent: "mentor",
    agentName: t("agents.mentor"),
    headline: `${lesson.level} · ${lesson.name}`,
    sections,
    engineUsed: "i18n + lesson context",
    provenance: "ui_input",
    confidence: "derived",
    nextPrompt: t("mentor.next"),
  };
}

// ---- analyst ----

function agentAnalyst(
  input: string,
  opts: { locale: Locale; workflow?: CompiledWorkflow },
): AgentAnswer {
  const locale = opts.locale;
  const t = (k: string, vars?: Record<string, string | number>) => companionText(locale, k, vars);
  registerBuiltinTemplates();

  let workflow = opts.workflow;
  let compiledFailed = false;
  if (!workflow) {
    try {
      workflow = compileNaturalLanguage(input);
    } catch {
      compiledFailed = true;
    }
  }

  if (!workflow) {
    const msg = compiledFailed
      ? locale === "id"
        ? "Kompilasi gagal atau tidak ada alur kerja — jelaskan maksudmu dengan hati-hati."
        : "Compilation failed and no workflow was provided — describe the intent carefully."
      : t("analyst.notCompiled");
    return {
      agent: "analyst",
      agentName: t("agents.analyst"),
      headline: "No workflow to analyze",
      sections: [{ heading: t("analyst.quality"), body: msg }],
      engineUsed: "command-library",
      provenance: "ui_input",
      confidence: "insufficient_data",
      nextPrompt: locale === "id" ? "Jelaskan apa yang ingin kamu kerjakan" : "Describe what you want to do",
    };
  }

  const rejected = workflow.rejectedSteps;
  const assumptions = workflow.assumptions;
  const stepCount = workflow.steps.length;
  const safetyState = workflow.approved
    ? t("analyst.safetyPassed", { n: stepCount, r: rejected.length })
    : t("analyst.safetyRejected", { r: rejected.length });
  const clean = workflow.approved && assumptions.length === 0 && rejected.length === 0;
  const verdict = clean ? t("analyst.qualityClean") : t("analyst.qualityCaveat");

  const sections: AgentSection[] = [
    {
      heading: t("analyst.assumption"),
      body: assumptions.length ? assumptions.join(" · ") : t("analyst.noAssumptions"),
      items: rejected.length ? rejected.map((r) => `${r.step.action}: ${r.reason}`) : undefined,
    },
    {
      heading: t("analyst.quality"),
      body: `${t("analyst.safety", { state: safetyState })} — ${verdict}`,
      items:
        stepCount > 0
          ? workflow.steps.map((s) => `${s.action} (${JSON.stringify(s.params)})`)
          : [locale === "id" ? "(tanpa langkah)" : "(no steps)"],
    },
  ];

  return {
    agent: "analyst",
    agentName: t("agents.analyst"),
    headline: workflow.approved
      ? locale === "id" ? "Alur kerja lolos" : "Workflow approved"
      : locale === "id" ? "Alur kerja ditolak" : "Workflow rejected",
    sections,
    engineUsed: "command-library + safety-engine",
    provenance: "engine",
    confidence: "derived",
    nextPrompt: rejected.length
      ? locale === "id"
        ? "Perbaiki langkah yang ditolak lalu analisa lagi"
        : "Fix the rejected step and re-analyze"
      : undefined,
  };
}

// ---- reviewer ----

interface ReviewCheck {
  label: string;
  pass: boolean;
  note?: string;
}

function agentReviewer(
  input: string,
  opts: { locale: Locale; workflow?: CompiledWorkflow; goal?: string },
): AgentAnswer {
  const locale = opts.locale;
  const t = (k: string, vars?: Record<string, string | number>) => companionText(locale, k, vars);
  registerBuiltinTemplates();

  let workflow = opts.workflow;
  if (!workflow) {
    try {
      workflow = compileNaturalLanguage(input);
    } catch {
      workflow = undefined;
    }
  }

  if (!workflow) {
    return {
      agent: "reviewer",
      agentName: t("agents.reviewer"),
      headline: locale === "id" ? "Draf tidak ditemukan" : "No draft found",
      sections: [{ heading: t("reviewer.checklist"), body: t("reviewer.notWork") }],
      engineUsed: "command-library",
      provenance: "ui_input",
      confidence: "insufficient_data",
      nextPrompt: locale === "id" ? "Tempel drafmu lalu minta review" : "Paste your draft and ask for a review",
    };
  }

  const goal = opts.goal?.trim() ?? "";
  const checks: ReviewCheck[] = [
    {
      label: t("reviewer.c.goal"),
      pass: goal.length > 0 && workflow.source.toLowerCase().includes(goal.toLowerCase().slice(0, 12)),
      note: goal.length === 0 ? (locale === "id" ? "belum ada tujuan — sebutkan tujuanmu dulu" : "no goal provided — state your goal first") : undefined,
    },
    {
      label: t("reviewer.c.safety"),
      pass: workflow.approved === true,
      note: workflow.approved ? undefined : locale === "id" ? "gerbang keselamatan menolak drafmu" : "safety gate rejected the draft",
    },
    {
      label: t("reviewer.c.rejectedSteps"),
      pass: workflow.rejectedSteps.length === 0,
      note: workflow.rejectedSteps.length ? (locale === "id" ? `${workflow.rejectedSteps.length} langkah ditolak` : `${workflow.rejectedSteps.length} rejected step(s)`) : undefined,
    },
    {
      label: t("reviewer.c.assumptions"),
      pass: workflow.assumptions.length > 0,
      note: workflow.assumptions.length ? undefined : locale === "id" ? "tidak ada asumsi yang dideklarasikan" : "no assumptions declared",
    },
    {
      label: t("reviewer.c.steps"),
      pass: workflow.steps.length > 0,
      note: workflow.steps.length ? undefined : locale === "id" ? "tidak ada langkah terkompilasi" : "no steps compiled",
    },
  ];

  const passCount = checks.filter((c) => c.pass).length;
  const score = Math.round((passCount / checks.length) * 100);
  const verdict =
    score >= 80
      ? t("reviewer.verdict.excellent")
      : score >= 60
        ? t("reviewer.verdict.pass")
        : t("reviewer.verdict.needsWork");

  return {
    agent: "reviewer",
    agentName: t("agents.reviewer"),
    headline: `${t("reviewer.score", { score })} — ${verdict}`,
    sections: [
      {
        heading: goal ? t("reviewer.goal", { goal }) : (locale === "id" ? "Draf tanpa tujuan" : "Draft without a goal"),
        body: locale === "id" ? `Sumber: ${workflow.source}` : `Source: ${workflow.source}`,
      },
      {
        heading: t("reviewer.checklist"),
        body: checks.map((c) => `${c.pass ? "✓" : "✗"} ${c.label}`).join("\n"),
        items: checks.filter((c) => c.note).map((c) => `${c.label} — ${c.note}`),
      },
    ],
    engineUsed: "command-library + safety-engine",
    provenance: "engine",
    confidence: "derived",
    nextPrompt: score < 60 ? t("reviewer.next") : undefined,
  };
}

// ---- progress ----

function agentProgress(
  input: string,
  opts: { locale: Locale; progress?: AbilityProfile; level?: LearningLevel },
): AgentAnswer {
  const locale = opts.locale;
  const t = (k: string, vars?: Record<string, string | number>) => companionText(locale, k, vars);
  const profile = opts.progress;

  if (!profile) {
    return {
      agent: "progress",
      agentName: t("agents.progress"),
      headline: locale === "id" ? "Belum ada progres tercatat" : "No progress recorded yet",
      sections: [{ heading: t("progress.overall", { percent: 0 }), body: t("progress.missing") }],
      engineUsed: "ability-profile",
      provenance: "local_storage",
      confidence: "insufficient_data",
      nextPrompt: locale === "id" ? "Coba level dulu — mis. L2" : "Attempt a level — e.g. L2",
    };
  }

  const overall = overallReadiness(profile);
  const target = opts.level;
  const rec = recommendNextLevel(profile);

  const sections: AgentSection[] = [];
  if (target) {
    const r = levelReadiness(profile, target);
    sections.push({
      heading: t("progress.level", {
        level: target,
        percent: r.percent,
        label: t(`progress.label.${r.label}`),
      }),
      body: t(`progress.next.${r.label}`),
    });
  } else {
    sections.push({ heading: t("progress.overall", { percent: overall }), body: t("progress.intro") });
  }
  sections.push({
    heading: target
      ? t("progress.recommend", { level: target })
      : t("progress.recommend", { level: rec ?? "—" }),
    body: rec ? t("progress.recommend", { level: rec }) : t("progress.recommendNone"),
  });

  return {
    agent: "progress",
    agentName: t("agents.progress"),
    headline: t("progress.overall", { percent: overall }),
    sections,
    engineUsed: "ability-profile",
    provenance: "local_storage",
    confidence: "derived",
    nextPrompt: rec ? t("progress.recommend", { level: rec }) : undefined,
  };
}

// ---- orchestrator ----

export function runCompanion(
  agent: CompanionAgentId,
  input: string,
  ctx: {
    locale?: Locale;
    lesson?: LessonContext;
    hintDepth?: 1 | 2 | 3;
    workflow?: CompiledWorkflow;
    goal?: string;
    progress?: AbilityProfile;
    level?: LearningLevel;
  } = {},
): AgentAnswer {
  const locale = ctx.locale ?? "en";
  switch (agent) {
    case "mentor":
      return agentMentor(input, { locale, lesson: ctx.lesson, hintDepth: ctx.hintDepth });
    case "analyst":
      return agentAnalyst(input, { locale, workflow: ctx.workflow });
    case "reviewer":
      return agentReviewer(input, { locale, workflow: ctx.workflow, goal: ctx.goal });
    case "progress":
      return agentProgress(input, { locale, progress: ctx.progress, level: ctx.level });
  }
}

export function runRoute(
  input: string,
  ctx: {
    locale?: Locale;
    lesson?: LessonContext;
    hintDepth?: 1 | 2 | 3;
    workflow?: CompiledWorkflow;
    goal?: string;
    progress?: AbilityProfile;
    level?: LearningLevel;
  } = {},
): { answers: AgentAnswer[]; route: CompanionRoute } {
  const route = routeCompanion(input);
  const agents = route.agents.length > 0 ? route.agents : (["mentor"] as CompanionAgentId[]);
  const answers = agents.map((a) => runCompanion(a, input, ctx));
  return { answers, route };
}
