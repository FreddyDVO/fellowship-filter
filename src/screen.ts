import type { Finding, Opportunity, Profile, Result, Verdict } from './types';
import { DEGREE_SHORT, MODE_SHORT, STAGE_SHORT, TOPIC_LABEL } from './labels';
import { joinOr, listCountries } from './countries';

/**
 * Checks one opportunity against a profile.
 * A rule fails only when the person answered and the answer rules them out.
 * A rule the person skipped is "unknown" and lands the entry in "check".
 * The filter never guesses in the person's favor or against them.
 */
export function screen(o: Opportunity, p: Profile): Result {
  const r = o.rules;
  const findings: Finding[] = [];
  const say = (rule: Finding['rule'], status: Finding['status'], text: string) =>
    findings.push({ rule, status, text: status === 'fail' ? r.reasons?.[rule] ?? text : text });

  // Age
  if (r.minAge != null || r.maxAge != null) {
    const range =
      r.minAge != null && r.maxAge != null
        ? `${r.minAge} to ${r.maxAge}`
        : r.maxAge != null
          ? `${r.maxAge} or younger`
          : `${r.minAge} or older`;
    if (p.age == null) say('age', 'unknown', `Age limit: ${range}. Add your age to check.`);
    else if ((r.maxAge != null && p.age > r.maxAge) || (r.minAge != null && p.age < r.minAge))
      say('age', 'fail', `Age limit is ${range}. You entered ${p.age}.`);
  }

  // Citizenship
  if (r.citizenshipOnly?.length) {
    const who = r.citizenshipLabel ?? listCountries(r.citizenshipOnly);
    if (!p.citizenships.length) say('citizenship', 'unknown', `Only for citizens of ${who}. Add your citizenship to check.`);
    else if (!p.citizenships.some((c) => r.citizenshipOnly!.includes(c)))
      say('citizenship', 'fail', `Only for citizens of ${who}.`);
  }
  if (r.citizenshipExcluded?.length && !p.citizenships.length && !r.citizenshipOnly?.length)
    say('citizenship', 'unknown', `Not open to citizens of ${listCountries(r.citizenshipExcluded)}. Add your citizenship to check.`);
  if (r.citizenshipExcluded?.length && p.citizenships.length) {
    const blocked = p.citizenships.filter((c) => r.citizenshipExcluded!.includes(c));
    const allowed = p.citizenships.filter((c) => !r.citizenshipExcluded!.includes(c));
    if (blocked.length && !allowed.length)
      say('citizenship', 'fail', `Not open to citizens of ${listCountries(blocked)}.`);
  }

  // Where you live now
  if (r.residenceCountries?.length) {
    const where = r.residenceLabel ?? listCountries(r.residenceCountries);
    if (!p.residence) say('residence', 'unknown', `You must live in ${where}. Add where you live to check.`);
    else if (!r.residenceCountries.includes(p.residence)) say('residence', 'fail', `You must live in ${where} when you apply.`);
  }
  if (r.residenceExcluded?.length && p.residence && r.residenceExcluded.includes(p.residence))
    say('residence', 'fail', `Not open to people living in ${listCountries([p.residence])}.`);

  // Right to work without sponsorship
  if (r.workAuth?.length) {
    const where = listCountries(r.workAuth);
    const can = [...p.workAuth, ...p.citizenships];
    if (!can.length) say('workAuth', 'unknown', `You need the right to work in ${where} without visa sponsorship.`);
    else if (!can.some((c) => r.workAuth!.includes(c)))
      say('workAuth', 'fail', `You need the right to work in ${where}. They do not sponsor visas.`);
  }

  // Degree type
  if (r.degreeTypes?.length) {
    const ok = joinOr(r.degreeTypes.map((d) => DEGREE_SHORT[d]));
    if (!p.degreeType) say('degreeType', 'unknown', `Open to ${ok} only. Add your degree type to check.`);
    else if (!r.degreeTypes.includes(p.degreeType))
      say('degreeType', 'fail', `Not open to ${DEGREE_SHORT[p.degreeType]}. Open to ${ok} only.`);
  }

  // Stage
  if (r.stages?.length) {
    const ok = joinOr(r.stages.map((s) => STAGE_SHORT[s]));
    if (!p.stage) say('stage', 'unknown', `Open to ${ok} only. Add your stage to check.`);
    else if (!r.stages.includes(p.stage)) say('stage', 'fail', `Open to ${ok} only.`);
  }

  // Study mode (part-time, residency, online)
  if (r.studyModes?.length) {
    const ok = joinOr(r.studyModes.map((m) => MODE_SHORT[m]));
    if (!p.studyMode) say('studyMode', 'unknown', `Open to ${ok} students only. Add how you study to check.`);
    else if (!r.studyModes.includes(p.studyMode))
      say('studyMode', 'fail', `Not open to ${MODE_SHORT[p.studyMode]} students. Open to ${ok} students only.`);
  }

  // Where you are enrolled
  if (r.institutionCountries?.length) {
    const where = r.institutionLabel ?? `a university in ${listCountries(r.institutionCountries)}`;
    if (!p.institutionCountry) say('institutionCountry', 'unknown', `You must be enrolled at ${where}. Add where you study to check.`);
    else if (!r.institutionCountries.includes(p.institutionCountry))
      say('institutionCountry', 'fail', `You must be enrolled at ${where}.`);
  }

  // Financial need
  if (r.needBased) {
    if (p.financialNeed == null) say('need', 'unknown', 'Only for applicants with financial need.');
    else if (!p.financialNeed) say('need', 'fail', 'Only for applicants with financial need. You said you have none.');
  }

  // Topic fit
  if (r.topics?.length) {
    const ok = joinOr(r.topics.map((t) => TOPIC_LABEL[t] ?? t));
    if (!p.topics.length) say('topic', 'unknown', `Your work must involve ${ok}. Pick your topics to check.`);
    else if (!p.topics.some((t) => r.topics!.includes(t))) say('topic', 'fail', `Your work must involve ${ok}.`);
  }

  if (r.rulesUnknown)
    say('unpublished', 'unknown', 'No published eligibility rules found. Check the source before you count on this.');

  const verdict: Verdict = findings.some((f) => f.status === 'fail')
    ? 'out'
    : findings.length
      ? 'check'
      : 'eligible';
  return { opportunity: o, verdict, findings };
}

const tierRank = (t: Opportunity['tier']) => (t == null ? 5 : t);

/** Best first: what it pays for, then verified entries, then soonest verified deadline, then name. */
export function rank(a: Opportunity, b: Opportunity): number {
  return (
    tierRank(a.tier) - tierRank(b.tier) ||
    Number(b.verified) - Number(a.verified) ||
    deadlineKey(a).localeCompare(deadlineKey(b)) ||
    a.name.localeCompare(b.name)
  );
}

function deadlineKey(o: Opportunity): string {
  return o.verified && o.deadline ? o.deadline : '9999';
}

export function screenAll(list: Opportunity[], p: Profile) {
  const results = [...list].sort(rank).map((o) => screen(o, p));
  return {
    eligible: results.filter((r) => r.verdict === 'eligible'),
    check: results.filter((r) => r.verdict === 'check'),
    out: results.filter((r) => r.verdict === 'out'),
  };
}
