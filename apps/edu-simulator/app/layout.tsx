import type { Metadata } from "next";
import Link from "next/link";
import { HeaderAuth } from "@robotics/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "Robotics EDU Simulator",
  description:
    "Robotics education platform — curriculum L0–L8, virtual labs, projects and assessment.",
};

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/curriculum", label: "Curriculum" },
  { href: "/parts", label: "Parts Lab" },
  { href: "/commands", label: "Command Lab" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="edu-header">
          <div className="brand">
            <span className="brand-mark" aria-hidden>
              ◈
            </span>
            <div>
              <strong>Robotics EDU Simulator</strong>
              <div className="brand-sub">Learn · Build · Experiment</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
            <nav>
              {NAV.map((n) => (
                <Link key={n.href} href={n.href}>
                  {n.label}
                </Link>
              ))}
            </nav>
            <HeaderAuth accent="#ffffff" />
          </div>
        </header>
        <main className="edu-main">{children}</main>
        <footer className="edu-footer">
          Robotics EDU Simulator — one of two products on the ROBOTICS ECOSYSTEM platform. Core
          engines are shared with the Advanced R&amp;D Lab.
        </footer>
      </body>
    </html>
  );
}
