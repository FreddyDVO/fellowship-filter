// Lives in src/ because Vercel turns every file in api/ into a function.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, HEAD } from '../api/keep-alive';
import vercel from '../vercel.json';

const rows = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe('keep-alive', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co/rest/v1/');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'public-key');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('reads a row from both tables and answers 200', async () => {
    const fetchMock = vi.fn(async (_url: string) => rows([{ id: 'x' }]));
    vi.stubGlobal('fetch', fetchMock);
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok', checks: { fellowships: true, governance: true } });
    expect(fetchMock.mock.calls.map(c => c[0]).sort()).toEqual([
      'https://example.supabase.co/rest/v1/fellowship_opportunities?select=id&limit=1',
      'https://example.supabase.co/rest/v1/governance_entries?select=id&limit=1',
    ]);
  });

  it('answers 503 when one table errors', async () => {
    vi.stubGlobal('fetch', async (url: string) =>
      url.includes('governance') ? rows({ message: 'no' }, 404) : rows([{ id: 'x' }]));
    const res = await GET();
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ status: 'down', checks: { fellowships: true, governance: false } });
  });

  it('answers 503 when the database is empty, unreachable or not configured', async () => {
    vi.stubGlobal('fetch', async () => rows([]));
    expect((await GET()).status).toBe(503);
    vi.stubGlobal('fetch', async () => { throw new TypeError('fetch failed'); });
    expect((await HEAD()).status).toBe(503);
    vi.stubEnv('VITE_SUPABASE_URL', '');
    expect((await GET()).status).toBe(503);
  });

  it('is scheduled several times a day, each entry daily (the Hobby plan limit)', () => {
    expect(vercel.crons.length).toBeGreaterThanOrEqual(3);
    for (const c of vercel.crons) {
      expect(c.path).toBe('/api/keep-alive');
      expect(c.schedule).toMatch(/^\d+ \d+ \* \* \*$/);
    }
  });
});
