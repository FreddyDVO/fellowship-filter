import { describe, expect, it } from 'vitest';
import bundled from '../data/opportunities.json';
import type { Opportunity } from './types';
import doc from '../docs/CSV.md?raw';
import { COLUMNS, parseCsv, planEdit, planImport, rowsToCsv, toCells, toCsv, type AdminRow } from './csv';

const existing: AdminRow[] = (bundled as Opportunity[]).map((o) => ({ ...o, published: true }));

describe('parseCsv', () => {
  it('handles quotes, commas, newlines, CRLF and a BOM', () => {
    const t = '\uFEFFa,b\r\n"x, y","say ""hi""\nthere"\r\n\r\n';
    expect(parseCsv(t)).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"\nthere'],
    ]);
  });
});

describe('planImport', () => {
  it('round-trips the bundled list with no changes', () => {
    const plan = planImport(rowsToCsv(existing), existing);
    expect(plan.fileErrors).toEqual([]);
    expect(plan.rowErrors).toEqual([]);
    expect(plan.added).toEqual([]);
    expect(plan.changed).toEqual([]);
    expect(plan.unchanged).toBe(existing.length);
  });

  it('adds a new row and fills defaults', () => {
    const csv = toCsv([
      ['ID', 'Name', 'Sponsor', 'Summary', 'URL', 'Source URL', 'Benefit', 'Tier', 'Citizenship Only', 'Degree Types', 'Notes', 'reason_age'],
      ['new-award', 'New Award', 'Some Fund', 'Pays things.', 'https://a.org', 'https://a.org/rules', 'Stipend.', '1', 'gh | ke', 'phd|professional', 'First note | Second note', 'Under 35 only.'],
    ]);
    const plan = planImport(csv, existing);
    expect(plan.rowErrors).toEqual([]);
    expect(plan.added).toHaveLength(1);
    const o = plan.added[0];
    expect(o.tier).toBe(1);
    expect(o.published).toBe(true);
    expect(o.verified).toBe(false);
    expect(o.rules).toEqual({
      citizenshipOnly: ['GH', 'KE'],
      degreeTypes: ['phd', 'professional'],
      notes: ['First note', 'Second note'],
      reasons: { age: 'Under 35 only.' },
    });
  });

  it('updates only the columns in the file and keeps the rest', () => {
    const first = existing[0];
    const csv = toCsv([['id', 'amount', 'topics'], [first.id, '$30,000', '']]);
    const plan = planImport(csv, existing);
    expect(plan.changed).toHaveLength(1);
    const after = plan.changed[0].after;
    expect(after.amount).toBe('$30,000');
    expect(after.rules.topics).toBeUndefined();
    expect(after.rules.degreeTypes).toEqual(first.rules.degreeTypes);
    expect(after.name).toBe(first.name);
    expect(plan.changed[0].fields.sort()).toEqual(['amount', 'topics']);
  });

  it('reports bad values with row numbers and blocks the save', () => {
    const csv = toCsv([
      ['id', 'name', 'sponsor', 'summary', 'url', 'source_url', 'benefit', 'tier', 'verified', 'deadline', 'citizenship_only', 'stages'],
      ['Bad Id', 'x', 'x', 'x', 'http://x.org', 'https://x.org', 'x', '7', 'true', '2027-02-30', 'XX', 'abd'],
      ['dup', 'x', 'x', 'x', 'https://x.org', 'https://x.org', 'x', '', '', '', '', ''],
      ['dup', 'x', 'x', 'x', 'https://x.org', 'https://x.org', 'x', '', '', '', '', ''],
    ]);
    const plan = planImport(csv, existing);
    const r2 = plan.rowErrors.find((r) => r.line === 2)!.messages.join(' ');
    for (const s of ['id "Bad Id"', 'url must start', 'tier must be', 'last_verified needs', 'YYYY-MM-DD', 'XX', 'abd'])
      expect(r2).toContain(s);
    expect(plan.rowErrors.find((r) => r.line === 4)!.messages[0]).toContain('also on row 3');
  });

  it('rejects unknown columns and new rows missing required columns', () => {
    expect(planImport('id,colour\nx,red\n', existing).fileErrors[0]).toContain('colour');
    const plan = planImport('id,name\nbrand-new,Thing\n', existing);
    expect(plan.rowErrors[0].messages[0]).toContain('sponsor');
  });

  it('documents every column it accepts', () => {
    for (const c of COLUMNS) expect(doc).toContain('`' + c + '`');
  });
});

describe('planEdit', () => {
  const row = existing[0];

  it('sees no change when nothing was edited', () => {
    for (const o of existing) expect(planEdit(toCells(o), o)).toEqual({ errors: [], after: null });
  });

  it('applies an edit and keeps the rest, including a removed state', () => {
    const removed = { ...row, published: false };
    const { published: _, ...cells } = toCells(removed);
    const { errors, after } = planEdit({ ...cells, name: 'New, "quoted" name', degree_types: '' }, removed);
    expect(errors).toEqual([]);
    expect(after!.name).toBe('New, "quoted" name');
    expect(after!.rules.degreeTypes).toBeUndefined();
    expect(after!.published).toBe(false);
    expect(after!.rules.reasons).toEqual(row.rules.reasons);
  });

  it('reports bad values and never changes the id', () => {
    expect(planEdit({ ...toCells(row), name: '', url: 'http://x.org' }, row).errors).toHaveLength(2);
    expect(planEdit({ id: 'other', cycle: '2030' }, row).after!.id).toBe(row.id);
  });
});
