import "./env";
import { createInterface } from "node:readline";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { sessions, users } from "../src/db/schema";

// Removes a person's account and signs them out everywhere. Projects and invoices are not touched.
const people = await db.select({ id: users.id, name: users.name, email: users.email }).from(users);
if (!people.length) {
  console.log("There are no accounts.");
  process.exit(0);
}
console.log("Accounts:");
for (const p of people) console.log(`  ${p.email} (${p.name})`);

const rl = createInterface({ input: process.stdin });
const lines = rl[Symbol.asyncIterator]();
const ask = async (q: string) => { process.stdout.write(q); return String((await lines.next()).value ?? "").trim(); };

const email = (await ask("\nEmail to remove (leave empty to stop): ")).toLowerCase();
const person = people.find((p) => p.email === email);
if (!person) {
  console.log(email ? `No account uses ${email}. Nothing was removed.` : "Nothing was removed.");
  process.exit(email ? 1 : 0);
}
if ((await ask(`Remove ${person.email}? Type yes to confirm: `)).toLowerCase() !== "yes") {
  console.log("Nothing was removed.");
  process.exit(0);
}
await db.delete(sessions).where(eq(sessions.userId, person.id));
await db.delete(users).where(eq(users.id, person.id));
console.log(`${person.email} can no longer sign in.`);
process.exit(0);
