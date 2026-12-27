# Updating Fellowship Finder from a CSV

Go to **research.frederickcoleman.com/fellowships/#admin**, sign in, and upload a CSV. The page shows what will be added and changed, and saves nothing until you press **Save**. If any row has an error, nothing is saved.

The easiest start is **Download the current list** on that page: it gives you every opportunity with every column filled in. Edit it, save as CSV (UTF-8), upload.

## How rows are matched

- Each row is one opportunity, matched by `id`.
- A new `id` adds an opportunity. An existing `id` updates it.
- Opportunities not in your file are left alone. To take one off the site, press **Remove** next to it on the admin page (same as setting `published` to `false`). Removed entries stay in the database and can be restored.
- Uploading an old file with `published` set to `true` puts a removed entry back. The preview lists it as a change to `published` first.
- A column you leave out of the file keeps the stored value. A **blank cell** in a column you include **clears** that value.
- Column names are not case sensitive, and spaces count as underscores (`Source URL` = `source_url`). Columns can be in any order. An unknown column name stops the upload, so typos can't slip through.

## Formats

- **Lists**: separate items with a vertical bar `|`, for example `GH | KE | NG`.
- **Dates**: `YYYY-MM-DD`, for example `2027-01-15`. In Excel, format the column as Text first so it doesn't rewrite dates.
- **True/false**: `true`/`false` (also accepts `yes`/`no`, `1`/`0`). Blank means false, except `published`, where blank means true.
- **Countries**: two-letter ISO 3166-1 codes (`US`, `GB`, `GH`, `KE`, `NG`, `ZA`, `DE`, `CA`...). Lower case is fine.
- **Links**: must start with `https://`.

## Required columns

Every new opportunity needs all seven. For updates to existing rows, you only need `id`.

| Column | What goes in it |
| --- | --- |
| `id` | Short permanent key: lowercase letters, numbers and hyphens, like `gates-cambridge`. Never change it once used. |
| `name` | Name of the award. |
| `sponsor` | Who runs it. |
| `summary` | One or two sentences on what it is. |
| `url` | Link to the program page (https). |
| `source_url` | Link to the page you read the eligibility rules from (https). |
| `benefit` | What it pays for, in words. No figures unless verified. |

## Optional columns

| Column | What goes in it |
| --- | --- |
| `tier` | `1` stipend or tuition, `2` research travel or fieldwork, `3` conference or publication support, `4` recognition only. Blank if the source doesn't say. |
| `cycle` | Award cycle, like `2027-28`. |
| `deadline` | Date. Shown only when `verified` is true. |
| `amount` | Free text, like `$30,000 stipend`. Shown only when `verified` is true. |
| `verified` | `true` only after you've checked the entry against the source for this cycle. Needs `last_verified`. |
| `last_verified` | Date you verified it. |
| `checked_on` | Date the rules were last read from the source. |
| `published` | `false` hides it from visitors. Blank or `true` shows it. |

## Eligibility rule columns

Leave a cell blank when the award has no such rule.

| Column | What goes in it |
| --- | --- |
| `min_age` | Whole number. |
| `max_age` | Whole number. |
| `citizenship_only` | Country list. Holding any one is enough. |
| `citizenship_label` | Short name for a long list, like `Commonwealth countries`. |
| `citizenship_excluded` | Country list. Citizens of these are not eligible. |
| `residence_countries` | Country list. Must live in one of these now. |
| `residence_label` | Short name for that list. |
| `residence_excluded` | Country list. Must not live in any of these. |
| `work_auth` | Country list. Must already be allowed to work there (no visa sponsorship). |
| `degree_types` | List from: `phd`, `professional`, `masters`, `none`. |
| `stages` | List from: `coursework`, `candidate`, `not_enrolled`. |
| `study_modes` | List from: `full_time`, `part_time`, `online`. |
| `institution_countries` | Country list. University must be in one of these. |
| `institution_label` | Short name for that list. |
| `need_based` | `true` if only for people with financial need. |
| `topics` | List from: `ai_governance`, `computer_science`, `law`, `governance`, `conflict`, `finance`, `development`, `africa`, `religion_ethics_values`, `anthropology`, `stem`, `climate`, `education`, `engineering`, `health`. At least one must match. |
| `rules_unknown` | `true` when the source publishes no eligibility rules. The award then never lands in "You can apply". |
| `notes` | List of rules the tool can't screen, shown as "Also check". Example: `Must be your first doctorate. \| Must finish within the award year.` |

## Reason columns

Optional plain-language text that replaces the default "Why you're out" message for one rule. Example for `reason_degree_type`: `PhD or ThD only. Professional doctorates are not eligible.`

| Column | Replaces the message for |
| --- | --- |
| `reason_age` | Age |
| `reason_citizenship` | Citizenship |
| `reason_residence` | Where you live |
| `reason_work_auth` | Work authorization |
| `reason_degree_type` | Degree type |
| `reason_stage` | Stage |
| `reason_study_mode` | How you study |
| `reason_institution_country` | University country |
| `reason_need` | Financial need |
| `reason_topic` | Topic |
| `reason_unpublished` | No published rules |

## After an upload

Visitors see changes on their next page load. `data/opportunities.json` in this repo is the offline fallback and is not updated by uploads; refresh it from a download when you want the GitHub copy to match.
