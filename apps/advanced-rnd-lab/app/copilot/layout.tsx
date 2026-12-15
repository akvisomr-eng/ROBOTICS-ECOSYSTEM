import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI Engineering Copilot — Robotics Advanced R&D Lab",
  description:
    "Explainable, engine-backed AI copilot: teach, design, build, code, debug, test, research, and a permission-gated plan-only autonomous mode.",
};

export default function CopilotLayout({ children }: { children: React.ReactNode }) {
  return children;
}
