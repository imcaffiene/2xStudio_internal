# 2xStudio internal

Projects, clients, invoices and revenue for the studio. Next.js, Drizzle and SQLite.

## Run it

```sh
npm install
npm run db:migrate   # creates data/2xstudio.db
npm run user:add     # once per person; run again to reset a password
npm run dev          # http://localhost:3000
```

There is no public sign-up. Accounts are only created with `npm run user:add`.

## How the numbers work

- Revenue is counted when a payment arrives, in rupees, by Indian financial year (April to March).
- GST is left out of revenue. TDS is included, because the client paid it on your behalf.
- For foreign invoices, revenue is the rupee amount that reached the bank.
- A project can have a payment plan. Each phase is invoiced once, and its status comes from that invoice. Cancelling the invoice frees the phase.
- Drafts have no number. Issuing assigns the next one and freezes both parties' details. Issued invoices can be cancelled, not edited.

## Hosting

Live at https://internal.2xstudio.in, on Vercel (project `2xstudio-internal`) with a Turso database in Mumbai.

```sh
npm run deploy          # put the current code live; also updates the database tables
npm run user:add:live   # add a person to the live site, or reset their password
npm run user:remove:live   # list live accounts and remove one
```

Both need `npx vercel login` with the studio's Vercel account. Local development uses its own database in `data/`, separate from the live one. After changing `src/db/schema.ts`, run `npm run db:generate` before deploying.

## Checks

`npm test`, `npm run typecheck`, `npm run build`
