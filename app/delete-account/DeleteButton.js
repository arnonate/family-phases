'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supa } from '@/lib/supabase/client';

// The web half of /delete-account: signed in, a confirm-then-delete button;
// signed out, a link to sign in first.
export default function DeleteButton() {
  const [user, setUser] = useState(undefined);
  const [state, setState] = useState('idle'); // idle | busy | done | error

  useEffect(() => { supa().auth.getUser().then(({ data }) => setUser(data.user || null)); }, []);

  async function remove() {
    if (!window.confirm("Delete your Family Phases account? This can't be undone.")) return;
    setState('busy');
    const res = await fetch('/api/delete-account', { method: 'POST' }).catch(() => null);
    const body = await res?.json().catch(() => ({}));
    if (!res?.ok || !body?.ok) { setState('error'); return; }
    await supa().auth.signOut().catch(() => {});
    setState('done');
  }

  if (state === 'done') return <p><b>Your account has been deleted.</b></p>;
  if (user === undefined) return <p className="muted">Checking whether you&apos;re signed in…</p>;
  if (!user) {
    return (
      <p>
        <Link href="/login?next=/delete-account">Sign in</Link> with the email you use in the app, then come back to
        this page to delete your account here.
      </p>
    );
  }
  return (
    <>
      <p>Signed in as <b>{user.email}</b>.</p>
      <button type="button" className="btn" onClick={remove} disabled={state === 'busy'}>
        {state === 'busy' ? 'Deleting…' : 'Delete my account'}
      </button>
      {state === 'error' && <p className="muted">Couldn&apos;t delete the account. Please try again, or email us.</p>}
    </>
  );
}
