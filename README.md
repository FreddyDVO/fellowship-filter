# Fellowship Finder

Tell it who you are. It removes the fellowships you can't get, names the reason, and ranks the rest by what they pay for.

Live at [research.frederickcoleman.com/fellowships](https://research.frederickcoleman.com/fellowships).

## Who it's for

- Diaspora and Global South researchers, who lose hours reading eligibility pages only to hit a citizenship rule in the last paragraph.
- Working professionals in part-time, applied or professional doctorates (DEng, DBA, EdD, DrPH), who are quietly excluded from many "doctoral" awards.

## How it works

You answer up to ten questions: age, citizenship (all of them), where you live now, where you can already work, degree type, stage, how you study, where your university is, financial need, and your topics. Every question is optional.

Each opportunity lands in one of three lists:

| List | Meaning |
| --- | --- |
| **You can apply** | You pass every rule the source publishes. |
| **Check first** | You skipped a question this award depends on, or the source publishes no rules. |
| **Ruled out** | At least one rule excludes you. Every disqualifier is listed in plain words. |

A skipped question never rules you out. Ruled-out awards stay visible, so you can see exactly why.

Within each list, awards rank by what they pay for:

1. Stipend or tuition
2. Research travel and fieldwork
3. Conference and publication support
4. Recognition only

## What's in it

30 opportunities, chosen for people the big lists tend to miss:

- **Africa-based and African researchers**: SSRC APDD dissertation fellowships, Commonwealth PhD Scholarships, Ibrahim Leadership Fellowships, Mandela Washington Fellowship, ASA Presidential Fellows.
- **International students in the US, UK, Germany and Canada**: AAUW International, P.E.O. International Peace Scholarship, Fulbright Foreign Student, Gates Cambridge, Knight-Hennessy, DAAD.
- **AI governance and tech policy**: GovAI, Institute for Law & AI, Horizon, TechCongress, Pivotal, Cooperative AI, FAccT scholarships, RAND CAST.
- **Dissertation and fieldwork funding**: Newcombe, Harry Frank Guggenheim, Wenner-Gren, WARA, Fulbright U.S. Student, Boren.
- **Conference support and recognition**: SFS Cavalcade travel grants, ASA Graduate Student Paper Prize.

Several big names are missing on purpose. Programs that are paused or suspended (for example the Global Rhodes Scholarship and the FLI PhD fellowship as of December 2026) stay out until they reopen.

## Honesty rules

- Name disqualifiers plainly. "Not open to professional doctorates" beats "eligibility varies".
- An entry is **Unverified** until a person checks it against the source for the current cycle and records a `last_verified` date.
- Amounts and deadlines are stored but **not shown** until an entry is verified.
- Every entry links its source and the date its rules were read.

## Stack

- React + TypeScript + Vite, static. Screening runs in the browser; nothing you enter is sent anywhere.
- Page visits are counted with Vercel Web Analytics: no cookies, and only the page path is sent, never your answers. The numbers are in the **Praxium** Vercel project (Analytics tab, page `/fellowships`), because that project serves the domain. See `src/analytics.ts`.
- Supabase Postgres holds the list. Visitors read through the anon key; row level security allows `SELECT` on published rows and nothing else. Signed-in admins can insert, update, remove and restore on the admin page; nobody can delete through the API.
- If Supabase is unreachable, the page uses the copy in `data/opportunities.json` bundled at build time.
- Hosted on Vercel and served under Praxium's domain through a rewrite.

## Updating the list

Sign in at [/fellowships/#admin](https://research.frederickcoleman.com/fellowships/#admin) and upload a CSV. The page validates every row, shows what will be added and changed, and saves only when you confirm. Column names and allowed values are in [docs/CSV.md](docs/CSV.md). The same page has Edit and Remove buttons for each entry; removed entries are hidden from visitors and can be restored. Only accounts in `fellowship_admins` can write (see [docs/SETUP.md](docs/SETUP.md) step 4).

## Data

`data/opportunities.json` is the source of truth for the repo. `npm run seed-sql` regenerates `supabase/seed.sql` from it. Each entry:

| Field | Notes |
| --- | --- |
| `tier` | 1 to 4 as above, or `null` if the source doesn't say |
| `rules` | `minAge`, `maxAge`, `citizenshipOnly`, `citizenshipExcluded`, `workAuth`, `degreeTypes`, `stages`, `studyModes`, `institutionCountries`, `needBased`, `topics`, `rulesUnknown`, plus `reasons` (plain-language overrides) and `notes` (rules the filter can't screen) |
| `verified`, `lastVerified` | Set only after a person checks the source for this cycle |
| `checkedOn` | When the rules were last read from the source |

Country values are ISO 3166-1 alpha-2 codes.

## Develop

```sh
npm install
npm run dev      # http://localhost:5173/fellowships/
npm test
npm run build    # outputs dist/fellowships
```

Copy `.env.example` to `.env.local` to read from Supabase. Without it, the bundled data is used.

Setup for Supabase, Vercel and the Praxium rewrite is in [docs/SETUP.md](docs/SETUP.md).

## Corrections

Found a wrong rule or a dead link? Open an issue with the source link.

Built by [Frederick R. Coleman](https://research.frederickcoleman.com/).
