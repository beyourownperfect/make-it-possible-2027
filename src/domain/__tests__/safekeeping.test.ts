import { describe, expect, it } from 'vitest';
import { EMPTY_SAFEKEEPING, isBackupDue, keepAdvice } from '../safekeeping';

const NOW = Date.parse('2027-03-31T12:00:00.000Z');
const daysAgo = (days: number) => new Date(NOW - days * 86_400_000).toISOString();

describe('isBackupDue', () => {
  it('never asks someone who has not made anything', () => {
    expect(isBackupDue(EMPTY_SAFEKEEPING, daysAgo(0), false, NOW)).toBe(false);
  });

  it('asks after a month, or after a week when the browser may clear the board', () => {
    const record = { ...EMPTY_SAFEKEEPING, firstEditAt: daysAgo(8) };
    expect(isBackupDue(record, daysAgo(1), true, NOW)).toBe(false);
    expect(isBackupDue(record, daysAgo(1), false, NOW)).toBe(true);
    expect(isBackupDue({ ...record, firstEditAt: daysAgo(31) }, daysAgo(1), true, NOW)).toBe(true);
  });

  it('stays quiet when nothing changed since the last backup, or after Not now', () => {
    const record = { ...EMPTY_SAFEKEEPING, firstEditAt: daysAgo(90) };
    expect(isBackupDue({ ...record, lastBackupAt: daysAgo(60) }, daysAgo(61), true, NOW)).toBe(false);
    expect(isBackupDue({ ...record, lastBackupAt: daysAgo(60) }, daysAgo(2), true, NOW)).toBe(true);
    expect(isBackupDue({ ...record, snoozedAt: daysAgo(3) }, daysAgo(2), true, NOW)).toBe(false);
  });
});

describe('keepAdvice', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
  const macSafari = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
  const macChrome = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

  it('suggests the Home Screen or Dock only where Safari needs it', () => {
    expect(keepAdvice(iphone, 5, false)).toBe('home-screen');
    expect(keepAdvice(macSafari, 5, false)).toBe('home-screen');
    expect(keepAdvice(macSafari, 0, false)).toBe('dock');
    expect(keepAdvice(macChrome, 0, false)).toBe('ask-browser');
    expect(keepAdvice(iphone, 5, true)).toBe('ask-browser');
  });
});
