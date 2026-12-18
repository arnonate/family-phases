import Link from 'next/link';
import DeleteButton from './DeleteButton';
import { SUPPORT_EMAIL } from '@/lib/notify';

export const metadata = { title: 'Delete your account — Family Phases' };

// Google Play requires a web page where people can delete their account
// without the app installed. Public, so it works signed out; signed in on the
// web, it can do the deletion itself through /api/delete-account.
export default function DeleteAccountPage() {
  return (
    <main className="wrap policy">
      <h1>Delete your Family Phases account</h1>

      <h2>In the app</h2>
      <p>Open Settings and choose Delete account, then confirm. It takes effect right away.</p>

      <h2>On the web</h2>
      <DeleteButton />

      <h2>By email</h2>
      <p>
        Email <a href={`mailto:${SUPPORT_EMAIL}?subject=Delete%20my%20account`}>{SUPPORT_EMAIL}</a> from
        the address you sign in with, and we&apos;ll delete the account and reply when it&apos;s done.
      </p>

      <h2>What deleting removes</h2>
      <p>
        Your name, email, settings and sign-in, and any arrangement nobody else has joined, with
        everything in it. In an arrangement another home still uses, what you added (messages,
        expenses, payments, to-dos and files) stays with them, marked as from a former member, so
        their records stay complete. The <Link href="/privacy">privacy policy</Link> has more.
      </p>

      <p style={{ marginTop: 28 }}><Link href="/">← Back to Family Phases</Link></p>
    </main>
  );
}
