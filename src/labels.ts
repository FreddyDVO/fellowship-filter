import type { DegreeType, Stage, StudyMode } from './types';

export const DEGREE_LABELS: Record<DegreeType, string> = {
  phd: 'PhD or other research doctorate',
  professional: 'Professional doctorate (DEng, DBA, EdD, DrPH and similar)',
  masters: "Master's degree",
  none: 'Not enrolled in a degree',
};

export const DEGREE_SHORT: Record<DegreeType, string> = {
  phd: 'PhD',
  professional: 'professional doctorates',
  masters: "master's students",
  none: 'people not enrolled in a degree',
};

export const STAGE_LABELS: Record<Stage, string> = {
  coursework: 'Before candidacy (coursework or exams)',
  candidate: 'Candidate or ABD (writing the dissertation or praxis)',
  not_enrolled: 'Not currently a student',
};

export const STAGE_SHORT: Record<Stage, string> = {
  coursework: 'pre-candidacy students',
  candidate: 'candidates (ABD)',
  not_enrolled: 'people not currently enrolled',
};

export const MODE_LABELS: Record<StudyMode, string> = {
  full_time: 'Full-time, on campus',
  part_time: 'Part-time',
  online: 'Online or distance',
};

export const MODE_SHORT: Record<StudyMode, string> = {
  full_time: 'full-time',
  part_time: 'part-time',
  online: 'online or distance',
};

export const TOPICS: { id: string; label: string }[] = [
  { id: 'ai_governance', label: 'AI governance and policy' },
  { id: 'computer_science', label: 'Computer science and AI' },
  { id: 'law', label: 'Law' },
  { id: 'governance', label: 'Governance, politics and peace' },
  { id: 'conflict', label: 'Violence, conflict and security' },
  { id: 'finance', label: 'Finance and economics' },
  { id: 'development', label: 'International development' },
  { id: 'africa', label: 'Research in or on Africa' },
  { id: 'religion_ethics_values', label: 'Religion, ethics or values' },
  { id: 'anthropology', label: 'Anthropology or archaeology' },
  { id: 'stem', label: 'Other science, technology or math' },
  { id: 'climate', label: 'Climate and environment' },
  { id: 'education', label: 'Education' },
  { id: 'engineering', label: 'Engineering' },
  { id: 'health', label: 'Health' },
];

export const TOPIC_LABEL: Record<string, string> = Object.fromEntries(
  TOPICS.map((t) => [t.id, t.label]),
);

export const TIER_LABELS: Record<string, string> = {
  '1': 'Stipend or tuition',
  '2': 'Research travel or fieldwork',
  '3': 'Conference or publication support',
  '4': 'Recognition only',
  null: 'Benefit not stated',
};
