import Link from 'next/link';

export const metadata = { title: 'Privacy — Family Phases' };

export default function PrivacyPage() {
  return (
    <main className="wrap policy">
      <h1>Privacy Policy</h1>
      <p className="muted">Last updated: December 14, 2026</p>

      <h2>What we collect</h2>
      <p>
        Family Phases stores the information you and your family enter to coordinate
        co-parenting: your name and email address, the names of family members you add,
        custody schedules, activities, expenses, to-dos, comments, and files you upload
        (such as insurance cards). If you turn on notifications, the app also stores your
        phone&apos;s push token so we can reach it. We don&apos;t collect anything beyond what
        the app needs to work.
      </p>

      <h2>How it&apos;s used</h2>
      <p>
        Your information is used only to run the service: showing schedules and expenses to
        the people in your family circle, sending notifications and digest emails, and keeping
        calendar feeds up to date. We don&apos;t sell your data, show ads, or share your
        information with anyone outside the services that host the app.
      </p>

      <h2>Who can see your data</h2>
      <p>
        Access follows the permissions you set in the app. People you invite see only the
        arrangements they belong to, in the role you gave them — full access for parents and
        partners and read-only for viewers. Database-level rules enforce these boundaries. Calendar feed links grant
        read access to schedule information for anyone who has the link, so treat them as private.
      </p>

      <h2>Children</h2>
      <p>
        Children don&apos;t have accounts. The app holds only what a parent enters about them:
        a name, a calendar color, and the schedule, expenses, to-dos and files tagged to them.
      </p>

      <h2>Where your data lives</h2>
      <p>
        The app runs on Vercel, data is stored with Supabase, and emails are delivered by
        Resend. Push notifications go through Expo&apos;s push service and on to Apple or
        Google, which receive your phone&apos;s push token and the notification&apos;s text. Each
        processes data only to provide their service to us.
      </p>

      <h2>Your choices</h2>
      <p>
        You can edit or delete the content you&apos;ve added at any time in the app.
      </p>
      <p>
        To delete your account, open Settings in the app and choose Delete account, or email us
        and we&apos;ll do it for you. Deleting removes your name, email, settings and sign-in,
        and any arrangement nobody else has joined, with everything in it. In an arrangement
        another home still uses, what you added (messages, expenses, payments, to-dos and files)
        stays with them, marked as from a former member, so their records stay complete.
      </p>

      <h2>Changes &amp; contact</h2>
      <p>
        If this policy changes meaningfully, we&apos;ll note it here. Questions:{' '}
        <a href="mailto:phases@apps.natearnold.me">phases@apps.natearnold.me</a>.
      </p>

      <p style={{ marginTop: 28 }}><Link href="/">← Back to Family Phases</Link></p>
    </main>
  );
}
