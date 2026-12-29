// Admin-only calls: sign in with Supabase Auth, read every row (published or
// not), and save CSV imports. The database decides who is an admin
// (public.fellowship_admins); this file only carries the signed-in token.

import { markStatsOptOut } from './analytics';
import { fromRow, type Row } from './data';
import type { AdminRow } from './csv';

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const adminConfigured = Boolean(URL_ && KEY);

export interface Session {
  token: string;
  email: string;
  expiresAt: number;
}

async function errorText(res: Response): Promise<string> {
  try {
    const j = await res.json();
    return j.msg || j.message || j.error_description || j.error || `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

const headers = (s: Session, extra: Record<string, string> = {}) => ({
  apikey: KEY!,
  Authorization: `Bearer ${s.token}`,
  ...extra,
});

export async function signIn(email: string, password: string): Promise<Session> {
  const res = await fetch(`${URL_}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: KEY!, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(res.status === 400 ? 'Wrong email or password.' : await errorText(res));
  const j = await res.json();
  const session = { token: j.access_token as string, email, expiresAt: Date.now() + (j.expires_in ?? 3600) * 1000 };
  const ok = await fetch(`${URL_}/rest/v1/rpc/fellowship_is_admin`, {
    method: 'POST',
    headers: headers(session, { 'Content-Type': 'application/json' }),
    body: '{}',
  });
  if (!ok.ok) throw new Error(`Couldn't check admin access: ${await errorText(ok)}. Did you run supabase/admin.sql?`);
  if ((await ok.json()) !== true) {
    await signOut(session);
    throw new Error('This account is signed in but is not an admin of Fellowship Finder.');
  }
  markStatsOptOut();
  return session;
}

export async function signOut(s: Session): Promise<void> {
  await fetch(`${URL_}/auth/v1/logout`, { method: 'POST', headers: headers(s) }).catch(() => undefined);
}

export async function loadAllRows(s: Session): Promise<AdminRow[]> {
  const res = await fetch(`${URL_}/rest/v1/fellowship_opportunities?select=*&order=id`, { headers: headers(s) });
  if (!res.ok) throw new Error(await errorText(res));
  const rows = (await res.json()) as (Row & { published: boolean })[];
  return rows.map((r) => ({ ...fromRow(r), published: r.published }));
}

const toRow = (o: AdminRow) => ({
  id: o.id,
  name: o.name,
  sponsor: o.sponsor,
  summary: o.summary,
  url: o.url,
  tier: o.tier,
  benefit: o.benefit,
  rules: o.rules,
  cycle: o.cycle,
  deadline: o.deadline,
  amount: o.amount,
  verified: o.verified,
  last_verified: o.lastVerified,
  checked_on: o.checkedOn,
  source_url: o.sourceUrl,
  published: o.published,
});

/**
 * Take an entry off the public site, or put it back. The row stays in the
 * table with published = false, so it can be restored and a re-run of
 * seed.sql doesn't bring it back.
 */
export async function setPublished(s: Session, id: string, published: boolean): Promise<void> {
  const res = await fetch(`${URL_}/rest/v1/fellowship_opportunities?id=eq.${encodeURIComponent(id)}&select=id`, {
    method: 'PATCH',
    headers: headers(s, { 'Content-Type': 'application/json', Prefer: 'return=representation' }),
    body: JSON.stringify({ published }),
  });
  if (!res.ok) throw new Error(await errorText(res));
  // Row level security skips rows without an error, so check one came back.
  if (((await res.json()) as unknown[]).length !== 1) throw new Error('No entry was changed. Reload the page and try again.');
}

/** One request, one statement: either every row saves or none do. */
export async function saveRows(s: Session, rows: AdminRow[]): Promise<void> {
  if (!rows.length) return;
  const res = await fetch(`${URL_}/rest/v1/fellowship_opportunities?on_conflict=id`, {
    method: 'POST',
    headers: headers(s, {
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    }),
    body: JSON.stringify(rows.map(toRow)),
  });
  if (!res.ok) throw new Error(await errorText(res));
}
