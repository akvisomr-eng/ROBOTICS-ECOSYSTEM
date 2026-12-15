import type { Metadata } from "next";
import Link from "next/link";
import { HeaderAuth } from "@robotics/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "Robotics Advanced R&D Lab",
  description:
    "Professional robotics engineering: assemblies, compatibility, simulation, benchmarks and research workflows.",
};

const NAV = [
  { href: "/", label: "Workspace" },
  { href: "/compatibility", label: "Compatibility" },
  { href: "/assembly", label: "Assembly & BOM" },
  { href: "/simulation", label: "Simulation" },
  { href: "/copilot", label: "Copilot" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="rnd-header">
          <div className="brand">
            <span className="brand-mark" aria-hidden>
              ⬢
            </span>
            <div>
              <strong>Robotics Advanced R&amp;D Lab</strong>
              <div className="brand-sub">Design · Simulate · Validate · Deploy</div>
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
            <HeaderAuth accent="#e2e8f0" />
          </div>
        </header>
        <main className="rnd-main">{children}</main>
        <footer className="rnd-footer">
          Robotics Advanced R&amp;D Lab — professional engineering product of ROBOTICS ECOSYSTEM.
          Shares identity, catalog and safety core with the EDU Simulator.
        </footer>
      </body>
    </html>
  );
}
