import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import { ProjectForm } from "@/components/project-form";
import { PageHead } from "@/components/ui";
import { db } from "@/db";
import { clients } from "@/db/schema";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "New project" };

export default async function NewProject({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  await requireUser();
  const all = await db.select({ id: clients.id, name: clients.name }).from(clients).orderBy(asc(clients.name));
  const wanted = Number((await searchParams).client);
  return (
    <div className="wrap page narrow">
      <PageHead title="New project" />
      <ProjectForm clients={all} clientId={all.find((c) => c.id === wanted)?.id} />
    </div>
  );
}
