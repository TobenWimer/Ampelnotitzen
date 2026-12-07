"use client";

// Projekt-Tab, ein einzelnes Projekt mit seinen Aufgaben.

import { useParams } from "next/navigation";
import Protected from "@/components/Protected";
import { ProjectShell } from "@/components/projects/ProjectShell";
import { ProjectDetail } from "@/components/projects/ProjectDetail";
import { useProjects } from "@/components/projects/useProjects";

function Content() {
  const { id } = useParams<{ id: string }>();
  const { data, busy, error, mutate, loadHistory } = useProjects();
  const project = data?.projects.find((p) => p.id === id);

  return (
    <ProjectShell title={project?.name ?? "Projekt"} backHref="/projekte" error={error}>
      {project && data ? (
        <ProjectDetail
          project={project}
          tasks={data.tasks.filter((t) => t.projectId === id)}
          busy={busy}
          onCreateTask={(task) => mutate("createTask", id, task)}
          onUpdateTask={(taskId, task) => mutate("updateTask", taskId, task)}
          onDeleteTask={(taskId) => mutate("deleteTask", taskId)}
          onArchive={(archived) => mutate("updateProject", id, { archived })}
          onLoadHistory={() => loadHistory(id)}
        />
      ) : (
        !error && <p className="text-xs tracking-[0.2em] uppercase text-cyan-400/50 text-center py-12">{data ? "Projekt nicht gefunden" : "Lädt ..."}</p>
      )}
    </ProjectShell>
  );
}

export default function ProjektPage() {
  return (
    <Protected>
      <Content />
    </Protected>
  );
}
