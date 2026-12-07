"use client";

// Datenzugriff des Projekt-Tabs ueber /api/projects mit dem Firebase-Token des Besitzers.
// Geladen wird beim Oeffnen und nach jeder Aenderung, es gibt bewusst kein Polling.

import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import type { HistoryEntry, Project, Task } from "@/lib/projectsModel";

type Data = { projects: Project[]; tasks: Task[] };

export function useProjects() {
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  const request = useCallback(
    async (path: string, body?: object) => {
      if (!user) throw new Error("Nicht angemeldet");
      const token = await user.getIdToken();
      const res = await fetch(path, {
        method: body ? "POST" : "GET",
        headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(res.status === 403 ? "Kein Zugriff. Die Projekte gehören nur Timon." : (json.error ?? `Fehler ${res.status}`));
      return json;
    },
    [user]
  );

  const reload = useCallback(async () => {
    try {
      setData(await request("/api/projects"));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Laden fehlgeschlagen");
    }
  }, [request]);

  useEffect(() => {
    if (user) reload();
  }, [user, reload]);

  // Aenderung ausfuehren, dann neu laden. Gibt false zurueck, wenn sie fehlschlug.
  const mutate = useCallback(
    async (action: string, id: string | undefined, payload?: object): Promise<boolean> => {
      setBusy(true);
      try {
        await request("/api/projects", { action, id, data: payload });
        await reload();
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Speichern fehlgeschlagen");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [request, reload]
  );

  const loadHistory = useCallback(
    async (projectId: string): Promise<HistoryEntry[]> => {
      try {
        return (await request(`/api/projects?history=${encodeURIComponent(projectId)}`)).history;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Verlauf nicht ladbar");
        return [];
      }
    },
    [request]
  );

  return { data, busy, error, mutate, loadHistory };
}
