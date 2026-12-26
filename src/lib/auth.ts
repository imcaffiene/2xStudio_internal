import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, count, eq, gt, lt } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { loginFailures, sessions, users } from "@/db/schema";
import { hashPassword, verifyPassword } from "./password";

const COOKIE = "session";
const SESSION_MS = 30 * 86_400_000;
const WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 10;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export const getUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, Date.now())));
  return row ?? null;
});

/** Call at the top of every page and every server action. Layouts alone don't protect either. */
export async function requireUser() {
  return (await getUser()) ?? redirect("/login");
}

/** Returns an error message, or null once signed in. */
export async function signIn(email: string, password: string): Promise<string | null> {
  const now = Date.now();
  await db.delete(loginFailures).where(lt(loginFailures.at, now - WINDOW_MS));
  const [failures] = await db.select({ n: count() }).from(loginFailures).where(eq(loginFailures.email, email));
  if (failures && failures.n >= MAX_FAILURES) return "Too many attempts. Wait 15 minutes, then try again.";

  const [user] = await db.select().from(users).where(eq(users.email, email));
  // Hash even for an unknown email, so response time doesn't reveal which accounts exist.
  const ok = user ? await verifyPassword(password, user.passwordHash) : (await hashPassword(password), false);
  if (!user || !ok) {
    await db.insert(loginFailures).values({ email, at: now });
    return "That email and password don't match.";
  }

  const token = randomBytes(32).toString("base64url");
  await db.delete(loginFailures).where(eq(loginFailures.email, email));
  await db.delete(sessions).where(lt(sessions.expiresAt, now));
  await db.insert(sessions).values({ tokenHash: sha256(token), userId: user.id, expiresAt: now + SESSION_MS });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: SESSION_MS / 1000,
  });
  return null;
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  jar.delete(COOKIE);
}
