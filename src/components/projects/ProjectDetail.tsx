"use client";

// Ein Projekt: Uebersicht, Schnellerfassung, Aufgaben (aufklappbar zum Bearbeiten) und Verlauf.

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import {
  ASSIGNEES,
  ASSIGNEE_LABEL,
  CATEGORY_COLOR,
  PRIORITIES,
  PRIORITY_LABEL,
  STATUS_LABEL,
  TASK_STATUSES,
  formatDate,
  isOverdue,
  sortTasks,
  statsOf,
  todayZurich,
  type HistoryEntry,
  type Project,
  type Task,
} from "@/lib/projectsModel";
import { ProgressBar, fieldStyle } from "./ProjectShell";

type TaskData = Partial<Pick<Task, "title" | "dueDate" | "priority" | "status" | "assignee" | "note">> & { hours?: string | number | null };

type Handlers = {
  onCreateTask: (data: TaskData) => Promise<boolean>;
  onUpdateTask: (id: string, data: TaskData) => Promise<boolean>;
  onDeleteTask: (id: string) => Promise<boolean>;
  onArchive: (archived: boolean) => Promise<boolean>;
  onLoadHistory: () => Promise<HistoryEntry[]>;
};

const PRIORITY_COLOR = { hoch: "#fb7185", mittel: "#fbbf24", niedrig: "#67e8f9" } as const;

function Stat({ label, value, warn }: { label: string; value: string | number; warn?: boolean }) {
  return (
    <div className="hud-panel rounded-xl px-3 py-2.5 text-center">
      <p className={`relative z-10 text-lg font-bold tabular-nums ${warn ? "text-rose-300" : "text-cyan-50"}`}>{value}</p>
      <p className="relative z-10 text-[9px] tracking-[0.15em] uppercase text-cyan-400/60">{label}</p>
    </div>
  );
}

function TaskRow({ task, today, busy, handlers }: { task: Task; today: string; busy: boolean; handlers: Handlers }) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draft, setDraft] = useState<Task>(task);
  const [hours, setHours] = useState(task.hours?.toString() ?? "");
  const done = task.status === "erledigt";
  const overdue = isOverdue(task, today);

  function toggleOpen() {
    if (!open) {
      // Beim Aufklappen den aktuellen Stand uebernehmen (Claude kann inzwischen etwas geaendert haben)
      setDraft(task);
      setHours(task.hours?.toString() ?? "");
      setConfirmDelete(false);
    }
    setOpen(!open);
  }

  async function save() {
    const ok = await handlers.onUpdateTask(task.id, {
      title: draft.title,
      hours,
      dueDate: draft.dueDate,
      priority: draft.priority,
      status: draft.status,
      assignee: draft.assignee,
      note: draft.note,
    });
    if (ok) setOpen(false);
  }

  const meta = [
    task.dueDate ? formatDate(task.dueDate) : null,
    task.hours ? `${task.hours} h` : null,
    task.assignee === "claude" ? "Claude" : null,
    task.status === "in_arbeit" || task.status === "abnahme" ? STATUS_LABEL[task.status] : null,
    task.note ? "Notiz" : null,
  ].filter(Boolean);

  return (
    <li className="rounded-xl border border-cyan-400/15 bg-black/30">
      <div className="flex items-center gap-3 px-3 py-2.5">
        <button
          onClick={() => handlers.onUpdateTask(task.id, { status: done ? "offen" : "erledigt" })}
          disabled={busy}
          aria-label={done ? "Wieder öffnen" : "Als erledigt markieren"}
          className="shrink-0 w-6 h-6 rounded-full border flex items-center justify-center"
          style={{ borderColor: done ? "#34d399" : PRIORITY_COLOR[task.priority], background: done ? "rgba(52,211,153,0.2)" : "transparent" }}
        >
          {done && <Check size={13} className="text-emerald-300" />}
        </button>
        <button onClick={toggleOpen} className="flex-1 min-w-0 text-left" aria-expanded={open}>
          <p className={`text-sm break-words ${done ? "line-through text-cyan-200/35" : "text-cyan-50"}`}>{task.title}</p>
          {meta.length > 0 && <p className={`text-[11px] mt-0.5 ${overdue ? "text-rose-300" : "text-cyan-200/45"}`}>{(overdue ? ["überfällig", ...meta] : meta).join(" · ")}</p>}
        </button>
      </div>

      {open && (
        <div className="px-3 pb-3 flex flex-col gap-2 border-t border-cyan-400/10 pt-3">
          <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className="hud-input" style={fieldStyle} aria-label="Titel" />
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-cyan-400/60">
              Datum
              <input type="date" value={draft.dueDate ?? ""} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value || null })} className="hud-input" style={fieldStyle} />
            </label>
            <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-cyan-400/60">
              Dauer (Stunden)
              <input type="number" inputMode="decimal" min="0" step="0.25" value={hours} onChange={(e) => setHours(e.target.value)} className="hud-input" style={fieldStyle} />
            </label>
            <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-cyan-400/60">
              Priorität
              <select value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value as Task["priority"] })} className="hud-input" style={fieldStyle}>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-cyan-400/60">
              Status
              <select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as Task["status"] })} className="hud-input" style={fieldStyle}>
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-cyan-400/60 col-span-2">
              Wer
              <select value={draft.assignee} onChange={(e) => setDraft({ ...draft, assignee: e.target.value as Task["assignee"] })} className="hud-input" style={fieldStyle}>
                {ASSIGNEES.map((a) => (
                  <option key={a} value={a}>{ASSIGNEE_LABEL[a]}</option>
                ))}
              </select>
            </label>
          </div>
          <textarea value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} rows={3} placeholder="Notiz" className="hud-input resize-y" style={fieldStyle} />
          <div className="flex justify-between gap-2">
            <button
              onClick={() => (confirmDelete ? handlers.onDeleteTask(task.id) : setConfirmDelete(true))}
              disabled={busy}
              className="hud-btn hud-btn-danger"
            >
              {confirmDelete ? "Wirklich löschen" : "Löschen"}
            </button>
            <button onClick={save} disabled={busy || !draft.title.trim()} className="hud-btn hud-btn-primary">
              Speichern
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

export function ProjectDetail({ project, tasks, busy, ...handlers }: { project: Project; tasks: Task[]; busy: boolean } & Handlers) {
  const [title, setTitle] = useState("");
  const [hours, setHours] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [history, setHistory] = useState<HistoryEntry[] | null>(null);
  const today = todayZurich();
  const s = statsOf(tasks, today);
  const color = CATEGORY_COLOR[project.category];

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    if (await handlers.onCreateTask({ title, hours: hours || null, dueDate: dueDate || null })) {
      setTitle("");
      setHours("");
      setDueDate("");
    }
  }

  return (
    <>
      <div className="grid grid-cols-4 gap-2 mb-3">
        <Stat label="Fertig" value={`${s.percent}%`} />
        <Stat label="Offen" value={s.open} />
        <Stat label="Erledigt" value={s.done} />
        <Stat label="Rest h" value={s.remainingHours} />
      </div>
      <ProgressBar percent={s.percent} color={color} />
      <p className="mt-2 mb-5 text-xs text-cyan-200/45">
        {project.dueDate ? `Frist ${formatDate(project.dueDate)}` : "Ohne Frist"}
        {s.overdue > 0 && <span className="text-rose-300"> · {s.overdue} überfällig</span>}
      </p>

      <form onSubmit={add} className="hud-panel rounded-2xl p-3 mb-4">
        <div className="relative z-10 flex flex-col gap-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Neue Aufgabe" className="hud-input" style={fieldStyle} />
          <div className="flex gap-2">
            <input type="number" inputMode="decimal" min="0" step="0.25" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="h" aria-label="Dauer in Stunden" className="hud-input w-20" style={fieldStyle} />
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} aria-label="Datum" className="hud-input flex-1" style={fieldStyle} />
            <button type="submit" disabled={busy || !title.trim()} className="hud-btn hud-btn-primary !px-3" aria-label="Aufgabe hinzufügen">
              <Plus size={16} />
            </button>
          </div>
        </div>
      </form>

      {tasks.length === 0 ? (
        <p className="text-sm text-cyan-200/50 text-center py-8">Noch keine Aufgaben.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {sortTasks(tasks, today).map((t) => (
            <TaskRow key={t.id} task={t} today={today} busy={busy} handlers={handlers} />
          ))}
        </ul>
      )}

      <div className="mt-8 flex items-center justify-between">
        <button
          onClick={async () => setHistory(history ? null : await handlers.onLoadHistory())}
          className="text-[11px] tracking-[0.2em] uppercase text-cyan-400/50 hover:text-cyan-300"
        >
          Verlauf {history ? "▲" : "▼"}
        </button>
        <button onClick={() => handlers.onArchive(!project.archived)} disabled={busy} className="text-[11px] tracking-[0.2em] uppercase text-cyan-400/40 hover:text-cyan-300">
          {project.archived ? "Reaktivieren" : "Archivieren"}
        </button>
      </div>
      {history && (
        <ul className="mt-3 flex flex-col gap-1">
          {history.length === 0 && <li className="text-xs text-cyan-200/40">Noch nichts.</li>}
          {history.map((h) => (
            <li key={h.id} className="text-[11px] text-cyan-200/45">
              {new Date(h.at).toLocaleString("de-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} · {ASSIGNEE_LABEL[h.actor]} · {h.text}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
