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

## Mobile app

`mobile/` is an Expo (React Native) app that talks to the same Supabase project as the web app. It reuses the framework-free modules in `lib/` (`custody.js`, `arrangements.js`, `notify.js`), imported as `@shared/*`, so keep those free of React, Next, and browser APIs.

```bash
cd mobile
cp .env.example .env   # fill in the same URL and anon key as NEXT_PUBLIC_SUPABASE_*
npm install
npx expo start         # Expo Go: everything except push notifications
npm run ios            # development build on the iOS simulator, with push
```

Sign-in uses the emailed 6-digit code. The app has the same sections as the web app: first-run setup, Today, Calendar, Messages, To-Dos, Expenses, Activities, Files, Settings, and the notification list.

Push notifications go through Expo's push service. The app registers each phone's token with `register_push_token`; a trigger on `notifications` POSTs new rows to `/api/push`, which sends pushes for new conversations, replies, and schedule changes. To turn it on, set `PUSH_WEBHOOK_SECRET` on Vercel and store the same value in Supabase Vault as `push_webhook_secret`, with the route's URL as `push_webhook_url`. Real devices also need APNs credentials, which `eas credentials` sets up from a paid Apple Developer account. Expo Go can't receive pushes.

API routes that the app calls accept its Supabase access token as `Authorization: Bearer <token>` (see `lib/supabase/route.js`), alongside the web app's session cookie.

### TestFlight builds

EAS builds the app in the cloud from `app.json`, generating `ios/` itself, so anything native belongs in `app.json` or a config plugin rather than a hand edit to the local `ios/` folder. `mobile/.env` is gitignored and never reaches EAS. The Supabase values live in the project's EAS `production` environment instead, set once with `npx eas-cli@latest env:set production --name EXPO_PUBLIC_SUPABASE_URL --value … --visibility plaintext`, and the same again for `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

```bash
cd mobile
npx eas-cli@latest build --platform ios --profile production   # first run creates signing and push credentials
npx eas-cli@latest submit --platform ios --latest              # uploads it to App Store Connect for TestFlight
```

Both need the paid Apple Developer account. EAS stores the build number and bumps it on every build; bump `version` in `app.json` yourself for a new release.

To put a build on your own phone without TestFlight or a cable, use the `preview` profile. It builds in the cloud and gives a link that installs the app. On iOS each phone has to be registered first (`npx eas-cli@latest device:create`, which gives a link to open on the phone), and it also needs the paid account. On Android it builds an .apk anyone can install.

```bash
npx eas-cli@latest build --platform ios --profile preview
npx eas-cli@latest build --platform android --profile preview
```

### App Store listing

`mobile/store.config.json` holds the listing: name, subtitle, description, keywords, categories and the support and privacy URLs. Once the app exists in App Store Connect, `npx eas-cli@latest metadata:push` from `mobile/` uploads it. The URLs point at familyphases.app, so push only after that domain serves the site.

These parts are filled in by hand in App Store Connect.

**App Privacy.** No tracking. Everything below is linked to the person's identity and used only for App Functionality:

- Contact Info: Name, Email Address
- User Content: Emails or Text Messages (in-app messages), Photos or Videos (receipts, uploaded photos), Other User Content (schedules, expenses, to-dos, files)
- Financial Info: Other Financial Info (expenses and payments recorded between homes)
- Identifiers: User ID

Add Diagnostics → Crash Data once crash reporting ships, and Purchases → Purchase History with subscriptions.

**Age rating.** No objectionable content. Answer yes to user-generated content and to messaging between users: people only see content from family members they invited, with no public feed or strangers.

**App Review notes.** Give the App Review account's email and password (see below). The login screen asks for a password instead of emailing a code. The account has a small made-up family, so the calendar, expenses and messages all have content.

### Android release

The same code builds for Android. What it needs is mostly accounts and credentials:

1. **Google Play Console account** ($25 once). A new personal account must run a closed test with at least 12 testers, opted in for 14 days in a row, before it can publish to production. Run the family beta there.
2. **Push.** Create a Firebase project, add an Android app with the package `me.natearnold.familyphases`, and download its `google-services.json`. Upload it in the EAS dashboard as a secret file variable named `GOOGLE_SERVICES_JSON` in the `production` environment; `mobile/app.config.js` passes it to the build. Then give EAS the FCM V1 key: `npx eas-cli@latest credentials`, then Android → production → Google Service Account → FCM V1 → upload the key. A local build picks up `mobile/google-services.json` if present (gitignored).
3. **Build and submit.**

   ```bash
   cd mobile
   npx eas-cli@latest build --platform android --profile production   # an .aab
   npx eas-cli@latest submit --platform android --latest              # to the closed testing (alpha) track
   ```

4. **Play Console listing:** store listing, Data safety form, content rating, the App Review sign-in below, and the account deletion URL, `https://family-phases.vercel.app/delete-account`.

### App Review account

App Review and Google Play reviewers can't read a sign-in email, so one account signs in with a password. When someone types the address in `EXPO_PUBLIC_REVIEW_EMAIL`, the login screen asks for a password instead of emailing a code. Create the account, with a small made-up family on it, from the repo root:

```bash
set -a; source .env.local; set +a
REVIEW_EMAIL=… REVIEW_PASSWORD=… node scripts/create-review-account.mjs
npx eas-cli@latest env:set production --name EXPO_PUBLIC_REVIEW_EMAIL --value … --visibility plaintext
```

Put the same email and password in the sign-in notes in App Store Connect and the Play Console. Running the script again resets the password.

## Deleting accounts

People delete their own account in Settings → Delete account, which calls `/api/delete-account`. The web page `/delete-account` does the same for anyone signed in on the web and explains the other ways, as Google Play requires. The `ACCOUNT DELETION` section of `supabase/schema.sql` says what goes and what stays. Profiles no longer follow `auth.users`, so deleting a user from the Supabase dashboard leaves their data behind. Use the app, or run `select delete_account('<user id>')` first.

## How invites work

Settings → People & invites. Enter the person's email; when they sign in with that address they're connected automatically — a co-parent to their arrangement, a partner to the whole household. There's no invite email yet, so send them the app link yourself.

## Testing

`npm test` runs the fast suite (no network): custody/balance/activity math, display-name rules, and page-level integration tests that render the dashboard, shell, and calendar against a faked Supabase. CI (GitHub Actions) runs the same suite plus a production build on every push.

`cd mobile && npm test` runs the mobile app's suite with Jest. It covers the app's own logic (ledger CSV, to-do and activity wording, paging) and renders the Today, Messages and Expenses screens and the new to-do and conversation sheets against a fake Supabase, on phone and iPad widths. The navigation router is mocked, so tests check where a screen navigates rather than rendering the destination. CI runs it alongside the mobile linter.

`npm run test:rls` is the security suite. It needs live credentials (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`) and verifies the row-level-security boundaries — outsider isolation, viewer read-only access, comment/expense deletion rules — using throwaway users it creates and deletes itself. It never touches existing family data, but run it after any schema or policy change.

## Things to know

- **Approvals:** expenses above the arrangement's threshold (default $500) need the other parent's approval before they count toward the balance. Schedule changes are proposals until accepted. Both are instant while the co-parent hasn't joined yet.
- **Ledger export:** Expenses page → "Export ledger (CSV)" — full history with running balance.
- **Calendar feed:** Settings → Household tools has a private iCal URL; subscribe in Google/Apple Calendar.
- **v1 import:** if you used the single-file prototype (FamilySync), export its JSON backup and import it in Settings → Household tools.
- **Email notifications** are optional. In-app notifications always work; to also send email, create a [Resend](https://resend.com) account and set `RESEND_API_KEY`.
