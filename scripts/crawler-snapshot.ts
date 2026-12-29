import type { Plugin } from 'vite';
import bundled from '../data/opportunities.json';

// Static copy of the page for search engines and AI crawlers that read the
// raw HTML: structured data plus a plain list of the fellowships. React
// replaces it on load. The list comes from the live table at build time, so
// a fellowship removed on the admin page drops out on the next deploy. It
// falls back to data/opportunities.json and never fails the build.
//
// No amounts or deadlines here: the app shows those only on verified entries.

interface Item {
  name: string;
  sponsor: string;
  summary: string;
  url: string;
}

const SITE = 'https://research.frederickcoleman.com/fellowships/';
const HOME = 'https://research.frederickcoleman.com/';
const INTRO =
  "A free screening tool for doctoral and early-career researchers looking for funding. Enter your age, citizenship, degree and stage, and it sorts fellowships into ones you can apply for, ones to check first, and ones you're ruled out of, with the reason for each.";

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function loadItems(env: Record<string, string>): Promise<Item[]> {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = env;
  if (url && key) {
    try {
      const res = await fetch(
        `${url}/rest/v1/fellowship_opportunities?select=name,sponsor,summary,url&published=eq.true&order=name`,
        { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10_000) },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rows = (await res.json()) as Item[];
      if (rows.length) return rows;
    } catch (e) {
      console.warn(`[crawler-snapshot] live list failed, using the bundled copy: ${(e as Error).message}`);
    }
  }
  return bundled;
}

export function renderSnapshot(items: Item[]): { jsonLd: string; body: string } {
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Fellowship Finder',
    url: SITE,
    description: INTRO,
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Any (web browser)',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    image: `${SITE}og-image.png`,
    keywords: ['PhD fellowships', 'doctoral fellowships', 'dissertation funding', 'fellowship eligibility', 'research funding for African scholars'],
    creator: { '@type': 'Person', name: 'Frederick R. Coleman', url: HOME },
  };
  const list = items
    .map((o) => {
      const name = /^https?:\/\//.test(o.url) ? `<a href="${esc(o.url)}">${esc(o.name)}</a>` : esc(o.name);
      return `<li>${name} (${esc(o.sponsor)}). ${esc(o.summary)}</li>`;
    })
    .join('');
  return {
    // Escape "<" so stored text can never close the script tag.
    jsonLd: JSON.stringify(ld).replace(/</g, '\\u003c'),
    body: `<main class="page"><h1>Fellowship Finder</h1><p>${esc(INTRO)} Nothing you enter leaves your browser.</p><h2>Fellowships it screens</h2><p>Confirm rules and dates on each source page before you apply.</p><ul>${list}</ul><p>By <a href="${HOME}">Frederick R. Coleman</a>.</p></main>`,
  };
}

export function crawlerSnapshot(env: Record<string, string>): Plugin {
  return {
    name: 'crawler-snapshot',
    apply: 'build',
    async transformIndexHtml(html) {
      const { jsonLd, body } = renderSnapshot(await loadItems(env));
      // Function replacers: "$" in stored text must stay literal.
      return html
        .replace('</head>', () => `  <script type="application/ld+json">${jsonLd}</script>\n  </head>`)
        .replace('<div id="root"></div>', () => `<div id="root">${body}</div>`);
    },
  };
}
