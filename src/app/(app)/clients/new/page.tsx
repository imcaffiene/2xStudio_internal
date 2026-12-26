import type { Metadata } from "next";
import { ClientForm } from "@/components/client-form";
import { PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Add client" };

export default async function NewClient() {
  await requireUser();
  return <div className="wrap page narrow"><PageHead title="Add client" /><ClientForm /></div>;
}
