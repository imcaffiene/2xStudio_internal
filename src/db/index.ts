import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

// Vercel's Turso integration sets the TURSO_ names.
const remote = process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL;
if (!remote && process.env.VERCEL) throw new Error("No database is connected to this Vercel environment.");
const url = remote || "file:./data/2xstudio.db";
if (url.startsWith("file:")) mkdirSync(dirname(url.slice(5)), { recursive: true });

// Reused across hot reloads in development.
const g = globalThis as unknown as { libsql?: ReturnType<typeof createClient> };
const client = (g.libsql ??= createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN }));

export const db = drizzle(client, { schema });
