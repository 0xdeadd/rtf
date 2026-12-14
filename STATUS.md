# RTF site status

## 2026-12-14 Checkpoint
- Live: https://rtf-carrollton.vercel.app (Vercel project rtf-carrollton, GitHub 0xdeadd/rtf, main in sync at cb787d0).
- Admin: /admin, one shared password. It is in the local .env.local (ADMIN_PASSWORD, gitignored) and in the Vercel env. Clint has it.
- Open: schedule beyond Shawn's three fixes is unverified with the group (source: Georgia AA directory). 54 GitHub dependency alerts (3 critical) from October, not addressed. No custom domain. Supabase free project can pause after a week idle; the site then serves the data/*.json fallback and admin saves fail.

## 2026-10-17
- Shawn (group member) reviewed the site by text: Monday night is Big Book Study, first 164 pages. Clint added: Sunday 5:45 PM is 11th Step Prayer and Meditation, Wednesday 5:45 PM is Step Study. All three live in the database and in data/meetings.json; new tags "Big Book" and "11th Step". Reply text to Shawn sent (drafts.md).

## 2026-10-16
- Rebranded the Hour Club site to Road To Freedom Group, removed the password gate, added OG preview, Tenth Step link, Made by Color Pop footer credit, admin login with Supabase-backed editing. Old Hour Club rows deleted from the four tables (backup in .supabase-backup/, local only).
