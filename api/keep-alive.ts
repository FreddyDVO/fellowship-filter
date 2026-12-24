// GET or HEAD /api/keep-alive
//
// Keeps the shared Supabase project "fellowship-filter" from being paused.
// Supabase pauses free projects that get too little database activity over a
// week. Vercel Cron calls this four times a day (see "crons" in vercel.json)
// and each call reads one row from each app's table.
//
// Answers 200 {"status":"ok"} when both reads return a row, 503 otherwise, so
// a paused or broken database shows up in the Vercel cron logs and in any
// uptime checker pointed here.
//
// Public on purpose: it only does what every visitor's browser already does,
// with the same read-only key, and returns pass/fail per table. No keys, URLs
// or error text in the response.
//
// Environment: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, already set for
// the site. Vercel exposes them to functions too.

const TABLES = {
  fellowships: 'fellowship_opportunities',
  // Owned by the African AI Governance Tracker, which shares this project.
  governance: 'governance_entries',
};
const TIMEOUT_MS = 8000;

async function canRead(table: string): Promise<boolean> {
  // Accept the project URL with or without a trailing /rest/v1/.
  const url = process.env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  const key = process.env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) {
    console.error('keep-alive: VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is not set');
    return false;
  }
  try {
    const res = await fetch(`${url}/rest/v1/${table}?select=id&limit=1`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error(`keep-alive: reading ${table} returned HTTP ${res.status}`);
      return false;
    }
    const rows: unknown = await res.json();
    if (Array.isArray(rows) && rows.length > 0) return true;
    console.error(`keep-alive: ${table} returned no rows`);
  } catch (e) {
    console.error(`keep-alive: reading ${table} failed (${e instanceof Error ? e.name : 'unknown error'})`);
  }
  return false;
}

async function check(withBody: boolean): Promise<Response> {
  const [fellowships, governance] = await Promise.all([canRead(TABLES.fellowships), canRead(TABLES.governance)]);
  const ok = fellowships && governance;
  const body = JSON.stringify({ status: ok ? 'ok' : 'down', checks: { fellowships, governance } });
  return new Response(withBody ? body : null, {
    status: ok ? 200 : 503,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  });
}

export function GET(): Promise<Response> {
  return check(true);
}

// Uptime checkers often send HEAD.
export function HEAD(): Promise<Response> {
  return check(false);
}
