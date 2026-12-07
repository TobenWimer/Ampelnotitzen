// Datenmodell des Projekt-Tabs, geteilt von Server und Oberflaeche (keine Server-Importe hier).
// Fortschritt wird nach Dauer gewichtet; eine Aufgabe ohne Dauer zaehlt als 1 Stunde.

export const CATEGORIES = ["programmieren", "schule", "privat"] as const;
export const PRIORITIES = ["hoch", "mittel", "niedrig"] as const;
export const TASK_STATUSES = ["offen", "in_arbeit", "abnahme", "erledigt"] as const;
export const ASSIGNEES = ["timon", "claude"] as const;

export type Category = (typeof CATEGORIES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type Assignee = (typeof ASSIGNEES)[number];

export type Project = {
  id: string;
  name: string;
  category: Category;
  dueDate: string | null; // YYYY-MM-DD
  archived: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Task = {
  id: string;
  projectId: string;
  title: string;
  hours: number | null;
  plannedDate: string | null; // an diesem Tag machen
  dueDate: string | null; // bis dann fertig (Frist)
  timeless: boolean; // bewusst ohne Termin, soll nie eingeplant werden (anders als "noch nicht geplant")
  priority: Priority;
  status: TaskStatus;
  assignee: Assignee;
  note: string;
  createdAt: string;
  updatedAt: string;
};

export type HistoryEntry = {
  id: string;
  projectId: string;
  taskId: string | null;
  actor: Assignee;
  text: string;
  at: string;
};

export const CATEGORY_LABEL: Record<Category, string> = { programmieren: "Programmieren", schule: "Schule", privat: "Privates" };
export const CATEGORY_COLOR: Record<Category, string> = { programmieren: "#22d3ee", schule: "#a78bfa", privat: "#34d399" };
export const STATUS_LABEL: Record<TaskStatus, string> = { offen: "Offen", in_arbeit: "In Arbeit", abnahme: "Zur Abnahme", erledigt: "Erledigt" };
export const PRIORITY_LABEL: Record<Priority, string> = { hoch: "Hoch", mittel: "Mittel", niedrig: "Niedrig" };
export const ASSIGNEE_LABEL: Record<Assignee, string> = { timon: "Timon", claude: "Claude" };

const PRIORITY_RANK: Record<Priority, number> = { hoch: 0, mittel: 1, niedrig: 2 };

// Heutiges Datum in Zuercher Zeit als YYYY-MM-DD
export function todayZurich(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Zurich" });
}

export const weightOf = (t: Task) => t.hours ?? 1;
export const isOverdue = (t: Task, today: string) => t.status !== "erledigt" && !!t.dueDate && t.dueDate < today;

// Das Datum, das zuerst kommt: geplanter Tag oder Frist
export function nextDate(t: Task): string | null {
  if (t.plannedDate && t.dueDate) return t.plannedDate < t.dueDate ? t.plannedDate : t.dueDate;
  return t.plannedDate ?? t.dueDate;
}

// "am Di., 08.12." bzw. "bis Fr., 11.12." fuer die Anzeige
export function dateLabels(t: Task): string[] {
  return [t.plannedDate ? `am ${formatDate(t.plannedDate)}` : null, t.dueDate ? `bis ${formatDate(t.dueDate)}` : null].filter((x): x is string => !!x);
}

// Offene zuerst (ueberfaellig, dann Datum, dann Prioritaet), Erledigte ans Ende
export function sortTasks(tasks: Task[], today: string): Task[] {
  return [...tasks].sort((a, b) => {
    const done = Number(a.status === "erledigt") - Number(b.status === "erledigt");
    if (done) return done;
    const overdue = Number(isOverdue(b, today)) - Number(isOverdue(a, today));
    if (overdue) return overdue;
    const date = (nextDate(a) ?? "9999").localeCompare(nextDate(b) ?? "9999");
    if (date) return date;
    const prio = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (prio) return prio;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export type ProjectStats = {
  total: number;
  open: number;
  done: number;
  percent: number;
  remainingHours: number;
  overdue: number;
  next: Task | null;
};

export function statsOf(tasks: Task[], today: string): ProjectStats {
  const totalWeight = tasks.reduce((sum, t) => sum + weightOf(t), 0);
  const openTasks = tasks.filter((t) => t.status !== "erledigt");
  const openWeight = openTasks.reduce((sum, t) => sum + weightOf(t), 0);
  return {
    total: tasks.length,
    open: openTasks.length,
    done: tasks.length - openTasks.length,
    percent: totalWeight > 0 ? Math.round(((totalWeight - openWeight) / totalWeight) * 100) : 0,
    remainingHours: Math.round(openWeight * 100) / 100,
    overdue: openTasks.filter((t) => isOverdue(t, today)).length,
    next: sortTasks(openTasks, today)[0] ?? null,
  };
}

export function formatDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("de-CH", { timeZone: "UTC", weekday: "short", day: "2-digit", month: "2-digit" });
}
