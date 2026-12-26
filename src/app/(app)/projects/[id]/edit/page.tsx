import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { deleteProject } from "@/app/actions";
import { ActionButton } from "@/components/form";
import { ProjectForm } from "@/components/project-form";
import { PageHead } from "@/components/ui";
import { db } from "@/db";
import { clients, projects } from "@/db/schema";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Edit project" };

export default async function EditProject({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const [project] = await db.select().from(projects).where(eq(projects.id, Number((await params).id) || 0));
  if (!project) notFound();
  const all = await db.select({ id: clients.id, name: clients.name }).from(clients).orderBy(asc(clients.name));
  return (
    <div className="wrap page narrow">
      <PageHead title="Edit project" />
      <ProjectForm clients={all} project={project} />
      <div className="danger"><ActionButton action={deleteProject.bind(null, project.id)} confirm={`Delete ${project.name}? This can't be undone.`} className="text-button red">Delete project</ActionButton></div>
    </div>
  );
}
