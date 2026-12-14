import { describe, expect, it } from 'vitest';
import { safeNext } from '@/lib/safe-next';

describe('safeNext', () => {
  it('keeps same-site paths', () => {
    expect(safeNext('/delete-account')).toBe('/delete-account');
  });
  it('falls back to the dashboard for anything else', () => {
    for (const bad of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example', 'delete-account']) {
      expect(safeNext(bad)).toBe('/dashboard');
    }
  });
});
