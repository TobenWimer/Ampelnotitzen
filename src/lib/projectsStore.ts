// Firestore-Zugriff fuer den Projekt-Tab, nur server-seitig (Admin SDK). Die Sammlungen projects,
// projectTasks und projectHistory sind fuer Clients gesperrt (keine Regel = verboten); der Zugriff
// laeuft ueber /api/projects (requireOwner) und spaeter ueber Claudes MCP-Werkzeuge.
// Jede Aenderung schreibt im selben Batch einen Verlaufseintrag mit Vorher/Nachher (Grundlage fuers Rueckgaengigmachen).

import { adminDb } from "./firebaseAdmin";
import {
  ASSIGNEES,
  CATEGORIES,
  PRIORITIES,
  STATUS_LABEL,
  TASK_STATUSES,
  type Assignee,
  type HistoryEntry,
  type Project,
  type Task,
} from "./projectsModel";

const projects = () => adminDb.collection("projects");
const tasks = () => adminDb.collection("projectTasks");
const history = () => adminDb.collection("projectHistory");

// Fehler, deren Text an den Aufrufer zurueckgegeben werden darf
export class ProjectInputError extends Error {}

type Input = Record<string, unknown>;

function text(value: unknown, field: string, max: number, required: boolean): string {
  const s = typeof value === "string" ? value.trim() : "";
  if (required && !s) throw new ProjectInputError(`${field} fehlt`);
  if (s.length > max) throw new ProjectInputError(`${field} ist zu lang`);
  return s;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], field: string): T {
  if (typeof value === "string" && (allowed as readonly string[]).includes(value)) return value as T;
  throw new ProjectInputError(`${field} ist ungültig`);
}

function dateOrNull(value: unknown, field: string): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))) return value;
  throw new ProjectInputError(`${field} muss YYYY-MM-DD sein`);
}

function hoursOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0 || n > 1000) throw new ProjectInputError("Dauer muss zwischen 0 und 1000 Stunden liegen");
  return Math.round(n * 100) / 100;
}

// Nur die mitgeschickten Felder pruefen und uebernehmen
function projectFields(input: Input): Partial<Project> {
  const out: Partial<Project> = {};
  if ("name" in input) out.name = text(input.name, "Name", 120, true);
  if ("category" in input) out.category = oneOf(input.category, CATEGORIES, "Kategorie");
  if ("dueDate" in input) out.dueDate = dateOrNull(input.dueDate, "Datum");
  if ("archived" in input) out.archived = input.archived === true;
  return out;
}

function taskFields(input: Input): Partial<Task> {
  const out: Partial<Task> = {};
  if ("title" in input) out.title = text(input.title, "Titel", 200, true);
  if ("hours" in input) out.hours = hoursOrNull(input.hours);
  if ("plannedDate" in input) out.plannedDate = dateOrNull(input.plannedDate, "Geplant am");
  if ("dueDate" in input) out.dueDate = dateOrNull(input.dueDate, "Fällig bis");
  if ("priority" in input) out.priority = oneOf(input.priority, PRIORITIES, "Priorität");
  if ("status" in input) out.status = oneOf(input.status, TASK_STATUSES, "Status");
  if ("assignee" in input) out.assignee = oneOf(input.assignee, ASSIGNEES, "Wer");
  if ("note" in input) out.note = text(input.note, "Notiz", 4000, false);
  if ("timeless" in input) out.timeless = input.timeless === true;
  // Zeitlos und Datum schliessen sich aus
  if (out.timeless) {
    out.plannedDate = null;
    out.dueDate = null;
  } else if (out.plannedDate || out.dueDate) {
    out.timeless = false;
  }
  return out;
}

function historyEntry(actor: Assignee, projectId: string, taskId: string | null, message: string, before: unknown, after: unknown) {
  return { actor, projectId, taskId, text: message, before: before ?? null, after: after ?? null, at: new Date().toISOString() };
}

export async function listAll(): Promise<{ projects: Project[]; tasks: Task[] }> {
  const [p, t] = await Promise.all([projects().get(), tasks().get()]);
  return {
    projects: p.docs.map((d) => ({ ...(d.data() as Omit<Project, "id">), id: d.id })).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    // plannedDate und timeless fehlen bei Aufgaben, die vor Einfuehrung der Felder angelegt wurden
    tasks: t.docs.map((d) => {
      const data = d.data() as Omit<Task, "id">;
      return { ...data, plannedDate: data.plannedDate ?? null, timeless: data.timeless ?? false, id: d.id };
    }),
  };
}

export async function listHistory(projectId: string, limit = 30): Promise<HistoryEntry[]> {
  // Sortiert im Speicher, damit kein zusammengesetzter Firestore-Index noetig ist
  const snap = await history().where("projectId", "==", projectId).get();
  return snap.docs
    .map((d) => {
      const { projectId: pid, taskId, actor, text: message, at } = d.data();
      return { id: d.id, projectId: pid, taskId, actor, text: message, at } as HistoryEntry;
    })
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit);
}

export async function createProject(actor: Assignee, input: Input): Promise<string> {
  const fields = projectFields({ category: "programmieren", dueDate: null, ...input, name: input.name ?? "" });
  const now = new Date().toISOString();
  const ref = projects().doc();
  const data = { ...fields, archived: false, createdAt: now, updatedAt: now };
  const batch = adminDb.batch();
  batch.set(ref, data);
  batch.set(history().doc(), historyEntry(actor, ref.id, null, `Projekt "${fields.name}" angelegt`, null, data));
  await batch.commit();
  return ref.id;
}

export async function updateProject(actor: Assignee, id: string, input: Input): Promise<void> {
  const ref = projects().doc(id);
  const doc = await ref.get();
  if (!doc.exists) throw new ProjectInputError("Projekt nicht gefunden");
  const fields = projectFields(input);
  if (!Object.keys(fields).length) throw new ProjectInputError("Nichts zu ändern");
  const before = doc.data()!;
  const message =
    fields.archived === true ? "Projekt archiviert" : fields.archived === false ? "Projekt reaktiviert" : "Projekt geändert";
  const batch = adminDb.batch();
  batch.update(ref, { ...fields, updatedAt: new Date().toISOString() });
  batch.set(history().doc(), historyEntry(actor, id, null, message, before, { ...before, ...fields }));
  await batch.commit();
}

export async function createTask(actor: Assignee, projectId: string, input: Input): Promise<string> {
  const project = await projects().doc(projectId).get();
  if (!project.exists) throw new ProjectInputError("Projekt nicht gefunden");
  const fields = taskFields({
    hours: null,
    plannedDate: null,
    dueDate: null,
    timeless: false,
    priority: "mittel",
    status: "offen",
    assignee: "timon",
    note: "",
    ...input,
    title: input.title ?? "",
  });
  const now = new Date().toISOString();
  const ref = tasks().doc();
  const data = { ...fields, projectId, createdAt: now, updatedAt: now };
  const batch = adminDb.batch();
  batch.set(ref, data);
  batch.set(history().doc(), historyEntry(actor, projectId, ref.id, `Aufgabe "${fields.title}" angelegt`, null, data));
  await batch.commit();
  return ref.id;
}

export async function updateTask(actor: Assignee, id: string, input: Input): Promise<void> {
  const ref = tasks().doc(id);
  const doc = await ref.get();
  if (!doc.exists) throw new ProjectInputError("Aufgabe nicht gefunden");
  const fields = taskFields(input);
  if (!Object.keys(fields).length) throw new ProjectInputError("Nichts zu ändern");
  const before = doc.data()!;
  const title = fields.title ?? before.title;
  const message =
    fields.status && fields.status !== before.status
      ? `"${title}": ${STATUS_LABEL[fields.status]}`
      : `Aufgabe "${title}" geändert`;
  const batch = adminDb.batch();
  batch.update(ref, { ...fields, updatedAt: new Date().toISOString() });
  batch.set(history().doc(), historyEntry(actor, before.projectId, id, message, before, { ...before, ...fields }));
  await batch.commit();
}

// Nur fuer Timon: Claude loescht laut Abmachung nie ohne sein Okay.
export async function deleteTask(actor: Assignee, id: string): Promise<void> {
  const ref = tasks().doc(id);
  const doc = await ref.get();
  if (!doc.exists) throw new ProjectInputError("Aufgabe nicht gefunden");
  const before = doc.data()!;
  const batch = adminDb.batch();
  batch.delete(ref);
  batch.set(history().doc(), historyEntry(actor, before.projectId, id, `Aufgabe "${before.title}" gelöscht`, before, null));
  await batch.commit();
}
