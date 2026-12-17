import bundled from '../data/opportunities.json';
import type { Opportunity } from './types';

export type Source = 'live' | 'bundled';

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export interface Row {
  id: string;
  name: string;
  sponsor: string;
  summary: string;
  url: string;
  tier: number | null;
  benefit: string;
  rules: Opportunity['rules'] | null;
  cycle: string | null;
  deadline: string | null;
  amount: string | null;
  verified: boolean;
  last_verified: string | null;
  checked_on: string | null;
  source_url: string;
}

export const fromRow = (r: Row): Opportunity => ({
  id: r.id,
  name: r.name,
  sponsor: r.sponsor,
  summary: r.summary,
  url: r.url,
  tier: (r.tier as Opportunity['tier']) ?? null,
  benefit: r.benefit,
  rules: r.rules ?? {},
  cycle: r.cycle,
  deadline: r.deadline,
  amount: r.amount,
  verified: r.verified,
  lastVerified: r.last_verified,
  checkedOn: r.checked_on,
  sourceUrl: r.source_url,
});

/**
 * Reads published rows from Supabase's REST API with the read-only anon key.
 * Falls back to the copy bundled at build time when Supabase is not set up
 * or can't be reached, so the page always works.
 */
export async function loadOpportunities(): Promise<{ list: Opportunity[]; source: Source }> {
  if (URL_ && KEY) {
    try {
      const res = await fetch(`${URL_}/rest/v1/fellowship_opportunities?select=*&published=eq.true`, {
        headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
      });
      if (res.ok) {
        const rows = (await res.json()) as Row[];
        if (rows.length) return { list: rows.map(fromRow), source: 'live' };
      }
    } catch {
      /* fall through to the bundled copy */
    }
  }
  return { list: bundled as Opportunity[], source: 'bundled' };
}
