import { describe, it, expect, vi } from 'vitest';
import { expoMessage, sendExpoPush } from '@/lib/expo-push';

const payload = { title: 'New reply', body: 'Christin replied', url: '/messages', tag: 'post-1' };
const tickets = list => ({ ok: true, status: 200, json: async () => ({ data: list }) });

describe('expo push', () => {
  it('builds a message that replaces earlier pushes for the same source', () => {
    expect(expoMessage('ExpoPushToken[a]', payload, { id: 7, type: 'post_comment' }, 3)).toEqual({
      to: 'ExpoPushToken[a]', title: 'New reply', body: 'Christin replied', sound: 'default',
      data: { id: 7, type: 'post_comment' }, collapseId: 'post-1', badge: 3,
    });
    expect(expoMessage('t', payload, {})).not.toHaveProperty('badge');
  });

  it('sends in batches of 100 and reports unregistered devices', async () => {
    const msgs = Array.from({ length: 150 }, (_, i) => expoMessage(`ExpoPushToken[${i}]`, payload, {}));
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(tickets(Array.from({ length: 100 }, (_, i) =>
        i === 5 ? { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } } : { status: 'ok', id: `r${i}` })))
      .mockResolvedValueOnce(tickets(Array.from({ length: 50 }, () => ({ status: 'ok', id: 'x' }))));
    const res = await sendExpoPush(msgs, fetchImpl);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toHaveLength(100);
    expect(res).toEqual({ sent: 149, dead: ['ExpoPushToken[5]'] });
  });

  it('keeps tokens on other errors and survives a rejected batch', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(tickets([{ status: 'error', message: 'rate', details: { error: 'MessageRateExceeded' } }]))
      .mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({ errors: [{ message: 'down' }] }) });
    expect(await sendExpoPush([expoMessage('a', payload, {})], fetchImpl)).toEqual({ sent: 0, dead: [] });
    expect(await sendExpoPush([expoMessage('b', payload, {})], fetchImpl)).toEqual({ sent: 0, dead: [] });
  });
});
