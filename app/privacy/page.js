import Link from 'next/link';
import { SUPPORT_EMAIL } from '@/lib/notify';

export const metadata = { title: 'Privacy — Family Phases' };

export default function PrivacyPage() {
  return (
    <main className="wrap policy">
      <h1>Privacy Policy</h1>
      <p className="muted">Last updated: December 18, 2026</p>

      <p>
        Family Phases is made by FireGoat Apps, LLC (&quot;we&quot; or &quot;us&quot;). This policy explains
        what the app keeps about you and your family, and who can see it.
      </p>

      <h2>What we collect</h2>
      <p>
        We store what you and your family enter to coordinate across homes: your name and email address, the
        names of the children and other people you add, custody schedules and changes to them, holidays,
        activities, expenses and the payments you record between homes, messages and comments, to-dos, and files
        you upload (such as insurance cards). When you invite someone, we store their email address to send the
        invitation.
      </p>
      <p>
        If you turn on notifications, we store your phone&apos;s push token so we can reach it. Our hosting
        providers keep standard server logs, such as IP addresses and request times, for security and
        troubleshooting.
      </p>
      <p>
        If you subscribe, Apple handles the payment. We learn whether your subscription is active, never your card
        or payment details.
      </p>

      <h2>How it&apos;s used</h2>
      <p>
        Only to run the service: showing schedules, expenses and messages to the people in your family circle,
        sending sign-in codes, notifications and emails, and keeping calendar feeds up to date. We don&apos;t sell
        your data, show ads, or track you across other apps and websites.
      </p>

      <h2>Who can see your data</h2>
      <p>
        Access follows the roles you set in the app. People you invite see only the arrangements they belong to:
        full access for parents and partners, read-only for viewers. Database rules enforce these boundaries.
        Calendar feed links let anyone who has the link read schedule information, so keep them private.
      </p>

      <h2>Children</h2>
      <p>
        The app is for adults; children don&apos;t have accounts, and we don&apos;t knowingly collect information
        from children under 13. What the app holds about a child is what a parent enters: a name, a calendar color,
        and the schedule, expenses, to-dos and files tagged to them.
      </p>

      <h2>Where your data lives</h2>
      <p>
        The app runs on Vercel, and data is stored with Supabase. Emails are sent by
        Resend. Push notifications go through Expo&apos;s push service and on to Apple or Google, which receive
        your phone&apos;s push token and the notification&apos;s text. Each processes data only to provide its
        service to us. Data is encrypted in transit, and access to it is limited to what running the service
        needs.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your information while your account is open. You can edit or delete what you&apos;ve added at any
        time in the app.
      </p>
      <p>
        To delete your account, open Settings in the app and choose Delete account, or email us and we&apos;ll do
        it for you. Deleting removes your name, email, settings and sign-in, and any arrangement nobody else has
        joined, with everything in it. In an arrangement another home still uses, what you added (messages,
        expenses, payments, to-dos and files) stays with them, marked as from a former member, so their records
        stay complete.
      </p>

      <h2>Your rights</h2>
      <p>
        You can ask us for a copy of your information, or to correct or delete it, by emailing us. We&apos;ll
        respond within 30 days. Settings → Export records in the app also makes a PDF of your arrangement&apos;s
        records at any time.
      </p>

      <h2>Changes and contact</h2>
      <p>
        If this policy changes in a meaningful way, we&apos;ll update the date above and tell you in the app or by
        email. Questions or requests:{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>

      <p style={{ marginTop: 28 }}><Link href="/">← Back to Family Phases</Link></p>
    </main>
  );
}
