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
- Drafts have no number. Issuing assigns the next one and freezes both parties' details. Issued invoices can be cancelled, not edited.

## Hosting

- **Vercel or similar:** SQLite files don't persist there. Create a [Turso](https://turso.tech) database and set `DATABASE_URL` and `DATABASE_AUTH_TOKEN`.
- **Your own server:** `npm run build && npm start` behind HTTPS. Sign-in cookies need HTTPS everywhere except localhost. Back up `data/`.

Run `npm run db:migrate` against the hosted database before the first deploy, and after any schema change (`npm run db:generate` creates the migration).

## Checks

`npm test`, `npm run typecheck`, `npm run build`
