"use client";

// Ein Projekt: Uebersicht, Schnellerfassung, Aufgaben (aufklappbar zum Bearbeiten) und Verlauf.

import { useState } from "react";
import { ProjectReactor } from "./ProjectReactor";
import { Check, Plus } from "lucide-react";
import {
  ASSIGNEES,
  ASSIGNEE_LABEL,
  CATEGORY_COLOR,
  PRIORITIES,
  PRIORITY_LABEL,
  STATUS_LABEL,
  TASK_STATUSES,
  dateLabels,
  formatDate,
  isOverdue,
  sortTasks,
  statsOf,
  todayZurich,
  type HistoryEntry,
  type Project,
  type Task,
} from "@/lib/projectsModel";
import { fieldStyle } from "./ProjectShell";

type TaskData = Partial<Pick<Task, "title" | "plannedDate" | "dueDate" | "timeless" | "priority" | "status" | "assignee" | "note">> & { hours?: string | number | null };

type Handlers = {
  onCreateTask: (data: TaskData) => Promise<boolean>;
  onUpdateTask: (id: string, data: TaskData) => Promise<boolean>;
  onDeleteTask: (id: string) => Promise<boolean>;
  onArchive: (archived: boolean) => Promise<boolean>;
  onLoadHistory: () => Promise<HistoryEntry[]>;
};

const PRIORITY_COLOR = { hoch: "#fb7185", mittel: "#fbbf24", niedrig: "#67e8f9" } as const;

type Filter = "offen" | "erledigt" | "ueberfaellig" | null;

function Chip({ label, value, active, warn, onClick }: { label: string; value: string | number; active?: boolean; warn?: boolean; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      aria-pressed={active}
      className={`rounded-xl px-2 py-2 text-center border transition ${active ? "border-cyan-300/70 bg-cyan-400/10" : "border-cyan-400/15 bg-black/30"} ${onClick ? "" : "cursor-default"}`}
    >
      <span className={`block text-lg font-bold tabular-nums ${warn ? "text-rose-300" : "text-cyan-50"}`}>{value}</span>
      <span className="block text-[9px] tracking-[0.15em] uppercase text-cyan-400/60">{label}</span>
    </button>
  );
}

type DateMode = "bis" | "am" | "zeitlos";
const DATE_MODES: { value: DateMode; label: string }[] = [
  { value: "bis", label: "Bis" },
  { value: "am", label: "Am" },
  { value: "zeitlos", label: "Zeitlos" },
];

// Schiebeschalter mit gleitender Markierung
function Slider<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  const index = options.findIndex((o) => o.value === value);
  return (
    <div className="relative grid rounded-xl border border-cyan-400/30 bg-black/40 p-0.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }} role="radiogroup" aria-label={label}>
      <span
        className="absolute top-0.5 bottom-0.5 left-0.5 rounded-[10px] bg-cyan-400/25 transition-transform duration-300"
        style={{ width: `calc((100% - 4px) / ${options.length})`, transform: `translateX(${index * 100}%)`, boxShadow: "0 0 10px rgba(34,211,238,0.35)" }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`relative z-10 text-xs uppercase tracking-wider py-2 px-1 ${value === o.value ? "text-cyan-50" : "text-cyan-300/50"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const labelClass = "flex flex-col gap-1 text-[10px] uppercase tracking-wider text-cyan-400/60 min-w-0";

// Wird beim Aufklappen neu eingehaengt und uebernimmt so den aktuellen Stand der Aufgabe
function TaskEditor({ task, busy, handlers, onClose }: { task: Task; busy: boolean; handlers: Handlers; onClose: () => void }) {
  const [draft, setDraft] = useState<Task>(task);
  const [hours, setHours] = useState(task.hours?.toString() ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function save() {
    const ok = await handlers.onUpdateTask(task.id, {
      title: draft.title,
      hours,
      plannedDate: draft.timeless ? null : draft.plannedDate,
      dueDate: draft.timeless ? null : draft.dueDate,
      timeless: draft.timeless,
      priority: draft.priority,
      status: draft.status,
      assignee: draft.assignee,
      note: draft.note,
    });
    if (ok) onClose();
  }

  return (
    <div className="px-3 pb-3 flex flex-col gap-2 border-t border-cyan-400/10 pt-3">
      <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className="hud-input" style={fieldStyle} aria-label="Titel" />
      <label className="flex items-center gap-2 text-xs text-cyan-200/70 py-1">
        <input type="checkbox" checked={draft.timeless} onChange={(e) => setDraft({ ...draft, timeless: e.target.checked })} className="w-4 h-4 accent-cyan-400" />
        Zeitlos (kein Termin nötig)
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className={labelClass}>
          Geplant am
          <input type="date" disabled={draft.timeless} value={draft.timeless ? "" : (draft.plannedDate ?? "")} onChange={(e) => setDraft({ ...draft, plannedDate: e.target.value || null })} className="hud-input" style={fieldStyle} />
        </label>
        <label className={labelClass}>
          Fällig bis
          <input type="date" disabled={draft.timeless} value={draft.timeless ? "" : (draft.dueDate ?? "")} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value || null })} className="hud-input" style={fieldStyle} />
        </label>
        <label className={labelClass}>
          Dauer (Stunden)
          <input type="number" inputMode="decimal" min="0" step="0.25" value={hours} onChange={(e) => setHours(e.target.value)} className="hud-input" style={fieldStyle} />
        </label>
        <label className={labelClass}>
          Priorität
          <select value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value as Task["priority"] })} className="hud-input" style={fieldStyle}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Status
          <select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as Task["status"] })} className="hud-input" style={fieldStyle}>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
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
        <button onClick={() => (confirmDelete ? handlers.onDeleteTask(task.id) : setConfirmDelete(true))} disabled={busy} className="hud-btn hud-btn-danger">
          {confirmDelete ? "Wirklich löschen" : "Löschen"}
        </button>
        <button onClick={save} disabled={busy || !draft.title.trim()} className="hud-btn hud-btn-primary">
          Speichern
        </button>
      </div>
    </div>
  );
}

function TaskRow({
  task,
  today,
  busy,
  open,
  onToggle,
  handlers,
}: {
  task: Task;
  today: string;
  busy: boolean;
  open: boolean;
  onToggle: () => void;
  handlers: Handlers;
}) {
  const done = task.status === "erledigt";
  const overdue = isOverdue(task, today);
  const meta = [
    ...dateLabels(task),
    task.timeless ? "zeitlos" : null,
    task.hours ? `${task.hours} h` : null,
    task.assignee === "claude" ? "Claude" : null,
    task.status === "in_arbeit" || task.status === "abnahme" ? STATUS_LABEL[task.status] : null,
    task.note ? "Notiz" : null,
  ].filter(Boolean);

  return (
    <li id={`task-${task.id}`} className={`rounded-xl border bg-black/30 scroll-mt-4 ${open ? "border-cyan-300/50" : "border-cyan-400/15"}`}>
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
        <button onClick={onToggle} className="flex-1 min-w-0 text-left" aria-expanded={open}>
          <p className={`text-sm break-words ${done ? "line-through text-cyan-200/35" : "text-cyan-50"}`}>{task.title}</p>
          {meta.length > 0 && <p className={`text-[11px] mt-0.5 ${overdue ? "text-rose-300" : "text-cyan-200/45"}`}>{(overdue ? ["überfällig", ...meta] : meta).join(" · ")}</p>}
        </button>
      </div>
      {open && <TaskEditor task={task} busy={busy} handlers={handlers} onClose={onToggle} />}
    </li>
  );
}

export function ProjectDetail({ project, tasks, busy, ...handlers }: { project: Project; tasks: Task[]; busy: boolean } & Handlers) {
  const [title, setTitle] = useState("");
  const [hours, setHours] = useState("");
  const [date, setDate] = useState("");
  const [dateMode, setDateMode] = useState<DateMode>("bis");
  const [assignee, setAssignee] = useState<Task["assignee"]>("timon");
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>(null);
  const [history, setHistory] = useState<HistoryEntry[] | null>(null);
  const today = todayZurich();
  const s = statsOf(tasks, today);
  const color = CATEGORY_COLOR[project.category];

  const visible = sortTasks(tasks, today).filter((t) =>
    filter === "offen" ? t.status !== "erledigt" : filter === "erledigt" ? t.status === "erledigt" : filter === "ueberfaellig" ? isOverdue(t, today) : true
  );
  const toggleFilter = (next: Filter) => setFilter((current) => (current === next ? null : next));

  // Segment im Reaktor angetippt: Filter aufheben, Aufgabe aufklappen und hinscrollen
  function pick(taskId: string) {
    setFilter(null);
    setOpenId(taskId);
    requestAnimationFrame(() => document.getElementById(`task-${taskId}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    const dates = dateMode === "zeitlos" ? { timeless: true } : dateMode === "am" ? { plannedDate: date || null } : { dueDate: date || null };
    if (await handlers.onCreateTask({ title, hours: hours || null, assignee, ...dates })) {
      setTitle("");
      setHours("");
      setDate("");
    }
  }

  return (
    <>
      <ProjectReactor tasks={tasks} stats={s} color={color} today={today} onPick={pick} />
      <p className="mt-3 mb-3 text-center text-xs text-cyan-200/45">{project.dueDate ? `Frist ${formatDate(project.dueDate)}` : "Ohne Frist"}</p>
      <div className="grid grid-cols-4 gap-2 mb-5">
        <Chip label="Offen" value={s.open} active={filter === "offen"} onClick={() => toggleFilter("offen")} />
        <Chip label="Erledigt" value={s.done} active={filter === "erledigt"} onClick={() => toggleFilter("erledigt")} />
        <Chip label="Zu spät" value={s.overdue} warn={s.overdue > 0} active={filter === "ueberfaellig"} onClick={() => toggleFilter("ueberfaellig")} />
        <Chip label="Rest h" value={s.remainingHours} />
      </div>

      <form onSubmit={add} className="hud-panel rounded-2xl p-3 mb-4">
        <div className="relative z-10 flex flex-col gap-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Neue Aufgabe" className="hud-input" style={fieldStyle} />
          <Slider label="Art des Datums" options={DATE_MODES} value={dateMode} onChange={setDateMode} />
          <div className="flex gap-2">
            <input
              type="date"
              value={dateMode === "zeitlos" ? "" : date}
              onChange={(e) => setDate(e.target.value)}
              disabled={dateMode === "zeitlos"}
              aria-label={dateMode === "am" ? "Geplant am" : "Fällig bis"}
              className="hud-input flex-1 disabled:opacity-30"
              style={fieldStyle}
            />
            <input type="number" inputMode="decimal" min="0" step="0.25" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="Stunden" aria-label="Dauer in Stunden" className="hud-input w-28" style={fieldStyle} />
          </div>
          <div className="flex gap-2 items-stretch">
            <div className="flex-1">
              <Slider label="Wer macht das" options={ASSIGNEES.map((a) => ({ value: a, label: ASSIGNEE_LABEL[a] }))} value={assignee} onChange={setAssignee} />
            </div>
            <button type="submit" disabled={busy || !title.trim()} className="hud-btn hud-btn-primary">
              <Plus size={14} className="inline -mt-0.5 mr-1" />
              Hinzufügen
            </button>
          </div>
        </div>
      </form>

      {visible.length === 0 ? (
        <p className="text-sm text-cyan-200/50 text-center py-8">{tasks.length === 0 ? "Noch keine Aufgaben." : "Nichts in dieser Auswahl."}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {visible.map((t) => (
            <TaskRow key={t.id} task={t} today={today} busy={busy} open={openId === t.id} onToggle={() => setOpenId(openId === t.id ? null : t.id)} handlers={handlers} />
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
