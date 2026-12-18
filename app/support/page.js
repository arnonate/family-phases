import Link from 'next/link';
import { SUPPORT_EMAIL as EMAIL } from '@/lib/notify';

export const metadata = { title: 'Help — Family Phases' };

// The store listings' support URL, and the app's Help screen. Public, so it
// works without signing in.
export default function SupportPage() {
  return (
    <main className="wrap policy">
      <h1>Help and support</h1>
      <p>
        Questions, problems or ideas: email <a href={`mailto:${EMAIL}?subject=Family%20Phases%20help`}>{EMAIL}</a>.
      </p>

      <h2>How do I invite the other parent?</h2>
      <p>
        In the app, open Settings, then People &amp; invites under your arrangement. Enter their email and
        they&apos;ll get a link to join. You can invite a partner to your home, or a read-only viewer such as a
        grandparent, from the same screen.
      </p>

      <h2>How do schedule changes work?</h2>
      <p>
        On the Calendar, tap Propose change and pick the days. The other home accepts or declines it. Once
        accepted, it shows on both calendars. Until then, the regular schedule stands.
      </p>

      <h2>I&apos;m not getting notifications</h2>
      <p>
        Check Settings, then Notifications in the app, which also shows whether this phone can receive them. If it
        says they&apos;re off, turn them on for Phases in your phone&apos;s own Settings.
      </p>

      <h2>Can I see the schedule in my own calendar?</h2>
      <p>
        Yes. Settings, then Calendar feeds, gives a link to subscribe to from Apple Calendar or Google Calendar. It
        updates on its own.
      </p>

      <h2>How do I get a copy of our records?</h2>
      <p>
        Settings, then Export records (PDF), makes a dated PDF of the schedule, expenses, messages and to-dos for
        the period you choose, ready to save, print or share with a mediator.
      </p>

      <h2>Can messages be deleted?</h2>
      <p>
        Yes, by the person who wrote them. Family Phases is built for families who get along, so it doesn&apos;t
        lock messages the way court-focused apps do. An export shows what existed when it was made.
      </p>

      <h2>How do I delete my account?</h2>
      <p>
        In the app, open Settings and choose Delete account. You can also do it <Link href="/delete-account">on
        the web</Link>, which explains what deleting removes.
      </p>

      <p style={{ marginTop: 28 }}>
        <Link href="/privacy">Privacy policy</Link> · <Link href="/terms">Terms of use</Link> ·{' '}
        <Link href="/">Family Phases</Link>
      </p>
    </main>
  );
}
