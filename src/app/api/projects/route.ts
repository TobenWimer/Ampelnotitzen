// API des Projekt-Tabs, nur fuer den Besitzer. requireOwner stammt aus der Jarvis-Absicherung
// (Vergleich der Firebase-uid mit JARVIS_OWNER_UID, fail-closed).
// GET: alle Projekte und Aufgaben, mit ?history=<projectId> der Verlauf eines Projekts.
// POST: { action, ... } fuer alle Aenderungen. Aufrufe aus der Oberflaeche zaehlen als "timon".

import { requireOwner } from "@/lib/jarvisAuth";
import {
  ProjectInputError,
  createProject,
  createTask,
  deleteTask,
  listAll,
  listHistory,
  updateProject,
  updateTask,
} from "@/lib/projectsStore";

export const runtime = "nodejs";

const noStore = { headers: { "Cache-Control": "no-store" } };

export async function GET(req: Request) {
  const owner = await requireOwner(req);
  if (!owner.ok) return owner.response;
  try {
    const projectId = new URL(req.url).searchParams.get("history");
    if (projectId) return Response.json({ history: await listHistory(projectId) }, noStore);
    return Response.json(await listAll(), noStore);
  } catch (err) {
    console.error("[projects] Lesen fehlgeschlagen:", err);
    return Response.json({ error: "read_failed" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const owner = await requireOwner(req);
  if (!owner.ok) return owner.response;

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const data = (body?.data && typeof body.data === "object" ? body.data : {}) as Record<string, unknown>;
  const id = typeof body?.id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(body.id) ? body.id : "";

  try {
    switch (body?.action) {
      case "createProject":
        return Response.json({ id: await createProject("timon", data) }, noStore);
      case "updateProject":
        if (!id) break;
        await updateProject("timon", id, data);
        return Response.json({ ok: true }, noStore);
      case "createTask":
        if (!id) break;
        return Response.json({ id: await createTask("timon", id, data) }, noStore);
      case "updateTask":
        if (!id) break;
        await updateTask("timon", id, data);
        return Response.json({ ok: true }, noStore);
      case "deleteTask":
        if (!id) break;
        await deleteTask("timon", id);
        return Response.json({ ok: true }, noStore);
    }
    return Response.json({ error: "invalid_request" }, { status: 400 });
  } catch (err) {
    if (err instanceof ProjectInputError) return Response.json({ error: err.message }, { status: 400 });
    console.error("[projects] Schreiben fehlgeschlagen:", err);
    return Response.json({ error: "write_failed" }, { status: 500 });
  }
}
