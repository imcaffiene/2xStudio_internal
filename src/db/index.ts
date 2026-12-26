import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

const url = process.env.DATABASE_URL || "file:./data/2xstudio.db";
if (url.startsWith("file:")) mkdirSync(dirname(url.slice(5)), { recursive: true });

// Reused across hot reloads in development.
const g = globalThis as unknown as { libsql?: ReturnType<typeof createClient> };
const client = (g.libsql ??= createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN }));

export const db = drizzle(client, { schema });
