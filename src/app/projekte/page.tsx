"use client";

// Projekt-Tab, Startansicht mit Kacheln. Die Sperre sitzt in /api/projects (requireOwner).

import Protected from "@/components/Protected";
import { ProjectShell } from "@/components/projects/ProjectShell";
import { ProjectTiles } from "@/components/projects/ProjectTiles";
import { useProjects } from "@/components/projects/useProjects";

function Content() {
  const { data, busy, error, mutate } = useProjects();
  return (
    <ProjectShell title="Projekte" backHref="/" error={error}>
      {data ? (
        <ProjectTiles
          projects={data.projects}
          tasks={data.tasks}
          busy={busy}
          onCreate={(project) => mutate("createProject", undefined, project)}
        />
      ) : (
        !error && <p className="text-xs tracking-[0.2em] uppercase text-cyan-400/50 text-center py-12">Lädt ...</p>
      )}
    </ProjectShell>
  );
}

export default function ProjektePage() {
  return (
    <Protected>
      <Content />
    </Protected>
  );
}
