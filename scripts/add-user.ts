import "./env";
import { createInterface } from "node:readline";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { sessions, users } from "../src/db/schema";
import { hashPassword } from "../src/lib/password";

// Adds a person, or resets the password of an existing one.
const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
const lines = rl[Symbol.asyncIterator]();
const ask = async (q: string) => { process.stdout.write(q); return String((await lines.next()).value ?? "").trim(); };

const name = await ask("Name: ");
const email = (await ask("Email: ")).toLowerCase();
// Stop readline from echoing the password as it is typed.
if (process.stdin.isTTY) (rl as unknown as { _writeToOutput: () => void })._writeToOutput = () => {};
const password = await ask("Password (at least 10 characters): ");
rl.close();
console.log();

if (!name || !email.includes("@") || password.length < 10) {
  console.error("Not saved. Enter a name, a valid email and a password of at least 10 characters.");
  process.exit(1);
}
const passwordHash = await hashPassword(password);
const [user] = await db.insert(users).values({ name, email, passwordHash })
  .onConflictDoUpdate({ target: users.email, set: { name, passwordHash } }).returning();
await db.delete(sessions).where(eq(sessions.userId, user!.id));
console.log(`${email} can now sign in.`);
process.exit(0);
