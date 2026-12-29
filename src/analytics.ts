// Visit stats, through Vercel Web Analytics (no cookies, no third-party host).
//
// This page is served on research.frederickcoleman.com through a rewrite in the
// Praxium Vercel project, so /_vercel/insights/* there belongs to Praxium and
// visits show up in that project's Analytics tab under this page's path. The
// script does not exist on this project's own vercel.app domain or in
// development, so nothing loads there.

const HOST = 'research.frederickcoleman.com';
// Shared with Praxium, which sets it in any browser that has signed in, so
// Frederick's own visits do not inflate the numbers.
const OPT_OUT_KEY = 'stats-optout';

interface StatsEvent {
  type: 'pageview' | 'event';
  url: string;
}
type StatsWindow = Window & { va?: (...args: unknown[]) => void; vaq?: unknown[][] };

export function markStatsOptOut(): void {
  try {
    localStorage.setItem(OPT_OUT_KEY, '1');
  } catch {
    /* storage blocked */
  }
}

function isOptedOut(): boolean {
  try {
    return localStorage.getItem(OPT_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

/** Sends the page path only: query strings and hashes can hold what a visitor typed or picked. */
export function beforeSend(event: StatsEvent): StatsEvent | null {
  if (isOptedOut()) return null;
  const url = new URL(event.url);
  url.search = '';
  url.hash = '';
  return { ...event, url: url.toString() };
}

export function startStats(): void {
  if (location.hostname !== HOST || location.hash === '#admin' || isOptedOut()) return;
  const w = window as StatsWindow;
  // Calls queue here until the script loads and replays them, before it counts the page.
  w.va = (...args) => {
    (w.vaq ??= []).push(args);
  };
  w.va('beforeSend', beforeSend);
  const script = document.createElement('script');
  script.src = '/_vercel/insights/script.js';
  script.defer = true;
  document.head.append(script);
}
