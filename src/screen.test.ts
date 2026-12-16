import { describe, expect, it } from 'vitest';
import data from '../data/opportunities.json';
import { rank, screen, screenAll } from './screen';
import type { Opportunity, Profile } from './types';

const list = data as Opportunity[];
const byId = (id: string) => list.find((o) => o.id === id)!;
const base: Profile = { citizenships: [], workAuth: [], topics: [] };

describe('screen', () => {
  it('puts everything in check, never out, when nothing is answered', () => {
    const g = screenAll(list, base);
    expect(g.out).toHaveLength(0);
  });

  it('rules out a professional doctorate from Newcombe and names why', () => {
    const r = screen(byId('newcombe-dissertation'), { ...base, degreeType: 'professional' });
    expect(r.verdict).toBe('out');
    expect(r.findings.find((f) => f.rule === 'degreeType')?.text).toMatch(/professional doctorates/);
  });

  it('rules out non-US citizens from Fulbright US Student with the plain reason', () => {
    const r = screen(byId('fulbright-us-student'), { ...base, citizenships: ['GH'] });
    expect(r.verdict).toBe('out');
    expect(r.findings[0].text).toBe('US citizens or nationals only. Permanent residents are not eligible.');
  });

  it('dual citizens pass a citizenship rule if any citizenship matches', () => {
    const r = screen(byId('fulbright-us-student'), { ...base, citizenships: ['GH', 'US'] });
    expect(r.verdict).toBe('eligible');
  });

  it('a green card holder passes the GovAI work rule', () => {
    const r = screen(byId('govai-dc-summer'), { ...base, citizenships: ['NG'], workAuth: ['US'], topics: ['ai_governance'] });
    expect(r.verdict).toBe('eligible');
  });

  it('no US work right rules out GovAI', () => {
    const r = screen(byId('govai-dc-summer'), { ...base, citizenships: ['KE'], topics: ['ai_governance'] });
    expect(r.verdict).toBe('out');
  });

  it('online students are out of Newcombe', () => {
    const r = screen(byId('newcombe-dissertation'), { ...base, studyMode: 'online' });
    expect(r.verdict).toBe('out');
  });

  it('an entry with unpublished rules never counts as eligible', () => {
    const r = screen(byId('rand-cast'), { ...base, topics: ['ai_governance'] });
    expect(r.verdict).toBe('check');
  });

  it('age and need rules work', () => {
    const o: Opportunity = { ...byId('govai-dc-summer'), rules: { maxAge: 35, needBased: true } };
    expect(screen(o, { ...base, age: 40 }).findings[0]).toMatchObject({ status: 'fail', text: 'Age limit is 35 or younger. You entered 40.' });
    expect(screen(o, { ...base, age: 30, financialNeed: false }).verdict).toBe('out');
    expect(screen(o, { ...base, age: 30, financialNeed: true }).verdict).toBe('eligible');
    expect(screen(o, { ...base, age: 30 }).verdict).toBe('check');
  });

  it('ranks stipends before travel before unknown benefit', () => {
    const tiers = [...list].sort(rank).map((o) => o.tier);
    expect(tiers.indexOf(2)).toBeGreaterThan(tiers.lastIndexOf(1));
    expect(tiers.indexOf(null)).toBeGreaterThan(tiers.lastIndexOf(2));
  });

  it('every entry has a source link and a checked date, and verified entries have a verified date', () => {
    for (const o of list) {
      expect(o.sourceUrl).toMatch(/^https:\/\//);
      expect(o.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (o.verified) expect(o.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
