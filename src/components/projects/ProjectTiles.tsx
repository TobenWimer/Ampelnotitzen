"use client";

// Startansicht: eine Kachel je Projekt mit Fortschritt und naechster Aufgabe.

import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import {
  CATEGORIES,
  CATEGORY_COLOR,
  CATEGORY_LABEL,
  dateLabels,
  formatDate,
  statsOf,
  todayZurich,
  type Category,
  type Project,
  type Task,
} from "@/lib/projectsModel";
import { ProgressBar, fieldStyle } from "./ProjectShell";

function Tile({ project, tasks, today }: { project: Project; tasks: Task[]; today: string }) {
  const s = statsOf(tasks, today);
  const color = CATEGORY_COLOR[project.category];
  return (
    <Link href={`/projekte/${project.id}`} className="hud-panel hud-panel-hover relative rounded-2xl p-5 block" style={{ borderColor: `${color}44` }}>
      <span className="hud-corner hud-corner-tl" style={{ borderColor: color }} />
      <span className="hud-corner hud-corner-br" style={{ borderColor: color }} />
      <div className="relative z-10">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-bold tracking-wide uppercase text-cyan-50 truncate">{project.name}</h2>
            <p className="text-[10px] tracking-[0.2em] uppercase mt-0.5" style={{ color }}>
              {CATEGORY_LABEL[project.category]}
              {project.dueDate ? ` · bis ${formatDate(project.dueDate)}` : ""}
            </p>
          </div>
          <span className="text-2xl font-bold tabular-nums" style={{ color }}>
            {s.percent}%
          </span>
        </div>
        <div className="mt-3">
          <ProgressBar percent={s.percent} color={color} />
        </div>
        <p className="mt-3 text-xs text-cyan-200/60">
          {s.total === 0 ? "Noch keine Aufgaben" : `${s.open} offen · ${s.done} erledigt · noch ${s.remainingHours} h`}
        </p>
        {s.next && (
          <p className="mt-1 text-xs text-cyan-200/40 truncate">
            nächstes: {s.next.title}
            {dateLabels(s.next).length > 0 ? `, ${dateLabels(s.next)[0]}` : ""}
          </p>
        )}
        {s.overdue > 0 && <p className="mt-1 text-xs text-rose-300">{s.overdue} überfällig</p>}
      </div>
    </Link>
  );
}

export function ProjectTiles({
  projects,
  tasks,
  busy,
  onCreate,
}: {
  projects: Project[];
  tasks: Task[];
  busy: boolean;
  onCreate: (data: { name: string; category: Category; dueDate: string | null }) => Promise<boolean>;
}) {
  const [adding, setAdding] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("programmieren");
  const [dueDate, setDueDate] = useState("");
  const today = todayZurich();
  const active = projects.filter((p) => !p.archived);
  const archived = projects.filter((p) => p.archived);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || busy) return;
    if (await onCreate({ name, category, dueDate: dueDate || null })) {
      setName("");
      setDueDate("");
      setAdding(false);
    }
  }

  const tasksOf = (id: string) => tasks.filter((t) => t.projectId === id);

  return (
    <>
      <div className="flex justify-end mb-4">
        <button onClick={() => setAdding((v) => !v)} className="hud-btn hud-btn-outline">
          <Plus size={14} className="inline -mt-0.5 mr-1" />
          Neues Projekt
        </button>
      </div>

      {adding && (
        <form onSubmit={submit} className="hud-panel rounded-2xl p-4 mb-5">
          <div className="relative z-10 flex flex-col gap-2">
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Name des Projekts" className="hud-input" style={fieldStyle} />
            <div className="flex gap-2">
              <select value={category} onChange={(e) => setCategory(e.target.value as Category)} className="hud-input flex-1" style={fieldStyle} aria-label="Kategorie">
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABEL[c]}
                  </option>
                ))}
              </select>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="hud-input flex-1" style={fieldStyle} aria-label="Frist (optional)" />
            </div>
            <button type="submit" disabled={busy || !name.trim()} className="hud-btn hud-btn-primary">
              Anlegen
            </button>
          </div>
        </form>
      )}

      {active.length === 0 && !adding && <p className="text-sm text-cyan-200/50 text-center py-12">Noch kein Projekt. Leg das erste an.</p>}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {active.map((p) => (
          <Tile key={p.id} project={p} tasks={tasksOf(p.id)} today={today} />
        ))}
      </div>

      {archived.length > 0 && (
        <div className="mt-8">
          <button onClick={() => setShowArchived((v) => !v)} className="text-[11px] tracking-[0.2em] uppercase text-cyan-400/50 hover:text-cyan-300">
            Archiv ({archived.length}) {showArchived ? "▲" : "▼"}
          </button>
          {showArchived && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3 opacity-60">
              {archived.map((p) => (
                <Tile key={p.id} project={p} tasks={tasksOf(p.id)} today={today} />
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
