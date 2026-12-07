"use client";

// Projekt-Reaktor: jede Aufgabe ist ein Ringsegment (Breite nach Stunden). Erledigte leuchten in der
// Projektfarbe und fuellen den Ring von oben im Uhrzeigersinn. Antippen eines Segments oeffnet die
// Aufgabe, Antippen des Kerns wechselt zwischen Prozent und Reststunden.

import { useState } from "react";
import { isOverdue, weightOf, type ProjectStats, type Task } from "@/lib/projectsModel";

const C = 100;
const R = 74;
const TICKS = Array.from({ length: 60 }, (_, i) => i * 6);

function point(deg: number, r: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return `${(C + r * Math.cos(rad)).toFixed(2)} ${(C + r * Math.sin(rad)).toFixed(2)}`;
}

function arc(from: number, to: number) {
  return `M ${point(from, R)} A ${R} ${R} 0 ${to - from > 180 ? 1 : 0} 1 ${point(to, R)}`;
}

export function ProjectReactor({
  tasks,
  stats,
  color,
  today,
  onPick,
}: {
  tasks: Task[];
  stats: ProjectStats;
  color: string;
  today: string;
  onPick: (taskId: string) => void;
}) {
  const [showHours, setShowHours] = useState(false);

  const rank = (t: Task) => (t.status === "erledigt" ? 0 : t.status === "abnahme" ? 1 : t.status === "in_arbeit" ? 2 : 3);
  const ordered = [...tasks].sort((a, b) => rank(a) - rank(b) || a.createdAt.localeCompare(b.createdAt));
  const total = ordered.reduce((sum, t) => sum + weightOf(t), 0);
  const gap = ordered.length > 1 ? Math.min(3, 120 / ordered.length) : 0;

  let angle = 0;
  const segments = ordered.map((t) => {
    const sweep = (weightOf(t) / total) * 360;
    const from = angle + gap / 2;
    // Ein Vollkreis laesst sich nicht als einzelner Bogen zeichnen, daher knapp darunter bleiben
    const to = Math.max(from + 0.6, angle + Math.min(sweep, 359.9) - gap / 2);
    angle += sweep;
    const done = t.status === "erledigt";
    const active = t.status === "in_arbeit" || t.status === "abnahme";
    const stroke = done ? color : isOverdue(t, today) ? "#fb7185" : active ? "#fbbf24" : "#155e75";
    return { t, d: arc(from, to), stroke, done, active };
  });

  const complete = stats.total > 0 && stats.open === 0;

  return (
    <div className="relative mx-auto w-64 h-64 sm:w-72 sm:h-72" style={{ filter: `drop-shadow(0 0 ${complete ? 26 : 14}px ${color}55)` }}>
      <svg viewBox="0 0 200 200" className="w-full h-full overflow-visible">
        <defs>
          <radialGradient id="reactor-core">
            <stop offset="0%" stopColor={color} stopOpacity="0.55" />
            <stop offset="55%" stopColor={color} stopOpacity="0.12" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* aeussere Skala, sehr langsam drehend */}
        <g className="reactor-spin">
          {TICKS.map((deg) => (
            <line key={deg} x1={C} y1={4} x2={C} y2={deg % 30 === 0 ? 12 : 8} stroke={color} strokeOpacity={deg % 30 === 0 ? 0.55 : 0.2} strokeWidth="1" transform={`rotate(${deg} ${C} ${C})`} />
          ))}
        </g>
        <circle className="reactor-spin-rev" cx={C} cy={C} r="88" fill="none" stroke={color} strokeOpacity="0.28" strokeWidth="1" strokeDasharray="40 22 6 22" />

        {/* Aufgabensegmente */}
        {segments.length === 0 && <circle cx={C} cy={C} r={R} fill="none" stroke="#155e75" strokeOpacity="0.35" strokeWidth="12" strokeDasharray="3 6" />}
        {segments.map((s) => (
          <path
            key={s.t.id}
            d={s.d}
            fill="none"
            stroke={s.stroke}
            strokeWidth="12"
            className={`cursor-pointer outline-none ${s.active ? "reactor-pulse" : ""}`}
            style={{ filter: s.done ? `drop-shadow(0 0 3px ${color})` : undefined, transition: "stroke 0.8s ease" }}
            role="button"
            tabIndex={0}
            aria-label={s.t.title}
            onClick={() => onPick(s.t.id)}
            onKeyDown={(e) => e.key === "Enter" && onPick(s.t.id)}
          >
            <title>{s.t.title}</title>
          </path>
        ))}

        <circle className="reactor-spin" cx={C} cy={C} r="60" fill="none" stroke={color} strokeOpacity="0.35" strokeWidth="1" strokeDasharray="2 5" />
        <circle className="reactor-breathe" cx={C} cy={C} r="58" fill="url(#reactor-core)" />
        <circle className="reactor-spin-rev" cx={C} cy={C} r="47" fill="none" stroke={color} strokeOpacity="0.5" strokeWidth="2" strokeDasharray="60 38" />
      </svg>

      <button
        onClick={() => setShowHours((v) => !v)}
        className="absolute inset-[27%] rounded-full flex flex-col items-center justify-center"
        title={showHours ? "Prozent zeigen" : "Reststunden zeigen"}
      >
        <span className="text-3xl sm:text-4xl font-bold tabular-nums text-cyan-50" style={{ textShadow: `0 0 14px ${color}` }}>
          {showHours ? stats.remainingHours : stats.percent}
          <span className="text-base ml-0.5">{showHours ? "h" : "%"}</span>
        </span>
        <span className="text-[9px] tracking-[0.25em] uppercase mt-0.5" style={{ color }}>
          {complete ? "Komplett" : showHours ? "Rest" : "Fertig"}
        </span>
      </button>

      <style>{`
        .reactor-spin { transform-origin: 100px 100px; animation: reactor-turn 60s linear infinite; }
        .reactor-spin-rev { transform-origin: 100px 100px; animation: reactor-turn 85s linear infinite reverse; }
        .reactor-breathe { animation: reactor-fade 5.5s ease-in-out infinite; }
        .reactor-pulse { animation: reactor-fade 3.2s ease-in-out infinite; }
        @keyframes reactor-turn { to { transform: rotate(360deg); } }
        @keyframes reactor-fade { 0%, 100% { opacity: 1; } 50% { opacity: 0.55; } }
        @media (prefers-reduced-motion: reduce) {
          .reactor-spin, .reactor-spin-rev, .reactor-breathe, .reactor-pulse { animation: none; }
        }
      `}</style>
    </div>
  );
}
