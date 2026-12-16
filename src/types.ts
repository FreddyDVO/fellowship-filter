export type DegreeType = 'phd' | 'professional' | 'masters' | 'none';
export type Stage = 'coursework' | 'candidate' | 'not_enrolled';
export type StudyMode = 'full_time' | 'part_time' | 'online';

/**
 * What the award pays for. Lower ranks first.
 * 1 stipend or tuition, 2 research travel or fieldwork,
 * 3 conference or publication support, 4 recognition only.
 * null means the source does not say.
 */
export type BenefitTier = 1 | 2 | 3 | 4 | null;

export type RuleKey =
  | 'age'
  | 'citizenship'
  | 'residence'
  | 'workAuth'
  | 'degreeType'
  | 'stage'
  | 'studyMode'
  | 'institutionCountry'
  | 'need'
  | 'topic'
  | 'unpublished';

export interface Rules {
  minAge?: number;
  maxAge?: number;
  /** ISO 3166-1 alpha-2 codes. Holding any one of them is enough. */
  citizenshipOnly?: string[];
  /** Short name for a long list, e.g. "Commonwealth small island states". */
  citizenshipLabel?: string;
  citizenshipExcluded?: string[];
  /** Must currently live in one of these countries. */
  residenceCountries?: string[];
  residenceLabel?: string;
  /** Must not currently live in any of these. */
  residenceExcluded?: string[];
  /** Must already be allowed to work in one of these countries (no visa sponsorship). */
  workAuth?: string[];
  degreeTypes?: DegreeType[];
  stages?: Stage[];
  studyModes?: StudyMode[];
  /** Must be enrolled at a university in one of these countries. */
  institutionCountries?: string[];
  institutionLabel?: string;
  /** Award is only for people with financial need. */
  needBased?: boolean;
  /** At least one must match. */
  topics?: string[];
  /** Plain-language override for a rule's disqualifier. */
  reasons?: Partial<Record<RuleKey, string>>;
  /** True when the source publishes no eligibility rules. Never lands in "You can apply". */
  rulesUnknown?: boolean;
  /** Rules the filter can't screen. Shown as "Also check". */
  notes?: string[];
}

export interface Opportunity {
  id: string;
  name: string;
  sponsor: string;
  summary: string;
  url: string;
  tier: BenefitTier;
  /** What it pays for, in words. No figures unless verified. */
  benefit: string;
  rules: Rules;
  cycle: string | null;
  /** Shown only when verified is true. */
  deadline: string | null;
  /** Shown only when verified is true. */
  amount: string | null;
  /** True only after a person confirmed the entry against the source for this cycle. */
  verified: boolean;
  /** Date (YYYY-MM-DD) a person confirmed it. */
  lastVerified: string | null;
  /** Date (YYYY-MM-DD) the rules were last read from the source page. */
  checkedOn: string | null;
  sourceUrl: string;
}

export interface Profile {
  age?: number;
  citizenships: string[];
  /** Country the person lives in now. */
  residence?: string;
  /** Countries the person may already work in without sponsorship. */
  workAuth: string[];
  degreeType?: DegreeType;
  stage?: Stage;
  studyMode?: StudyMode;
  institutionCountry?: string;
  financialNeed?: boolean;
  topics: string[];
}

export type Verdict = 'eligible' | 'check' | 'out';

export interface Finding {
  rule: RuleKey;
  status: 'fail' | 'unknown';
  text: string;
}

export interface Result {
  opportunity: Opportunity;
  verdict: Verdict;
  findings: Finding[];
}
