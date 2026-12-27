// CSV import and export for the admin page.
//
// One row per opportunity. Lists go in one cell, separated by "|".
// The column list below is the contract: docs/CSV.md documents it, and the
// admin page offers a template built from it.

import type { DegreeType, Opportunity, RuleKey, Rules, Stage, StudyMode } from './types';
import { COUNTRIES } from './countries';
import { TOPICS } from './labels';

export const LIST_SEP = '|';

export const REQUIRED = ['id', 'name', 'sponsor', 'summary', 'url', 'source_url', 'benefit'] as const;

export const OPTIONAL = [
  'tier',
  'cycle',
  'deadline',
  'amount',
  'verified',
  'last_verified',
  'checked_on',
  'published',
] as const;

/** CSV column to Rules key, for the simple (non-reason) rule fields. */
const RULE_COLUMNS = {
  min_age: 'minAge',
  max_age: 'maxAge',
  citizenship_only: 'citizenshipOnly',
  citizenship_label: 'citizenshipLabel',
  citizenship_excluded: 'citizenshipExcluded',
  residence_countries: 'residenceCountries',
  residence_label: 'residenceLabel',
  residence_excluded: 'residenceExcluded',
  work_auth: 'workAuth',
  degree_types: 'degreeTypes',
  stages: 'stages',
  study_modes: 'studyModes',
  institution_countries: 'institutionCountries',
  institution_label: 'institutionLabel',
  need_based: 'needBased',
  topics: 'topics',
  rules_unknown: 'rulesUnknown',
  notes: 'notes',
} as const satisfies Record<string, Exclude<keyof Rules, 'reasons'>>;

/** CSV column to the rule whose disqualifier text it overrides. */
const REASON_COLUMNS = {
  reason_age: 'age',
  reason_citizenship: 'citizenship',
  reason_residence: 'residence',
  reason_work_auth: 'workAuth',
  reason_degree_type: 'degreeType',
  reason_stage: 'stage',
  reason_study_mode: 'studyMode',
  reason_institution_country: 'institutionCountry',
  reason_need: 'need',
  reason_topic: 'topic',
  reason_unpublished: 'unpublished',
} as const satisfies Record<string, RuleKey>;

type RuleCol = keyof typeof RULE_COLUMNS;
type ReasonCol = keyof typeof REASON_COLUMNS;

export const COLUMNS: string[] = [
  ...REQUIRED,
  ...OPTIONAL,
  ...Object.keys(RULE_COLUMNS),
  ...Object.keys(REASON_COLUMNS),
];

const COUNTRY_CODES = new Set(COUNTRIES.map((c) => c.code));
const DEGREES: DegreeType[] = ['phd', 'professional', 'masters', 'none'];
const STAGES: Stage[] = ['coursework', 'candidate', 'not_enrolled'];
const MODES: StudyMode[] = ['full_time', 'part_time', 'online'];
const TOPIC_IDS = TOPICS.map((t) => t.id);

const COUNTRY_LIST_COLS = new Set<RuleCol>([
  'citizenship_only',
  'citizenship_excluded',
  'residence_countries',
  'residence_excluded',
  'work_auth',
  'institution_countries',
]);
const ENUM_LIST_COLS: Partial<Record<RuleCol, readonly string[]>> = {
  degree_types: DEGREES,
  stages: STAGES,
  study_modes: MODES,
  topics: TOPIC_IDS,
};
const NUMBER_COLS = new Set<RuleCol>(['min_age', 'max_age']);
const BOOL_RULE_COLS = new Set<RuleCol>(['need_based', 'rules_unknown']);

/** An opportunity as the database stores it, including the published flag. */
export interface AdminRow extends Opportunity {
  published: boolean;
}

// ---------- Parsing raw CSV text ----------

/** RFC 4180 parser: quoted fields, doubled quotes, newlines inside quotes, CRLF, BOM. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  // Drop fully blank lines (Excel often leaves some at the end).
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const cell = (v: string) => (/[",\r\n]/.test(v) || /^\s|\s$/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function toCsv(rows: string[][]): string {
  return rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

const normHeader = (h: string) =>
  h
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');

// ---------- Export ----------

const fmtList = (v: unknown) => (Array.isArray(v) ? v.join(` ${LIST_SEP} `) : '');
const fmtBool = (v: unknown) => (v === true ? 'true' : v === false ? 'false' : '');

/** One opportunity as column name to cell text. */
export function toCells(o: AdminRow): Record<string, string> {
  const r = o.rules ?? {};
  const rec: Record<string, string> = {
    id: o.id,
    name: o.name,
    sponsor: o.sponsor,
    summary: o.summary,
    url: o.url,
    source_url: o.sourceUrl,
    benefit: o.benefit,
    tier: o.tier == null ? '' : String(o.tier),
    cycle: o.cycle ?? '',
    deadline: o.deadline ?? '',
    amount: o.amount ?? '',
    verified: fmtBool(o.verified),
    last_verified: o.lastVerified ?? '',
    checked_on: o.checkedOn ?? '',
    published: fmtBool(o.published),
  };
  for (const [col, key] of Object.entries(RULE_COLUMNS) as [RuleCol, keyof Rules][]) {
    const v = r[key];
    rec[col] = Array.isArray(v) ? fmtList(v) : typeof v === 'boolean' ? fmtBool(v) : v == null ? '' : String(v);
  }
  for (const [col, key] of Object.entries(REASON_COLUMNS) as [ReasonCol, RuleKey][]) {
    rec[col] = r.reasons?.[key] ?? '';
  }
  return rec;
}

export function rowsToCsv(list: AdminRow[]): string {
  return toCsv([
    COLUMNS,
    ...list.map((o) => {
      const cells = toCells(o);
      return COLUMNS.map((c) => cells[c]);
    }),
  ]);
}

export const templateCsv = () => toCsv([COLUMNS]);

// ---------- Import ----------

export interface RowError {
  /** Line number in the spreadsheet, counting the header as row 1. */
  line: number;
  id: string;
  messages: string[];
}

export interface ImportPlan {
  /** File-level problems (missing or unknown headers, duplicate ids). Nothing can be saved while any exist. */
  fileErrors: string[];
  rowErrors: RowError[];
  added: AdminRow[];
  changed: { before: AdminRow; after: AdminRow; fields: string[] }[];
  unchanged: number;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
function isDate(s: string): boolean {
  if (!DATE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function parseBool(s: string): boolean | null | 'bad' {
  const v = s.trim().toLowerCase();
  if (v === '') return null;
  if (['true', 'yes', 'y', '1'].includes(v)) return true;
  if (['false', 'no', 'n', '0'].includes(v)) return false;
  return 'bad';
}

const splitList = (s: string) =>
  s
    .split(LIST_SEP)
    .map((x) => x.trim())
    .filter(Boolean);

const EMPTY_ROW: Omit<AdminRow, 'id' | 'name' | 'sponsor' | 'summary' | 'url' | 'sourceUrl' | 'benefit'> = {
  tier: null,
  rules: {},
  cycle: null,
  deadline: null,
  amount: null,
  verified: false,
  lastVerified: null,
  checkedOn: null,
  published: true,
};

/**
 * Turns CSV text into a plan against the rows already in the database.
 *
 * - Rows match on id. A new id adds an opportunity; an existing id updates it.
 * - A column left out of the file keeps the stored value. A blank cell in a
 *   column that is present clears that value (required columns can't be blank).
 * - Rows in the database but not in the file are left alone. To hide one,
 *   include it with published = false.
 */
export function planImport(text: string, existing: AdminRow[]): ImportPlan {
  const plan: ImportPlan = { fileErrors: [], rowErrors: [], added: [], changed: [], unchanged: 0 };
  const table = parseCsv(text);
  if (!table.length) {
    plan.fileErrors.push('The file is empty.');
    return plan;
  }
  const headers = table[0].map(normHeader);
  const known = new Set(COLUMNS);
  const unknown = headers.filter((h) => h && !known.has(h));
  if (unknown.length) plan.fileErrors.push(`Unknown column${unknown.length > 1 ? 's' : ''}: ${unknown.join(', ')}.`);
  const blankHeaders = headers.filter((h) => !h).length;
  if (blankHeaders) plan.fileErrors.push(`${blankHeaders} column${blankHeaders > 1 ? 's have' : ' has'} no header.`);
  const dupHeaders = headers.filter((h, i) => h && headers.indexOf(h) !== i);
  if (dupHeaders.length) plan.fileErrors.push(`Column listed twice: ${[...new Set(dupHeaders)].join(', ')}.`);
  if (!headers.includes('id')) plan.fileErrors.push('Missing the id column.');
  if (table.length < 2) plan.fileErrors.push('The file has a header row but no data rows.');
  if (plan.fileErrors.length) return plan;

  const present = new Set(headers);
  const byId = new Map(existing.map((o) => [o.id, o]));
  const seen = new Map<string, number>();
  const missingRequiredForNew = REQUIRED.filter((c) => !present.has(c));

  table.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const get = (col: string) => {
      const idx = headers.indexOf(col);
      return idx === -1 ? undefined : (cells[idx] ?? '').trim();
    };
    const errs: string[] = [];
    const id = get('id') ?? '';
    if (cells.length > headers.length && cells.slice(headers.length).some((c) => c.trim()))
      errs.push(`Has ${cells.length} cells but the header has ${headers.length} columns. Check for an unquoted comma.`);

    if (!id) errs.push('id is blank.');
    else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))
      errs.push(`id "${id}" must be lowercase letters, numbers and single hyphens, like "gates-cambridge".`);
    if (id && seen.has(id)) errs.push(`id "${id}" is also on row ${seen.get(id)}.`);
    if (id) seen.set(id, line);

    const before = id ? byId.get(id) : undefined;
    if (!before && missingRequiredForNew.length)
      errs.push(`New id, so it needs these columns too: ${missingRequiredForNew.join(', ')}.`);

    const base: AdminRow = before
      ? structuredClone(before)
      : { id, name: '', sponsor: '', summary: '', url: '', sourceUrl: '', benefit: '', ...structuredClone(EMPTY_ROW) };
    const o = base;

    // Required text fields.
    const reqMap: Record<(typeof REQUIRED)[number], keyof AdminRow> = {
      id: 'id',
      name: 'name',
      sponsor: 'sponsor',
      summary: 'summary',
      url: 'url',
      source_url: 'sourceUrl',
      benefit: 'benefit',
    };
    for (const col of REQUIRED) {
      if (col === 'id') continue;
      const v = get(col);
      if (v === undefined) continue;
      if (!v) errs.push(`${col} is blank.`);
      else if ((col === 'url' || col === 'source_url') && !/^https:\/\/\S+$/.test(v))
        errs.push(`${col} must start with https:// and have no spaces.`);
      (o as unknown as Record<string, unknown>)[reqMap[col]] = v;
    }

    // Optional fields.
    const tier = get('tier');
    if (tier !== undefined) {
      if (tier === '') o.tier = null;
      else if (/^[1-4]$/.test(tier)) o.tier = Number(tier) as 1 | 2 | 3 | 4;
      else errs.push(`tier must be 1, 2, 3, 4 or blank (got "${tier}").`);
    }
    const text = (col: string, key: 'cycle' | 'amount') => {
      const v = get(col);
      if (v !== undefined) o[key] = v || null;
    };
    text('cycle', 'cycle');
    text('amount', 'amount');
    for (const [col, key] of [
      ['deadline', 'deadline'],
      ['last_verified', 'lastVerified'],
      ['checked_on', 'checkedOn'],
    ] as const) {
      const v = get(col);
      if (v === undefined) continue;
      if (v === '') o[key] = null;
      else if (isDate(v)) o[key] = v;
      else errs.push(`${col} must be a date written YYYY-MM-DD (got "${v}").`);
    }
    for (const [col, key, dflt] of [
      ['verified', 'verified', false],
      ['published', 'published', true],
    ] as const) {
      const v = get(col);
      if (v === undefined) continue;
      const b = parseBool(v);
      if (b === 'bad') errs.push(`${col} must be true or false (got "${v}").`);
      else o[key] = b ?? dflt;
    }
    if (o.verified && !o.lastVerified) errs.push('verified is true, so last_verified needs a date.');

    // Rules. Only the rule columns in the file change; the rest keep their stored value.
    const rules: Rules = { ...o.rules, reasons: o.rules.reasons ? { ...o.rules.reasons } : undefined };
    for (const [col, key] of Object.entries(RULE_COLUMNS) as [RuleCol, Exclude<keyof Rules, 'reasons'>][]) {
      const v = get(col);
      if (v === undefined) continue;
      const set = (val: unknown) => {
        if (val === undefined) delete rules[key];
        else (rules as Record<string, unknown>)[key] = val;
      };
      if (v === '') {
        set(undefined);
        continue;
      }
      if (NUMBER_COLS.has(col)) {
        if (/^\d{1,3}$/.test(v)) set(Number(v));
        else errs.push(`${col} must be a whole number (got "${v}").`);
      } else if (BOOL_RULE_COLS.has(col)) {
        const b = parseBool(v);
        if (b === 'bad') errs.push(`${col} must be true or false (got "${v}").`);
        else set(b ? true : undefined);
      } else if (COUNTRY_LIST_COLS.has(col)) {
        const codes = splitList(v).map((c) => c.toUpperCase());
        const bad = codes.filter((c) => !COUNTRY_CODES.has(c));
        if (bad.length) errs.push(`${col} has codes that aren't two-letter ISO country codes: ${bad.join(', ')}.`);
        set(codes.length ? codes : undefined);
      } else if (ENUM_LIST_COLS[col]) {
        const allowed = ENUM_LIST_COLS[col]!;
        const vals = splitList(v).map((x) => x.toLowerCase());
        const bad = vals.filter((x) => !allowed.includes(x));
        if (bad.length) errs.push(`${col} has values it doesn't know: ${bad.join(', ')}. Allowed: ${allowed.join(', ')}.`);
        set(vals.length ? vals : undefined);
      } else if (col === 'notes') {
        const notes = splitList(v);
        set(notes.length ? notes : undefined);
      } else set(v);
    }
    if (rules.minAge != null && rules.maxAge != null && rules.minAge > rules.maxAge)
      errs.push('min_age is greater than max_age.');
    for (const [col, key] of Object.entries(REASON_COLUMNS) as [ReasonCol, RuleKey][]) {
      const v = get(col);
      if (v === undefined) continue;
      const reasons = { ...(rules.reasons ?? {}) };
      if (v) reasons[key] = v;
      else delete reasons[key];
      rules.reasons = reasons;
    }
    if (rules.reasons && !Object.keys(rules.reasons).length) delete rules.reasons;
    if (!rules.reasons) delete rules.reasons;
    o.rules = rules;

    if (errs.length) {
      plan.rowErrors.push({ line, id, messages: errs });
      return;
    }
    if (!before) {
      plan.added.push(o);
      return;
    }
    const fields = diffFields(before, o);
    if (fields.length) plan.changed.push({ before, after: o, fields });
    else plan.unchanged++;
  });
  return plan;
}

/**
 * Applies edited cells to one stored row, with the same checks as an import.
 * `after` is null when nothing changed.
 */
export function planEdit(cells: Record<string, string>, before: AdminRow): { errors: string[]; after: AdminRow | null } {
  const cols = ['id', ...Object.keys(cells).filter((c) => c !== 'id')];
  const plan = planImport(toCsv([cols, cols.map((c) => (c === 'id' ? before.id : cells[c]))]), [before]);
  return {
    errors: [...plan.fileErrors, ...plan.rowErrors.flatMap((r) => r.messages)],
    after: plan.changed[0]?.after ?? null,
  };
}

/** Stable JSON so key order never counts as a change. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object')
    return `{${Object.keys(v as object)
      .sort()
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  return JSON.stringify(v ?? null);
}

const FIELD_LABELS: Record<string, string> = {
  sourceUrl: 'source_url',
  lastVerified: 'last_verified',
  checkedOn: 'checked_on',
};

function diffFields(a: AdminRow, b: AdminRow): string[] {
  const out: string[] = [];
  for (const k of Object.keys(b) as (keyof AdminRow)[]) {
    if (k === 'rules') {
      const ra = a.rules ?? {};
      const rb = b.rules ?? {};
      for (const [col, key] of Object.entries(RULE_COLUMNS)) if (stable(ra[key]) !== stable(rb[key])) out.push(col);
      for (const [col, key] of Object.entries(REASON_COLUMNS))
        if (stable(ra.reasons?.[key as RuleKey]) !== stable(rb.reasons?.[key as RuleKey])) out.push(col);
    } else if (stable(a[k]) !== stable(b[k])) out.push(FIELD_LABELS[k] ?? k);
  }
  return out;
}
