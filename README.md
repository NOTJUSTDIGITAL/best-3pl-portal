# Best 3PL — Job & Billing Portal

Tracks every job done for each client, and gives billing a queue of completed
jobs to invoice in QuickBooks.

- **Netlify** hosts the site (`public/`) and runs the server functions (`netlify/functions/`).
- **Supabase** holds logins, the database, and invoice PDFs.
- **Resend** (optional) sends the "job completed" email.

## Pages

| Page | Who | What |
|---|---|---|
| Dashboard | everyone | Open jobs, completed this month, weekly jobs chart, monthly units/pallets, service mix; admins also see what's ready to bill |
| Jobs | everyone | Every job, searchable (client, reference, FBA #, notes, invoice #) and filterable by status, service, prep type, client |
| Clients | everyone | Client list and profiles with stats, a jobs-per-month chart, full job history and invoices |
| Billing | admins | Completed jobs grouped by client; select jobs, mark them invoiced with the QuickBooks invoice #, amount and PDF |
| Requests | team | Job requests from clients (accept / decline), delivery alerts (mark received), client sign-up links |
| Notifications | everyone | In-portal inbox; each one is also emailed |
| Settings | everyone / admins | Your account and appearance for everyone; Team, Company & email, Rates (placeholder), Data for admins |

### Client portal

A client signs up from a one-time link the team creates, then sees only their own company:
open orders with status and a note from the team, a request-a-job form, delivery alerts,
messages, invoices (with PDFs) and notifications. Client logins cannot read the jobs,
clients, invoices or settings tables at all; they read through database functions that
return their own rows with internal notes and (by default) costs removed.

## Setting it up

### Database (Supabase → SQL Editor → new snippet → paste → Run)

1. `supabase/schema.sql` — logins, clients, jobs, access rules. (Already run on the live site.)
2. `supabase/update-billing.sql` — billing status on jobs, invoices, settings, the private
   invoice-file folder, and a fix for deleting logins. Safe to run more than once.
3. `supabase/update-client-portal.sql` — client access rules, job requests and statuses,
   deliveries, messages, notifications and sign-up links. Safe to run more than once.
4. `supabase/update-realtime.sql` — lets new messages and notifications arrive live.

### Netlify environment variables

| Key | Notes |
|---|---|
| `SUPABASE_URL` | `https://<project>.supabase.co` — nothing after `.co` |
| `SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` |
| `SUPABASE_SECRET_KEY` | `sb_secret_…` — server only, never in GitHub |
| `RESEND_API_KEY`, `MAIL_FROM` | needed for any email: notifications and the completed-job email. `MAIL_FROM` looks like `Best 3PL <notifications@yourdomain.com>` on a domain verified in Resend. Settings → Company & email has a Send Test Email button |
| `BILLING_EMAIL` | optional fallback; the portal's Settings → Company & email wins |
| `ACCESS_CODE` | only needed for the one-time import from the old portal |

## Changing the code

Edit `src/*.jsx` / `src/*.js`, then rebuild `public/app.js` (the site serves that file as-is):

```
npm install
npm run build
```

The build must use `--jsx=automatic` (it's in `package.json`), or the page goes blank with
"React is not defined". Bump the banner number in the build script each time; line 1 of
`/app.js` on the live site shows which build is running.

| File | Role |
|---|---|
| `src/app.jsx` | team-side pages and app logic |
| `src/client.jsx` | the client portal and sign-up screen |
| `src/shared.jsx` | pieces both sides use: service fields, messages, notifications, delivery form |
| `src/data.js` | Supabase connection, data shapes, helpers, CSV and email text |
| `src/ui.jsx` | shared pieces: routing, badges, charts, modal |
| `src/styles.js` | all styling |
| `src/logo.js` | the logo |
