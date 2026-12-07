"use client";

// Gemeinsamer Rahmen des Projekt-Tabs: Hintergrund und die einheitliche Kopfzeile der Module.

import Link from "next/link";
import HudGlobalStyles from "@/components/hud/HudGlobalStyles";

export function ProjectShell({
  title,
  backHref,
  error,
  children,
}: {
  title: string;
  backHref: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen hud-bg text-cyan-50 flex flex-col relative overflow-hidden font-mono">
      <div className="hud-grid pointer-events-none absolute inset-0" />
      <header className="relative z-10 w-full flex items-center gap-3 px-4 sm:px-6 py-4 border-b border-cyan-400/20 bg-black/20 backdrop-blur-sm">
        <Link href={backHref} className="text-xs tracking-widest text-cyan-400/70 hover:text-cyan-300 transition uppercase shrink-0">
          ← Zurück
        </Link>
        <span className="text-cyan-400/20">|</span>
        <h1 className="hud-title text-lg font-bold text-cyan-100 uppercase truncate">{title}</h1>
      </header>
      <main className="relative z-10 flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6">
        {error && <p className="mb-4 text-xs text-rose-300 border border-rose-400/40 rounded-xl px-3 py-2">{error}</p>}
        {children}
      </main>
      <HudGlobalStyles />
    </div>
  );
}

export function ProgressBar({ percent, color }: { percent: number; color: string }) {
  return (
    <div className="h-1.5 w-full rounded-full bg-cyan-400/10 overflow-hidden" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${percent}%`, background: color, boxShadow: `0 0 8px ${color}99` }} />
    </div>
  );
}

// Einheitlicher Stil fuer Eingabefelder: 16px verhindert das Zoomen auf dem iPhone
export const fieldStyle: React.CSSProperties = { fontSize: 16, colorScheme: "dark", minWidth: 0 };
