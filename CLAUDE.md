@AGENTS.md

## Architecture (Supabase + admin, 2026-10-16)

Public site for the Road To Freedom Group (RTF). Content lives in Supabase and is edited at `/admin`. The public pages stay statically prerendered (ISR, `revalidate = 3600`) and admin writes call `revalidatePath` so changes show up right away.

- Supabase project ref `vjguxzlqnmuaxmlgveuv` is SHARED with other apps. Only touch the tables `meetings`, `meeting_notices`, `announcements`, `events`. Public SELECT is allowed by RLS; writes need the service role key.
- Reads: `lib/data.ts` (getMeetings, getMeetingNotices, getAnnouncements, getEvents) use the anon client and fall back to `data/*.json` if env is missing or a query errors. Keep the JSON files as the fallback source.
- Clients: `lib/supabase.ts` (`supabaseAnon()`, `supabaseAdmin()`), created lazily so builds work without env vars. Server-only.
- Admin: `/admin` (UI in `app/admin/(protected)`, sign-in at `/admin/login`). One shared password in the Vercel env var `ADMIN_PASSWORD`. No middleware: the protected layout and page check the cookie, and every write route handler under `app/api/admin/**` calls `isAdmin()` first (401 otherwise). Shared handler logic is in `lib/admin-api.ts`.
- Session: cookie `rtf_admin`, token `${expiresAtMs}.${HMAC-SHA256 hex}` signed with `ADMIN_SESSION_SECRET`, httpOnly, 30 days (`lib/auth.ts`).
- Env vars (see `.env.example`): NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, ADMIN_PASSWORD, ADMIN_SESSION_SECRET. Set in Vercel for production.
- The old Supabase backup at `.supabase-backup/` is kept locally only (restore.sql), do not touch it.

Tenth Step link target: https://tenth-step-taupe.vercel.app (nav, footer, home card; opens in a new tab).

Deploy with `vercel --prod`. Git is not connected to Vercel.

## Update from photo

- A signed in member photographs the paper schedule at `/admin`, Claude reads it, the member checks and edits the result next to what is live, and only Apply writes to the database. Only the `meetings` and `announcements` tables are touched.
- Routes (all check `isAdmin()` first): `POST /api/admin/photo/extract` (reads the photo, no writes), `POST /api/admin/photo/apply`, `POST /api/admin/photo/restore` (Undo).
- Code: `lib/photo-plan.ts` (pure logic, tests in `tests/`, `npm test`), `lib/photo-extract.ts` (Claude call), `lib/photo-apply.ts` (database), `app/admin/(protected)/PhotoUpdate.tsx` (UI).
- Hidden until `ANTHROPIC_API_KEY` is set in Vercel. `PHOTO_MODEL` overrides the model (default `claude-fable-5-2`).
- Local testing: `PHOTO_EXTRACT_MOCK=1` returns a fixture instead of calling the API (ignored when `VERCEL_ENV` is `production`). `.env.local` points at the production database, so do not press Apply locally with it loaded.
- Writes are insert then delete: new rows go in first and old rows are deleted by id only after that works, so a failure never leaves the table empty.
- Anonymity: the reader is told never to output last names, phone numbers, emails or home addresses. Code also strips US phone numbers and emails (`scrubPersonalInfo`) from notes, titles and bodies, including ones typed on the review screen. Last names and addresses are a prompt rule only, so the person must still check before applying.

## Deploy

- Vercel project: rtf-carrollton (git disconnected). Domain: https://rtfcarrollton.org (bought 2026-12-20 at Namecheap, nameservers on Vercel). Vercel alias https://rtf-carrollton.vercel.app still works (verified 2026-10-16).
- Deploy: `vercel --prod`, then `git push` separately. GitHub: 0xdeadd/rtf.
- Research on the group and schedule sources: docs/rtf-findings.md (schedule unverified with the group).

- 2026-10-16: deleted the old Hour Club rows (28 meetings, 2 notices, 3 announcements, 8 events, all created April 2026) from the four tables. They are preserved in .supabase-backup/restore.sql (local only). Note: list_tables row counts are estimates and showed 0 while those rows existed; use count(*) to check.

## Durable-state file map
- `STATUS.md`: dated log, newest on top.
- `drafts.md`: texts and emails Clint sends (gitignored, local only).
- `docs/rtf-findings.md`: research on the group and schedule sources.
- Secrets: `.env.local` (gitignored) and Vercel env; never in git.

## 7th Tradition / Stripe

- The group accepts 7th Tradition contributions by debit card through a Stripe payment link. The feature is hidden (pages 404, no nav, footer, or home links) until `NEXT_PUBLIC_CONTRIBUTE_URL` is set in Vercel, then redeploy (it is inlined at build time).
- Pages: `/contribute` and `/contribute/print` (QR sheet, letter size). Config in `lib/contribute.ts` (https URLs only).

Monthly and Zelle: both are optional, hidden when unset, only appear while the card page is on, and need a redeploy after a change. `NEXT_PUBLIC_CONTRIBUTE_MONTHLY` (`10=https://...,20=https://...`, up to 4) adds "Give monthly" buttons. `NEXT_PUBLIC_CONTRIBUTE_PORTAL_URL` adds the change or cancel link. `NEXT_PUBLIC_ZELLE_TO` shows the Zelle address on the page and the print sheet. The page also carries a short card fee note.

## Monthly treasurer report

- On the 1st of each month the treasurer gets an email about the previous calendar month of Stripe activity (Eastern time). Totals only by default. Never add, fetch or log emails, card details or full last names. Stripe responses are cut to the fields the report uses in the fetch layer.
- Names switch: `REPORT_SHOW_NAMES` (default off). Only when it is exactly `1` does the route read `/v1/charges` and the email list each contribution by first name and last initial (group decision 2026-12-27), with a line asking to keep the report among trusted servants. Anything else means totals only and no charges read. A name that is missing, has an `@` or a digit, or is typed "Last, First" shows as "Name not given". Monthly is flagged by the charge's `invoice` field (old API versions) or a description starting with "Subscription".
- If the names switch is on but the key cannot read charges (403), the report still goes out with totals and the line "Contribution list unavailable (the report key needs Charges read access)." The dry run shows `showNames` and `contributionsAvailable`.
- Files: `app/api/cron/treasurer-report/route.ts`, `lib/treasurer-report.ts` (pure logic, `tests/treasurer-report.test.mts`), `lib/stripe-report.ts`, `lib/send-email.ts` (Resend), `vercel.json` (cron).
- Env vars in Vercel: `CRON_SECRET`, `STRIPE_REPORT_KEY`, `RESEND_API_KEY`, `REPORT_FROM`, `REPORT_TO` (comma separated allowed), optional `REPORT_REPLY_TO` and `REPORT_SHOW_NAMES`. Changes need a redeploy.
- `STRIPE_REPORT_KEY` is a restricted key with Read on Balance, Payouts and Subscriptions, and None on everything else. With `REPORT_SHOW_NAMES=1` it also needs Read on "Charges and Refunds" (API permission `charge_read`; the dashboard label is from third party guides, unverified).
- Resend needs the sending domain verified (DKIM and SPF records in Vercel DNS; copy the values from the Resend dashboard).
- Schedule: `0 14 1 * *` (14:00 UTC on the 1st; on the Hobby plan Vercel may run it any time within that hour). Vercel sends `Authorization: Bearer $CRON_SECRET`. No retry on failure, so check the cron log and resend with `?month=`.
- Dry run (returns the totals and email as JSON, sends nothing; all the required env vars must be set): `curl -H "Authorization: Bearer $CRON_SECRET" "https://rtfcarrollton.org/api/cron/treasurer-report?dry=1"`. Add `&month=YYYY-MM` for a specific month. The same URL without `dry=1` sends.
- The monthly contributor count is the number active when the report runs, not at month end.
