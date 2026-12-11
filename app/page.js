import Link from 'next/link';
import {
  CalendarDays, Repeat, Receipt, MessagesSquare, FolderOpen, Smile, CalendarCheck, Mail,
} from 'lucide-react';
import Moon from '@/components/Moon';
import { PRESETS } from '@/lib/custody';

export const metadata = {
  title: 'Family Phases — every week, in phase',
  description: 'One calendar for two homes. Custody schedules, schedule changes, shared expenses, and messages for co-parents and blended families.',
};

// Signed-in visitors never see this page; middleware sends them to /dashboard.

// A sample blended household: two kids on a 2-2-3 rotation with one co-parent,
// one kid every other weekend with another. Each night's moon is the share of
// all three kids under this roof, same as the app's own calendar.
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const NIGHTS = PRESETS['223'].map((a, i) =>
  ((a === 'h' ? 2 : 0) + (PRESETS.eow[(i + 4) % 14] === 'h' ? 1 : 0)) / 3);

const FEATURES = [
  [CalendarDays, 'A custody calendar that knows the pattern',
    'Alternating weeks, 2-2-3, 2-2-5-5, every other weekend, or your own 14-day cycle. Set it once and every night fills itself in.'],
  [Repeat, 'Swaps without the back-and-forth',
    'Propose a schedule change, and the other home accepts or declines in the app. The calendar updates only when you both agree.'],
  [Receipt, 'Expenses that settle themselves',
    'Log costs with receipts, split them your way, and approve or dispute. Record a payment and the expenses it covers lock as paid.'],
  [MessagesSquare, 'Messages and to-dos in one place',
    'Keep conversations about the kids out of your texts, and assign the camp form to whoever is picking it up.'],
  [FolderOpen, 'The files you always need',
    'Insurance cards, school forms, and photos, shared between homes and ready on your phone at the pediatrician’s desk.'],
  [Mail, 'A morning email to start the day',
    'Today’s schedule and everything new since yesterday, every morning. Subscribe in Google or Apple Calendar to see custody days there too.'],
];

export default function Landing() {
  return (
    <div className="lp">
      <header className="lp-nav">
        <Link href="/" className="lp-logo">
          <img src="/brand/family-phases-mark-on-navy.svg" alt="" />
          <span>Family Phases</span>
        </Link>
        <Link href="/login" className="lp-btn ghost">Sign in</Link>
      </header>

      <section className="lp-hero">
        <div className="lp-hero-copy">
          <p className="lp-eyebrow">For co-parents and blended families</p>
          <h1>Two homes.<br />One calendar.</h1>
          <p className="lp-lede">
            Family Phases keeps custody schedules, swaps, shared expenses, and the paperwork
            in one place, so both homes always know who has the kids tonight.
          </p>
          <div className="lp-cta">
            <Link href="/login" className="lp-btn">Get started</Link>
            <Link href="/login" className="lp-link">Already have an account? Sign in →</Link>
          </div>
        </div>

        <div className="lp-phase-card" aria-label="Two weeks of nights, shown as moon phases">
          <div className="lp-phase-head">
            <span>Next two weeks</span>
            <span className="lp-phase-legend"><Moon size={14} frac={1} /> all home <Moon size={14} frac={0} /> quiet</span>
          </div>
          {[0, 7].map(start => (
            <div className="lp-week" key={start}>
              {NIGHTS.slice(start, start + 7).map((f, i) => (
                <div className="lp-night" key={i}>
                  <span>{DAYS[i]}</span>
                  <Moon size={30} frac={f} />
                </div>
              ))}
            </div>
          ))}
          <div className="lp-phase-foot">
            <span className="lp-pill">Swap proposed</span>
            <span>Fri the 12th → Sam&apos;s house</span>
          </div>
        </div>
      </section>

      <section className="lp-moon">
        <div className="lp-moon-row" aria-hidden="true">
          {[0, 0.25, 0.5, 0.75, 1].map(f => <Moon key={f} size={40} frac={f} />)}
        </div>
        <h2>Every family has its phases.</h2>
        <p>
          The moon shows how full your house is each night. Every kid under your roof is a
          full moon; a quiet night is a new one. Run more than one arrangement and it all
          rolls up into a single view.
        </p>
      </section>

      <section className="lp-features">
        {FEATURES.map(([Icon, title, body]) => (
          <div className="lp-feature" key={title}>
            <div className="lp-icon"><Icon size={20} strokeWidth={2.2} /></div>
            <h3>{title}</h3>
            <p>{body}</p>
          </div>
        ))}
      </section>

      <section className="lp-privacy">
        <div>
          <h2>Each home sees only what it should.</h2>
          <p>
            Co-parents see just the arrangement you share. Your partner sees the whole household.
            Kids get their own view. The rules are enforced by the database itself, not by
            hiding buttons.
          </p>
        </div>
        <ul>
          <li><CalendarCheck size={18} /> Subscribe to your schedule in Google, Apple, or Outlook Calendar</li>
          <li><Mail size={18} /> A morning email whenever there’s news, with today’s schedule on top</li>
          <li><Smile size={18} /> Add it to your Home Screen and it works like an app</li>
        </ul>
      </section>

      <section className="lp-final">
        <h2>Get every week in phase.</h2>
        <p>Sign in with your email. Setup takes a few minutes, and you can invite the other home when you&apos;re ready.</p>
        <Link href="/login" className="lp-btn">Get started</Link>
      </section>

      <footer className="lp-footer">
        <div className="lp-logo">
          <img src="/brand/family-phases-mark-on-navy.svg" alt="" />
          <span>Family Phases</span>
        </div>
        <nav>
          <Link href="/login">Sign in</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <a href="mailto:phases@apps.natearnold.me">Contact</a>
        </nav>
      </footer>
    </div>
  );
}
