import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signInAction } from "@/app/actions";
import { ActionForm } from "@/components/form";
import { Field, Wordmark } from "@/components/ui";
import { getUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getUser()) redirect("/");
  return (
    <main className="login grid-field">
      <div className="login-card">
        <Wordmark />
        <h1>Sign in</h1>
        <ActionForm action={signInAction} submit="Sign in" className="form single">
          <Field label="Email"><input name="email" type="email" autoComplete="username" required autoFocus /></Field>
          <Field label="Password"><input name="password" type="password" autoComplete="current-password" required /></Field>
        </ActionForm>
      </div>
    </main>
  );
}
