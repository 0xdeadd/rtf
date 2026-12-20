# RTF site status

## 2026-12-20 7th Tradition card link and domain (in progress)
- Decided at Group Conscience (November): accept 7th Tradition contributions by debit card through a Stripe link. Derek is treasurer.
- Stripe plan (Clint 12/20): a separate "Road To Freedom Group" account under Clint's existing Stripe login, Clint as the named person, payouts to the GROUP checking account. Not the Color Pop account. Account NOT created yet.
- Waiting on Derek: routing number, account number, exact name on the account, and whether the group has an EIN. Text to Derek drafted in drafts.md (status there).
- Site side BUILT on branch worktree-seventh-tradition (not merged, not deployed): /contribute page, /contribute/print QR sheet, nav, footer and home card. All hidden until NEXT_PUBLIC_CONTRIBUTE_URL is set in Vercel. Build and lint pass; checked with a placeholder link.
- To finish: create the Stripe account, create a choose-your-amount payment link, set statement name "RTF GROUP", set NEXT_PUBLIC_CONTRIBUTE_URL in Vercel, merge, `vercel --prod`, one $1 live test, confirm with Derek it reached the bank.
- Domain: rtfcarrollton.org BOUGHT 12/20 by Clint, Namecheap order 222853826, $8.18 paid from Account Funds (balance now about $0.82), 1 year to 2027-12-20, auto-renew on, privacy on. Added rtfcarrollton.org and www to Vercel project rtf-carrollton; nameservers set to ns1/ns2.vercel-dns.com at Namecheap 12/20 (propagation pending when written). On this branch: metadataBase and the print sheet URL now use rtfcarrollton.org (goes live when the branch is merged and deployed).
- Stripe fee about 2.9% plus 30 cents per card payment (from memory, unverified).

## 2026-12-14 Checkpoint
- Live: https://rtf-carrollton.vercel.app (Vercel project rtf-carrollton, GitHub 0xdeadd/rtf, main in sync at cb787d0).
- Admin: /admin, one shared password. It is in the local .env.local (ADMIN_PASSWORD, gitignored) and in the Vercel env. Clint has it.
- Open: schedule beyond Shawn's three fixes is unverified with the group (source: Georgia AA directory). 54 GitHub dependency alerts (3 critical) from October, not addressed. No custom domain. Supabase free project can pause after a week idle; the site then serves the data/*.json fallback and admin saves fail.

## 2026-10-17
- Shawn (group member) reviewed the site by text: Monday night is Big Book Study, first 164 pages. Clint added: Sunday 5:45 PM is 11th Step Prayer and Meditation, Wednesday 5:45 PM is Step Study. All three live in the database and in data/meetings.json; new tags "Big Book" and "11th Step". Reply text to Shawn sent (drafts.md).

## 2026-10-16
- Rebranded the Hour Club site to Road To Freedom Group, removed the password gate, added OG preview, Tenth Step link, Made by Color Pop footer credit, admin login with Supabase-backed editing. Old Hour Club rows deleted from the four tables (backup in .supabase-backup/, local only).
