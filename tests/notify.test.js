import { describe, it, expect } from 'vitest';
import { notifHref } from '@/lib/notify';
import { smsBody, normalizePhone, formatPhone } from '@/lib/sms';

describe('notification routing', () => {
  it('maps types to their page', () => {
    expect(notifHref('post_comment')).toBe('/messages');
    expect(notifHref('deviation_accepted')).toBe('/calendar');
    expect(notifHref('file')).toBe('/files');
    expect(notifHref('mystery')).toBe('/dashboard');
  });
});

describe('sms bodies', () => {
  const base = { id: 7, user_id: 'u', read: false, message: 'Nate replied in "Fall break": sounds good', ref_id: 'ref-1' };
  const url = 'https://phases.example';

  it('texts messages and schedule changes with a link to the page', () => {
    expect(smsBody({ ...base, type: 'post_comment' }, url))
      .toBe(`Family Phases: ${base.message}\nhttps://phases.example/messages`);
    expect(smsBody({ ...base, type: 'deviation_proposed' }, url)).toMatch(/\/calendar$/);
    expect(smsBody({ ...base, type: 'deviation_declined' }, '')).toBe(`Family Phases: ${base.message}`);
  });

  it("skips the actor's own (pre-read) copy", () => {
    expect(smsBody({ ...base, type: 'post', read: true }, url)).toBe(null);
  });

  it('leaves other types to the bell and digest', () => {
    expect(smsBody({ ...base, type: 'expense_pending' }, url)).toBe(null);
    expect(smsBody({ ...base, type: 'file' }, url)).toBe(null);
  });

  it('trims long messages', () => {
    const body = smsBody({ ...base, type: 'post', message: 'x'.repeat(500) }, '');
    expect(body.length).toBe('Family Phases: '.length + 280);
    expect(body.endsWith('…')).toBe(true);
  });
});

describe('phone numbers', () => {
  it('normalizes US numbers to E.164', () => {
    expect(normalizePhone('(555) 123-4567')).toBe('+15551234567');
    expect(normalizePhone('1-555-123-4567')).toBe('+15551234567');
    expect(normalizePhone('+1 555 123 4567')).toBe('+15551234567');
  });

  it('rejects anything else', () => {
    expect(normalizePhone('123-4567')).toBe(null);
    expect(normalizePhone('+44 20 7946 0958')).toBe(null);
    expect(normalizePhone('')).toBe(null);
  });

  it('formats for display', () => {
    expect(formatPhone('+15551234567')).toBe('(555) 123-4567');
  });
});
