# Family Phases 🌗

*Every family has its phases.* Co-parenting schedules, expenses, and reminders for a blended household. Built with Next.js and Supabase.

The moon glyphs throughout the app show the share of kids home on any given night — all six under your roof is a full moon.

Supports multiple co-parenting arrangements under one household, each with its own children, custody pattern, expense split, and approval threshold. Household partners see everything; co-parents see only their own arrangement (enforced by Postgres row-level security).

## Setup (about 15 minutes)

**1. Create a Supabase project** at [supabase.com](https://supabase.com) (free tier is fine).

**2. Run the schema.** In the Supabase dashboard open SQL Editor, paste the contents of `supabase/schema.sql`, and run it. This creates all tables, security policies, notification triggers, and the storage buckets for receipts and files.

**3. Configure auth.** In Authentication → URL Configuration, set the Site URL to your app's URL (`http://localhost:3000` for local use) and add `http://localhost:3000/auth/callback` (and later your production equivalent) to Redirect URLs. Email sign-in links are enabled by default.

**4. Set environment variables.** Copy `.env.example` to `.env.local` and fill in the URL and keys from Project Settings → API.

**5. Run it.**

```
yarn
yarn dev
```

(npm works too: `npm install && npm run dev`.)

Open http://localhost:3000, sign in with your email, and follow the setup screen.

## Deploying (Vercel)

Push the repo to GitHub, import it at [vercel.com](https://vercel.com), and add the same environment variables (set `NEXT_PUBLIC_APP_URL` to your production URL). Update the Supabase Site URL and Redirect URLs to match. The included `vercel.json` schedules the email-notification cron; it does nothing unless you add a `RESEND_API_KEY`.

## Text notifications (optional)

New messages, replies, and schedule-change proposals and decisions go out as texts to anyone who adds and verifies a mobile number in Settings. US numbers only. Replying STOP turns texts off for that person.

1. In [Twilio](https://www.twilio.com), get a number that can send to US phones. A local number needs A2P 10DLC registration; a toll-free number needs toll-free verification. Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` (the number, or a Messaging Service SID), and a random `SMS_WEBHOOK_SECRET` in `.env.local` and on Vercel.
2. Tell the database where to send notifications. The `SMS` section of `schema.sql` posts each new notification for someone with a verified number to `/api/sms` using two Vault secrets. Create them in the SQL Editor:

   ```sql
   select vault.create_secret('https://<your app>/api/sms', 'sms_webhook_url');
   select vault.create_secret('<SMS_WEBHOOK_SECRET>', 'sms_webhook_secret');
   ```

Without the Twilio settings, the Settings card stays hidden and nothing else changes.

## Mobile app (in progress)

`mobile/` is an Expo (React Native) app that talks to the same Supabase project as the web app. It reuses the framework-free modules in `lib/` (`custody.js`, `arrangements.js`), imported as `@shared/*`, so keep those free of React, Next, and browser APIs.

```bash
cd mobile
cp .env.example .env   # fill in the same URL and anon key as NEXT_PUBLIC_SUPABASE_*
npm install
npx expo start         # press i for the iOS simulator, or scan the QR code with Expo Go
```

Sign-in uses the emailed 6-digit code. So far the app has Today, Calendar (with day details, comments, and schedule-change proposals), Messages, and Settings. Family setup, expenses, to-dos, activities, and files still happen on the web.

API routes that the app calls accept its Supabase access token as `Authorization: Bearer <token>` (see `lib/supabase/route.js`), alongside the web app's session cookie.

## How invites work

Settings → People & invites. Enter the person's email; when they sign in with that address they're connected automatically — a co-parent to their arrangement, a partner to the whole household. There's no invite email yet, so send them the app link yourself.

## Testing

`npm test` runs the fast suite (no network): custody/balance/activity math, display-name rules, and page-level integration tests that render the dashboard, shell, and calendar against a faked Supabase — including the child-account gating. CI (GitHub Actions) runs the same suite plus a production build on every push.

`npm run test:rls` is the security suite. It needs live credentials (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`) and verifies the row-level-security boundaries — outsider isolation, child read-only access, comment/expense deletion rules — using throwaway users it creates and deletes itself. It never touches existing family data, but run it after any schema or policy change.

## Things to know

- **Approvals:** expenses above the arrangement's threshold (default $500) need the other parent's approval before they count toward the balance. Schedule changes are proposals until accepted. Both are instant while the co-parent hasn't joined yet.
- **Ledger export:** Expenses page → "Export ledger (CSV)" — full history with running balance.
- **Calendar feed:** Settings → Household tools has a private iCal URL; subscribe in Google/Apple Calendar.
- **v1 import:** if you used the single-file prototype (FamilySync), export its JSON backup and import it in Settings → Household tools.
- **Email notifications** are optional. In-app notifications always work; to also send email, create a [Resend](https://resend.com) account and set `RESEND_API_KEY`.
