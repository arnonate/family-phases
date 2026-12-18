import Link from 'next/link';
import { SUPPORT_EMAIL } from '@/lib/notify';

export const metadata = { title: 'Terms — Family Phases' };

export default function TermsPage() {
  return (
    <main className="wrap policy">
      <h1>Terms of Service</h1>
      <p className="muted">Last updated: December 18, 2026</p>

      <p>
        Family Phases is made by FireGoat Apps, LLC (&quot;we&quot; or &quot;us&quot;). These terms are an
        agreement between you and us. By creating an account or accepting an invitation, you agree to them.
      </p>

      <h2>The service</h2>
      <p>
        Family Phases helps families coordinate custody schedules, expenses, messages, activities and to-dos
        across homes. You must be 18 or older to have an account. Children don&apos;t have accounts; a parent
        adds what the family needs about them.
      </p>

      <h2>Not legal or financial advice</h2>
      <p>
        The app is a coordination tool. Schedules, expense splits and records kept here are whatever your family
        agrees they are. They don&apos;t create, change or prove a legal custody arrangement or a financial
        obligation. For those, talk to a lawyer or other professional.
      </p>

      <h2>Your account</h2>
      <p>
        Sign-in is tied to your email address, so keep that inbox secure. You&apos;re responsible for activity
        under your account, and for inviting only people you mean to share your family&apos;s information with.
      </p>

      <h2>Your content</h2>
      <p>
        What you add stays yours. You give us permission to store it, process it and show it to the people in your
        family circle according to the roles you&apos;ve set, only to run the service. You&apos;re responsible
        for having the right to share what you add.
      </p>

      <h2>Subscriptions</h2>
      <p>
        Some features may need a paid subscription. Subscriptions are bought through Apple and billed to your Apple
        account. The price and billing period are shown before you buy. A subscription renews automatically unless
        you cancel it at least 24 hours before the current period ends. Manage or cancel it in your Apple account
        settings; after canceling, you keep access until the period you paid for ends. Refunds are handled by
        Apple under its policies.
      </p>
      <p>
        Deleting your Family Phases account doesn&apos;t cancel a subscription. Cancel it with Apple first.
      </p>

      <h2>Acceptable use</h2>
      <p>
        Don&apos;t use the app to harass or threaten anyone, to store unlawful content, to try to reach data
        belonging to other families, or to interfere with the service.
      </p>

      <h2>No warranty</h2>
      <p>
        The service is provided as is and as available, without warranties of any kind, to the extent the law
        allows. We work to keep it reliable but can&apos;t promise it will be uninterrupted or error-free. Keep your
        own records of anything legally important.
      </p>

      <h2>Limits on liability</h2>
      <p>
        To the extent the law allows, we aren&apos;t liable for indirect, incidental, special or consequential
        damages, or for decisions made or missed based on information in the app. Our total liability for any
        claim about the service is limited to the greater of what you paid for it in the 12 months before the claim
        and $50.
      </p>

      <h2>Apple</h2>
      <p>
        If you got the app from the App Store, these terms are between you and us, not Apple. Apple isn&apos;t
        responsible for the app, its content, its maintenance or support, or any claim about it, including
        product liability, legal compliance or intellectual property claims. If the app fails to meet a warranty
        that applies by law, you may tell Apple and it will refund the app&apos;s purchase price, if any; Apple has
        no other warranty obligation. Your use must also follow the App Store&apos;s usage rules. Apple and its
        subsidiaries are third-party beneficiaries of these terms and may enforce them against you.
      </p>

      <h2>Ending things</h2>
      <p>
        You can stop using the service and delete your account at any time from Settings in the app. The{' '}
        <Link href="/privacy">privacy policy</Link> explains what deleting removes. We may suspend or close
        accounts that break these terms. The sections on liability, warranty and governing law still apply after
        an account is closed.
      </p>

      <h2>Governing law</h2>
      <p>
        These terms are governed by the laws of the State of Missouri, without regard to its conflict-of-law rules.
        Any dispute about them or the service will be heard in the state or federal courts located in Missouri,
        and you and we agree to those courts&apos; jurisdiction.
      </p>

      <h2>Changes and contact</h2>
      <p>
        If these terms change in a meaningful way, we&apos;ll update the date above and tell you in the app or by
        email before the change applies. Questions:{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>

      <p style={{ marginTop: 28 }}><Link href="/">← Back to Family Phases</Link></p>
    </main>
  );
}
