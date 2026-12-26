// Decides when to suggest a backup file, the only copy that survives cleared browser data.

export interface Safekeeping {
  firstEditAt: string | null;
  lastBackupAt: string | null;
  snoozedAt: string | null;
}

export const EMPTY_SAFEKEEPING: Safekeeping = {
  firstEditAt: null,
  lastBackupAt: null,
  snoozedAt: null,
};

const DAY_MS = 24 * 60 * 60 * 1000;
const PROTECTED_INTERVAL_DAYS = 30;
/** Safari may clear unprotected boards after 7 days of browsing without a visit. */
const UNPROTECTED_INTERVAL_DAYS = 7;

function timeOf(iso: string | null): number {
  const time = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(time) ? 0 : time;
}

export function isBackupDue(
  record: Safekeeping,
  boardUpdatedAt: string,
  isProtected: boolean,
  now: number,
): boolean {
  if (!record.firstEditAt) return false;
  const lastBackup = timeOf(record.lastBackupAt);
  if (lastBackup && timeOf(boardUpdatedAt) <= lastBackup) return false;
  const since = Math.max(timeOf(record.firstEditAt), lastBackup, timeOf(record.snoozedAt));
  const days = isProtected ? PROTECTED_INTERVAL_DAYS : UNPROTECTED_INTERVAL_DAYS;
  return now - since >= days * DAY_MS;
}

export type KeepAdvice = 'home-screen' | 'dock' | 'ask-browser';

/** How to make this browser keep the board: only Safari needs the site added as an app. */
export function keepAdvice(
  userAgent: string,
  maxTouchPoints: number,
  isInstalled: boolean,
): KeepAdvice {
  if (isInstalled) return 'ask-browser';
  const isMac = /Macintosh/.test(userAgent);
  // An iPad says it is a Mac, but no Mac has a touch screen.
  if (/iPhone|iPad|iPod/.test(userAgent) || (isMac && maxTouchPoints > 1)) return 'home-screen';
  if (isMac && /Safari\//.test(userAgent) && !/Chrome|Chromium|Edg|OPR/.test(userAgent)) return 'dock';
  return 'ask-browser';
}
