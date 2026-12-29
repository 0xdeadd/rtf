# RTF site status

## 2026-12-29: QR now opens the 7th Tradition page

- Clint: people scanning the QR could not find the monthly options. /give (what the printed QR encodes) now redirects to /contribute, not straight to the Stripe one-time link. Printed sheets keep working. Deployed and checked live (commit 36f4372). The print sheet's wording was not changed.

## 2026-12-29: payout check, and a correction on the subscription fee

- Stripe balance checked 12/29: $53.47 incoming, all three payments Pending, available 2027-01-03. No payouts yet, so nothing has reached Synovus.
- CORRECTION: there IS an extra fee on monthly gifts. Stripe posted "Billing - Usage Fee" of $0.35 on 12/28 (0.7% of the $50 subscription payment), separate from the card fee. The 12/27 note saying no extra subscription fee showed was wrong; it posts a day later as its own line. Expected first deposit is about $53.12. Fee note on the site does not mention this 0.7%.
- Payout schedule was MANUAL (found 12/29). Changed to Automatic, Daily at Clint's request; Stripe confirmed saved. First payout expected once funds are available 2027-01-03; a real deposit at Synovus still unverified. Payout statement descriptor not set.
- GitHub main pushed 12/29 (in sync). Stale Stripe support Gmail draft deleted at Clint's request.

## 2026-12-27 late: report recipients set

- Clint lifted the hold: REPORT_TO now = Derek, Scott (GSR), and Clint (addresses only in drafts.md and Vercel). Redeployed. Nothing was sent by this change; the first report they get is the scheduled 2027-01-01 run covering December. A real cron fire is still unverified, so check Clint's inbox on Jan 1.
- Report stays totals only. Names (first name, last initial) are being built as an OFF-by-default switch REPORT_SHOW_NAMES (branch worktree-report-names, in progress); turning it on is a Group Conscience call and also needs Charges read added to the Stripe key.
- Names switch merged and deployed OFF (commit 423e6e6). Live dry run after deploy, December so far: 3 contributions, $56.00 given, $2.53 fees, $53.47 net, 1 monthly giver, showNames false. The $50 monthly payment was charged the plain card rate ($1.75), so no extra subscription fee showed on it.

## 2026-12-27 late: first real contributions

- First real monthly sign-up ($50 a month) is Active in Stripe and its first payment Succeeded via Apple Pay. A real one-time $5 Apple Pay gift also Succeeded. So monthly sign-up and Apple Pay are now verified working. Three payments total so far ($56.00). Still unverified: a deposit landing at Synovus, the second-month renewal charge, exact subscription fee.

## 2026-12-27 late: map pin fixed

- Clint: Google put the "901 S Park St C" pin on the wrong building. The group meets upstairs, second floor above Boss Cigars (green roof building). Site directions link and embedded map now use that building's coordinates (33.5644592,-85.0763517, from the Boss Cigars Google Maps listing); contact page and footer say "upstairs, above Boss Cigars". Deployed (commit 7c27e8c). Open: is "Suite C" itself right, and Google's own pin for the address is still wrong (would need a "Suggest an edit" on Google Maps).

## 2026-12-27 late: /contribute has its own link preview

- New 7th Tradition preview card (public/og-contribute.png) and page-level Open Graph tags, deployed and checked live (commit 41ff2c8). Group text draft is in drafts.md, to be sent with the link https://rtfcarrollton.org/contribute. Not yet seen in a real iMessage thread.

## 2026-12-27 night: treasurer report WORKING end to end (test sent to Clint)

- Stripe restricted key rtf-report (Read: Balance, Payouts, Subscriptions) saved as STRIPE_REPORT_KEY. Resend: rtfcarrollton.org added to Clint's existing Resend account and verified (4 DNS records in Vercel DNS: resend._domainkey TXT, rsend and send CNAME to forge.rmta.net, _dmarc TXT p=none); key rtf-report (sending only, that domain) saved as RESEND_API_KEY.
- REPORT_FROM = reports@rtfcarrollton.org. REPORT_TO and REPORT_REPLY_TO = Clint for now. DECISION (Clint 12/27): do NOT send to Derek yet; a $1 month with a 33 cent fee looks bad. Report keeps going to Clint only. Switch REPORT_TO to Derek (address in drafts.md) and redeploy only when Clint says, once real contributions are in.
- Dry run for December matched real data (1 contribution, $1.00, fee $0.33, net $0.67). Real send returned sent:true.
- CRON_SECRET was rotated during testing; the value is not saved anywhere outside Vercel (Vercel sends it to the cron by itself). To test by hand again, rotate it again.
- First scheduled run: 2027-01-01 14:00 UTC. A real cron fire is still unverified.
- Local main still ahead of origin/main (not pushed to main).

## 2026-12-27 evening: monthly treasurer report built and deployed (not sending yet)

- Built: totals-only monthly email (no names), Vercel cron on the 1st at 14:00 UTC, route /api/cron/treasurer-report. Details in CLAUDE.md "Monthly treasurer report".
- Deployed to production from local main (commit c2432a3). Branch worktree-treasurer-report pushed; local main is ahead of origin/main by that commit (not pushed to main yet).
- CRON_SECRET set in Vercel Production. Live route returns 401 without it (checked).
- NOT done, needs Clint: (1) Stripe restricted key, Read on Balance, Payouts, Subscriptions, pasted into Vercel as STRIPE_REPORT_KEY. (2) Resend account, verify rtfcarrollton.org (3 DNS records in Vercel DNS, I can add them), key pasted as RESEND_API_KEY. Then I set REPORT_FROM and REPORT_TO (Clint first for a test, then Derek; address is in drafts.md), redeploy, dry run, test send.
- Unverified: nothing has run against real Stripe data, a real Resend send, or a real cron fire. Monthly giver count is active subscriptions at run time.
- Zelle follow-up text to Derek drafted in drafts.md, not sent as far as I know.

## 2026-12-27 afternoon: Derek answered. NEXT SESSION START HERE
- Clint sent the combined text. Derek replied with his email address (stored in drafts.md, which is gitignored; not repeated here) and said he does not know if an email is associated with the account, which Claude reads as: Zelle is not set up on the Synovus account yet (unconfirmed).
- TO DO after the compact, per Clint ("take care of this"):
  1. Monthly treasurer report to Derek's address. Clint has NOT yet answered the two design questions: totals only with no contributor names (Claude's recommendation), and delivery by a small monthly job with a read-only Stripe key (recommended) versus adding Derek to Stripe as view-only. Show the plan, get his pick, then build. A restricted Stripe key must be created by Clint himself.
  2. Zelle: Derek needs to ask Synovus to enable Zelle for the group account and report the email or phone it is tied to. Draft him a short follow-up. Then set NEXT_PUBLIC_ZELLE_TO in Vercel Production and deploy.
- Still open from before: deposit check after 1/3/27; real monthly sign-up untested; Stripe subscription fee unverified; photo button untested on a real photographed page; wall calendar sign-up idea waiting on Clint; Clint's Link wallet email; worktree and branch worktree-photo-update merged and safe to delete; checkout branding and receipt emails not set.

## 2026-12-27: looked for Derek Chance's email address, not found
- Clint thought a Claude referral might show it. Finding: the referral link went to Derek by TEXT on 2026-08-10, not by email, so no address was captured. Gmail has no mail to or from Derek Chance. The "Derek" in Gmail is Derek Burns (technolo.co), a different person: do NOT use those addresses. Derek's iMessage thread contains no email address. Not checked: the cp133723 and iCloud mailboxes, and Contacts. Ask Derek (combined text in drafts.md).

## 2026-12-27: monthly treasurer report (decided, not built)
- Clint: Derek (treasurer) should get an automated Stripe report by email every month. Text asking Derek for his email address drafted in drafts.md, not sent.
- Not built yet. Open design points: totals only (contributions count, gross, fees, net, payouts to Synovus) with no contributor names, for anonymity (Claude's suggestion, Clint to confirm); how it is sent (Stripe's own scheduled report emails need Derek as a Stripe team member; otherwise a small monthly job using a restricted read-only Stripe key and an email sender).

## 2026-12-27 midday: fee guidance, monthly contributions, portal (Clint: "do 1 through 3")
- Why: card fee is 2.9% plus 30 cents per payment; a $1 gift nets 67 cents.
- One-time link now opens at a suggested $5 (member can change it). No minimum set.
- Four monthly subscription links created on the live Stripe account, all Active: $10 https://buy.stripe.com/eVq5kDdS96V421FckU3F601 , $20 https://buy.stripe.com/aFa28r15ncfoaybckU3F602 , $50 https://buy.stripe.com/fZu8wPaFXbbkdKnbgQ3F604 , $100 https://buy.stripe.com/5kQdR9bK17Z89u7ckU3F603 .
- Stripe customer portal activated so members can change or cancel themselves: https://billing.stripe.com/p/login/dRm3cvcO5a7gfSvacM3F600 . Cancellation on (end of billing period), "why are you cancelling" survey turned off.
- Site (0676944, deployed): /contribute shows the fee note, a "Give monthly" block with the four buttons and the change-or-cancel link; print sheet has a fee line. Vercel Production vars NEXT_PUBLIC_CONTRIBUTE_MONTHLY and NEXT_PUBLIC_CONTRIBUTE_PORTAL_URL set. Verified live: every link returns 200, screenshot checked.
- Zelle: page support is built but hidden until NEXT_PUBLIC_ZELLE_TO is set. Waiting on Derek (text drafted in drafts.md, not sent).
- UNVERIFIED: Stripe may charge an extra Billing fee (about 0.5 to 0.7 percent, from memory) on subscription payments on top of the card fee. No monthly payment has been tested with a real card.
- Clint's personal Link wallet still uses his old technolo.co email; link.com is blocked for Claude, Clint to change it himself.
- Still open: Derek to confirm the first deposit after 1/3/27; payout schedule not checked; receipt emails not checked; checkout branding not set; who else gets Stripe access; handwritten calendar sign-up idea.

## 2026-12-27: first real contribution succeeded
- Clint paid a real $1.00 through the live link (Link wallet, his card). Stripe shows it Succeeded (pi_3UrJfxDf21hZvVGL2YekxhnU). Fee 33 cents; $0.67 "Incoming", available January 3, 2027.
- NOT yet verified: that the money actually reaches the Synovus account (first payout after 1/3/27; Derek to confirm), and whether payouts go out automatically or need the "Pay out" button (payout schedule not checked).
- Privacy note: the Stripe dashboard shows each payer's name and email to whoever can log in (currently only Clint).

## 2026-12-27 about 11 AM: REAL PAYMENTS ARE LIVE
- Stripe finished its review within the hour: account status "Verified", no active tasks, Payments and Payouts Active.
- Payout bank account added by Clint (he typed the numbers and accepted the Direct Debit authorization): Synovus Bank, account ending 3948. Shows as the default USD payout account.
- Live payment link ACTIVE: https://buy.stripe.com/dRm3cvcO5a7gfSvacM3F600 (plink_1UrJVEDf21hZvVGL6SMgZNOB), customer chooses amount, title "7th Tradition".
- Vercel Production NEXT_PUBLIC_CONTRIBUTE_URL switched from the sandbox link to the live link and deployed. Verified: rtfcarrollton.org/give redirects (307) to the live link, /contribute shows the live link, the "Demo only" notice is gone, live payment page returns 200 with no Sandbox badge. The printed QR sheet (encodes /give) now leads to the real payment page.
- Live payment methods: Cards, Apple Pay, Google Pay, Link ON (Clint wants Link kept, 12/27). Amazon Pay, Klarna off. Cash App Pay is INELIGIBLE: Stripe says the category "Civic, fraternal, or social associations" is on Cash App Pay's prohibited business list. Crypto and Afterpay also ineligible. A few foreign-only methods are on but do not show to US members.
- NOT yet done: a real $1 test contribution and confirming it reaches the Synovus account (Clint to pay, Derek to confirm the deposit); receipt email setting not checked; checkout branding not set; Zelle idea for Derek; bank statement no longer needed unless Stripe asks later.
- Site copy still says Cash App is not mentioned anywhere, so no copy change needed. 7th Tradition page says the statement shows "RTF GROUP", which matches the descriptor set.

## 2026-12-27 late morning: Stripe activation SUBMITTED, under review
- Clint typed the EIN and his own representative details and clicked "Agree and submit" himself. Account acct_1UonXTDf21hZvVGL is now a live account: legal name ROAD TO FREEDOM, Unincorporated Association, public name Road To Freedom Group, Log Cabin address, category Civic/fraternal/social associations, statement descriptor "RTF GROUP", support phone = Clint's mobile (not shown on receipts), no owners, paid add-ons all off (Radar Lite free tier).
- Stripe banner: "Review in progress. Some capabilities are paused while we review your information. This takes 2 to 3 days." Account status tasks, both "In review": ID number for the representative, and a valid business URL. Payments and payouts PAUSED until review ends.
- LIVE payment link copied from sandbox: https://buy.stripe.com/dRm3cvcO5a7gfSvacM3F600 (plink_1UrJVEDf21hZvVGL6SMgZNOB), status Paused by Stripe pending review. Do NOT point the site at it until Stripe un-pauses it. Site /give still uses the sandbox link with the Demo notice.
- Live payment methods trimmed: Amazon Pay, Klarna, Crypto disabled; Google Pay enabled; Apple Pay on; Cards and Cash App Pay "Pending approval". Link still enabled (to turn off). Foreign-only methods pending/irrelevant.
- NOT done: bank account for payouts (Clint types routing and account numbers under Settings, Linked accounts). Bank statement from Derek still not received.
- Members asked for Venmo and maybe Zelle. Stripe's live payment method list has neither Venmo, PayPal nor Zelle. Options noted for Clint: Zelle through the group's Synovus account (ask Derek), group Venmo account. Undecided.
- STATUS commits since 12/27 morning are uncommitted if git signing still fails (1Password locked).

## 2026-12-27 morning: Stripe set the account type; activation under way
- Stripe Support (Illumi), 12/25 3:36 AM ET, same email thread: account acct_1UonXTDf21hZvVGL is now Legal Entity "Company", structure "Unincorporated association". 1099 reporting uses the company's tax details. Enter legal name and EIN exactly as on the IRS paperwork.
- Activation form confirmed: "Select business type" shows done, structure reads "Unincorporated Association". Chose "Create a new account" (no Color Pop reuse). Now on Tax details. Legal business name filled as "ROAD TO FREEDOM" (the name on the checks; the exact IRS name is UNVERIFIED since the EIN letter is lost). EIN field left for Clint to type. Nothing submitted yet.
- Remaining steps in the form: Business details, Account representative (Clint), Business owners, Products or services, Public details, Statement descriptor, then extras and bank, then Review and submit.
- Derek: still no reply about the bank statement (asked 12/22). No messages since.
- Site up; /give still points at the sandbox link.

## 2026-12-23 12:21 PM: Stripe check
- No new email from Stripe Support (case sco_Vr14aWiKlczt0M) since Sheilan's 12/22 12:16 AM message; only Ken's chat transcript and an automated reminder. Activation form unchanged. 48-hour mark is about 12:16 AM Thu 12/24.
- Derek has not replied to the bank statement request (sent 12/22 10:35 AM).
- 12/22 evening: Clint tried the photo button on the handwritten December wall calendar. Nothing was applied. That paper is a month calendar of handwritten dated entries, not a weekly list; the real problem is illegible handwriting. Proposed a typed sign-up calendar behind a group passcode, with the photo reader as a one-time import. Waiting on Clint: what people write in the boxes, the full-size photo, whether members would use phones. Nothing built.

## 2026-12-22 late afternoon: Stripe status check by live chat
- Activation form re-checked: still the original four business types, nothing preselected. Change NOT applied.
- Live chat agent Ken: Stripe's internal team is still working the case; case id sco_Vr14aWiKlczt0M; updates come by email in the existing thread; reply to that email to ask for status. Timeframe per Ken: that team normally answers within 24 to 48 hours (so by about the night of 12/23), sometimes sooner. He could not add to the case itself but said he would note that we reached out 12/22.
- Clint's reply to Sheilan appears sent (thread shows 3 messages). No response yet.
- NEXT: wait for Stripe's email. Do not submit the activation form before it. Re-check the thread next session.

## 2026-12-22 afternoon: photo reader tuned and verified on production
- Three rounds of fixes deployed (latest e4cb6c3): Same rows keep live wording; page-wide statements ("all open, 1 hour") no longer copied into notes; each meeting's full line wording kept in its note; "&" equals "and".
- Final test read on production with the made-up image: 8 meetings Same, Friday 6:30 PM Added, Friday 5:45 PM listed as Removed, two announcements read, fake last name and phone number left out with warnings. About 25 seconds. Test proposal discarded with Start over; NOTHING applied; live schedule unchanged (9 meetings incl. Tuesday 9:45 AM).
- Still untested: a real Apply and Undo against the database, a real photographed (not rendered) page, handwriting, a real phone. Plan: Clint photographs the real paper schedule tonight and we do the first Apply together.
- Branch worktree-photo-update is merged; its worktree folder is still on disk for tonight's fixes. Delete after the real-paper test.

## 2026-12-22 later: first real photo read, Stripe still pending
- Photo feature merged and deployed (9ef530d). First REAL read on production with a made-up test image: about 20 seconds, caught the changed Friday time, both announcements, and left out a fake last name and phone number with warnings. Nothing applied. Found: unchanged rows were wrongly badged "Changed"; fix made on branch worktree-photo-update (not yet deployed when written), plus "Same" rows keep the live wording.
- Clint saved the admin password into 1Password on 12/22.
- Stripe: as of early afternoon 12/22 NO "update complete" email, and the Activate Payments form still shows the original four business types. Live-account settings (payment methods) are not reachable before activation. Do NOT submit the form until Stripe confirms the manual change to Company / unincorporated_association.
- Gmail draft reply to Stripe Support created (asks for status, and whether a bank statement satisfies the document requirement). Clint to send. Text in drafts.md.

## 2026-12-22 afternoon: "Update from photo" built
- Admin page section: take or choose a photo of the paper schedule, Claude reads meetings and announcements, the person reviews and edits, then Apply. Undo after apply. Routes /api/admin/photo/{extract,apply,restore}, all behind the admin login. Code in lib/photo-*.ts and app/admin/(protected)/PhotoUpdate.tsx. Details in CLAUDE.md.
- Hidden until ANTHROPIC_API_KEY is set. Clint created Console key "rtf-site" (never expires) and pasted it into Vercel Production himself on 12/22. Claude never saw the key. Model: claude-fable-5-2 by default, PHOTO_MODEL overrides.
- Safety: nothing is written before Apply; meetings are inserted before the old rows are deleted; phone numbers and emails are stripped in code; last names are left out by the prompt only; an announcement already on the site defaults to not added.
- Tested: 12 unit tests, lint, build, route auth and limits, and the screens in practice mode on localhost. NOT yet tested when this was written: a real Claude read, a real Apply against the database, a real phone.
- Test image for the first real read: made-up schedule with Friday moved to 6:30 PM and a fake phone number (job temp folder, not in the repo).

## 2026-12-22 afternoon: EIN letter is probably lost; fallback plan
- Derek does not have the IRS EIN letter; "Elaine might" (Clint expects it cannot be found).
- I cannot fetch it from the web. IRS routes (irs.gov/businesses/employer-identification-number): call 800-829-4933, Mon to Fri 7am to 7pm, and request Letter 147C (caller must be someone the IRS has on file as authorized for the EIN; who that is for the group is UNKNOWN); or a digital CP575 through an IRS Business Tax Account (eligibility not checked). Delivery method of a 147C not documented on the pages read.
- Stripe fallback (support.stripe.com "verify your unincorporated entity"): if none of the IRS letters is available, a document showing the entity's NAME and ADDRESS is accepted, for example "any bank-issued document" or a utility bill. Uploaded in the Dashboard, not screenshots. EASIEST PATH: a Synovus bank statement for the group account. Check it shows an address.
- Also worth asking Synovus: the bank may hold a copy of the EIN letter from when the account was opened, and can say the exact name tied to the EIN.
- Photo-to-schedule feature (Clint asked 12/22): admin "Update from photo" button, reads meetings AND announcements, review-then-apply, for Clint plus a couple of others. Needs an Anthropic API key from Clint and a photo of the paper schedule (he will have it tonight). Plan shown, build not started.

## 2026-12-22: packages updated, schedule verified, Tuesday morning meeting added
- Group Conscience 12/21: everybody liked the 7th Tradition demo. No changes requested.
- Dependencies: next 16.2.2 to 16.5.3, react 19.2.4 to 19.3.1, plus supabase-js, tailwind, lucide-react, eslint and types. `npm audit` 21 vulnerable packages (2 critical, 8 high) down to 0. No source changes, no overrides. Lint and build pass; pages, /give redirect, admin login and 401s on unauthenticated writes checked locally; real Supabase reads checked locally.
- Schedule: Clint confirmed every line. Added Tuesday 9:45 AM (Open) to Supabase and data/meetings.json; Tuesday 5:45 PM sort_order moved to 1. Meeting notice now reads "Schedule confirmed by the group in December 2026."
- Global CLAUDE.md: the spent Namecheap credit line was replaced with the express-checkout lesson.
- Note: Next 16.5 `next dev` may rewrite AGENTS.md (agentRules); not disabled, Clint's call.
- Still waiting: Stripe "update complete" email; IRS EIN letter from Derek (text sent 12/22).

## 2026-12-22: Stripe answered by email (thread "Selecting Business Type for Unincorporated Association Account")
- Sheilan, Stripe Support, 12/22 12:16 AM ET: the dashboard form cannot select unincorporated association (API only). Stripe is MANUALLY setting acct_1UonXTDf21hZvVGL to business type Company, structure unincorporated_association, and will write again in the same thread when done. NOT confirmed done yet as of this entry.
- Tax question answered: as a company type the account is registered under the business EIN, and the 1099-K reflects the business, not Clint personally.
- Stripe WILL require a verification document later: IRS Letter 147C, SS-4 confirmation letter, IRS Fax Transmission Letter, or EIN Assistance Letter. Derek needs to find the EIN letter, or the group's IRS responsible party requests a 147C.
- WAITING ON: (1) Stripe's "update complete" email, (2) the IRS EIN letter from Derek. Then finish activation (Clint types EIN, own ID details, bank numbers), statement descriptor, trim live payment methods, live link, swap NEXT_PUBLIC_CONTRIBUTE_URL in Vercel, deploy, $1 test.
- Unknown here: how the 12/21 Group Conscience demo went.

## 2026-12-21: Stripe support case moved to email
- Live agent Jon could not answer in chat, consulted a teammate, and is converting the case to email (goes to the address on the Stripe account; watch that thread). Open questions: (1) can the structure be set to unincorporated association, or which option to pick; (2) does the 1099-K use the group's EIN or the representative's SSN.
- He asked for a screenshot of the form; the options were typed out instead and he accepted that. No EIN, SSN or bank numbers were shared.
- NEXT: when Stripe's email answer arrives, finish activation (acct_1UonXTDf21hZvVGL, stopped at business type, nothing submitted). Legal name "ROAD TO FREEDOM". Ask Derek for the IRS EIN letter.

## 2026-12-21: Stripe docs check on business type
- docs.stripe.com/connect/identity-verification: US business type "company" has a structure "unincorporated_association" (two or more people, no formal entity). Best match for the group. The dashboard activation form does NOT show it; asked support in the live chat how to get it set. No human had joined after about 13 minutes.
- Stripe's tax ID guidance: the Nonprofit type is only for 501(c)(3) organizations. Do not pick Nonprofit.
- Documents Stripe accepts: IRS 147C or SS-4 confirmation letter, name matching the IRS record exactly. Worth asking Derek for the letter.
- Still unverified: whether a 1099-K would use the group's EIN or Clint's SSN under "Unregistered business". Do not submit activation until answered.

## 2026-12-21: asked Stripe support about the business type (Clint chose this route)
- Stripe's AI assistant (not a person): says "Unregistered business" fits an unincorporated group without a 501(c)(3) letter, and that "Nonprofit organization" does not apply without one. If documents are requested: IRS Letter 147C or SS-4 confirmation letter, with the name matching the IRS record exactly; a bank-issued document showing name and address may also work.
- It could NOT confirm whether the account and any 1099-K would be under the group's EIN or the representative's SSN. Handed off to a human by live chat; answer pending when this was written. No EIN or bank numbers were given in the chat. Activation form still not submitted.

## 2026-12-21 later: account name and IRS check
- Derek: the name printed on the group's checks is "ROAD TO FREEDOM" (no "Group"). Use that exact name as the legal name in Stripe.
- IRS Tax Exempt Organization Search (all databases, by organization name "Road To Freedom", state Georgia): NO results. So there is no 501(c)(3) determination on record under that name (name search only; not searched by EIN, and a different registered name is possible, so unverified beyond that).
- Consequence: Stripe's "Nonprofit organization" option is labelled "with 501(c)(3) status" and Stripe may ask for a determination letter the group cannot produce. Business type still undecided; options put to Clint: ask Stripe support which type an unincorporated association with its own EIN should use (Claude's recommendation), or pick Nonprofit and handle a document request if it comes.

## 2026-12-21: Derek delivered the EIN and bank numbers
- Clint sent a photo: the group HAS an EIN, and a check from the group account at Synovus Bank shows the routing and account numbers. The numbers are deliberately NOT written here or anywhere in the project (this file syncs to Drive). Clint has the photo; Claude does not type or store them.
- Stripe live activation started for acct_1UonXTDf21hZvVGL: chose "Create a new account" (no reuse of Color Pop or personal details). STOPPED at the business type step. Stripe's choices: Unregistered business (sole proprietor), Registered business (LLC, partnership, corporation only), Nonprofit organization (labelled 501(c)(3)), Government. No "unincorporated association" option. Waiting on Clint's pick.
- Still needed from Clint: the exact name printed on the check / EIN letter (Stripe checks the legal name against the IRS record for the EIN).

## 2026-12-20 12:30 PM: demo ready for Group Conscience (Mon 12/21 evening)
- Clint asked for the test link on the live site so he can show the group, plus a printed QR sheet for the table.
- LIVE on https://rtfcarrollton.org: /contribute (with a "Demo only, test mode" notice that shows automatically while the link is a Stripe test link), /contribute/print, and /give (307 redirect to the Stripe link). NEXT_PUBLIC_CONTRIBUTE_URL is set in Vercel Production to the SANDBOX link https://buy.stripe.com/test_cNibJ356n8HzdDs1rj9sk00. No real money can move.
- The printed QR encodes https://rtfcarrollton.org/give, not the Stripe link, so the same sheet keeps working when the live link replaces the test one.
- QR sheet PDF: print/7th-tradition-qr-sheet.pdf. One copy sent to printer Brother_MFC_J1205W (job 361). QR not machine-verified here (no decoder installed); scan it with a phone.
- Sandbox payment methods trimmed to Cards, Apple Pay, Google Pay, Cash App Pay for US members (Klarna, Affirm, WeChat Pay, Crypto, Link, Amazon Pay, Kakao Pay turned off). A dozen foreign-only methods are still on in the sandbox; they do not show to US phones. The LIVE account needs the same trim at activation.
- To demo a payment: any amount, card 4242 4242 4242 4242, any future date, any CVC, any ZIP.
- GOING LIVE: activate the Stripe account (EIN, Clint as representative, Derek's bank numbers), set statement descriptor RTF GROUP, trim live payment methods, create the live link, replace NEXT_PUBLIC_CONTRIBUTE_URL in Vercel Production, `vercel --prod`, $1 real test.

## 2026-12-20 evening: Stripe account and test link built
- Clint: build all the Stripe pieces now, connect when Derek delivers.
- Stripe account CREATED under Clint's login as a separate account (not in the colorpop.ink organization): "Road To Freedom Group", live account id acct_1UonXTDf21hZvVGL, its sandbox acct_1UoliPRYRdx1gbpA. Website and description filled in. NOT activated: no bank, no EIN, no identity details entered.
- Sandbox payment link (customer chooses amount, title "7th Tradition"): https://buy.stripe.com/test_cNibJ356n8HzdDs1rj9sk00 (plink_1UonYmRYRdx1gbpAEvXJHgOm). Page renders. No test payment run (Claude does not type card numbers; Clint can use Stripe's 4242 test card).
- Preview deploy (not production) with the test link on: https://rtf-carrollton-q299pageb-clints-projects-adb72f91.vercel.app/contribute (may ask for a Vercel login). Production /contribute still 404.
- Left to do at activation: business type + EIN, Clint as representative, Derek's bank numbers, statement descriptor "RTF GROUP", trim payment methods (sandbox shows Klarna, Affirm, WeChat, Amazon Pay, Crypto by default), create the LIVE payment link, set NEXT_PUBLIC_CONTRIBUTE_URL in Vercel production, `vercel --prod`, $1 live test, print QR sheet.

## 2026-12-20 afternoon: Derek replied
- Derek (12:01 PM text): thinks the group has an EIN (unverified), going to the bank Mon 12/21, will bring the checkbook to Group Conscience (date not known here).
- Follow-up text drafted in drafts.md asking him to get the EIN on file and the exact account name at the bank. Not sent yet.
- Home network DNS was still caching the pre-purchase answers for rtfcarrollton.org at about 12:30 PM (site fine at the source); expected to clear by about 1:15 PM.

## 2026-12-20 later: merged, deployed, domain live
- Branch worktree-seventh-tradition merged to main (fast-forward, 4d6709d) and deployed with `vercel --prod` at Clint's go. Contribution page is still hidden (/contribute returns 404) because NEXT_PUBLIC_CONTRIBUTE_URL is not set.
- https://rtfcarrollton.org is LIVE: certificate issued for apex and www, home, /meetings and /og.png return 200 when tested against Vercel directly. Public DNS (1.1.1.1, 8.8.8.8) resolves to Vercel. This Mac's own DNS cache was still stale at the time, so a browser check from the house may lag (unverified through local DNS).
- Text to Derek SENT by Clint 12/20. Waiting on: routing number, account number, exact account name, EIN yes or no.
- EIN: Clint does not know if the group has one. Recommendation given: if none, get a free EIN at IRS.gov before opening the Stripe account, instead of running it under Clint's Social Security number.
- Next: Derek's answer, then create the separate Stripe account under Clint's login, payment link, set the env var in Vercel, redeploy, $1 live test, print the QR sheet.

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
