import { useEffect, useRef, useState } from 'react';
import { planEdit, toCells, type AdminRow } from './csv';
import { DEGREE_LABELS, MODE_LABELS, STAGE_LABELS, TIER_LABELS, TOPICS } from './labels';

type Field =
  | { col: string; label: string; type: 'text' | 'long' | 'date' | 'number' | 'bool' | 'lines'; hint?: string }
  | { col: string; label: string; type: 'select' | 'checks'; options: [string, string][]; hint?: string };

const CODES = 'Two-letter codes separated by |, for example GH | KE.';

const BASICS: Field[] = [
  { col: 'name', label: 'Name', type: 'text' },
  { col: 'sponsor', label: 'Sponsor', type: 'text' },
  { col: 'summary', label: 'Summary', type: 'long' },
  { col: 'url', label: 'Program link', type: 'text' },
  { col: 'source_url', label: 'Eligibility rules link', type: 'text' },
  { col: 'benefit', label: 'What it pays for', type: 'long' },
  {
    col: 'tier',
    label: 'Benefit type',
    type: 'select',
    options: [['', TIER_LABELS.null], ...['1', '2', '3', '4'].map((t): [string, string] => [t, TIER_LABELS[t]])],
  },
  { col: 'cycle', label: 'Cycle', type: 'text' },
  { col: 'deadline', label: 'Deadline', type: 'date', hint: 'Visitors see it only when the entry is verified.' },
  { col: 'amount', label: 'Amount', type: 'text', hint: 'Visitors see it only when the entry is verified.' },
  { col: 'verified', label: 'Verified against the source for this cycle', type: 'bool' },
  { col: 'last_verified', label: 'Last verified', type: 'date' },
  { col: 'checked_on', label: 'Rules last read', type: 'date' },
];

const RULES: Field[] = [
  { col: 'min_age', label: 'Minimum age', type: 'number' },
  { col: 'max_age', label: 'Maximum age', type: 'number' },
  { col: 'degree_types', label: 'Degree types', type: 'checks', options: Object.entries(DEGREE_LABELS) },
  { col: 'stages', label: 'Stages', type: 'checks', options: Object.entries(STAGE_LABELS) },
  { col: 'study_modes', label: 'Study modes', type: 'checks', options: Object.entries(MODE_LABELS) },
  { col: 'topics', label: 'Topics', type: 'checks', options: TOPICS.map((t) => [t.id, t.label]) },
  { col: 'citizenship_only', label: 'Citizenship: only these countries', type: 'text', hint: CODES },
  { col: 'citizenship_label', label: 'Short name for that citizenship list', type: 'text' },
  { col: 'citizenship_excluded', label: 'Citizenship: not these countries', type: 'text', hint: CODES },
  { col: 'residence_countries', label: 'Must live in', type: 'text', hint: CODES },
  { col: 'residence_label', label: 'Short name for that residence list', type: 'text' },
  { col: 'residence_excluded', label: 'Must not live in', type: 'text', hint: CODES },
  { col: 'work_auth', label: 'Must already be allowed to work in', type: 'text', hint: CODES },
  { col: 'institution_countries', label: 'University must be in', type: 'text', hint: CODES },
  { col: 'institution_label', label: 'Short name for that university list', type: 'text' },
  { col: 'need_based', label: 'Only for people with financial need', type: 'bool' },
  { col: 'rules_unknown', label: 'The source publishes no eligibility rules', type: 'bool' },
  { col: 'notes', label: 'Also check', type: 'lines', hint: 'One rule per line.' },
];

const REASONS: Field[] = [
  ['reason_age', 'Age'],
  ['reason_citizenship', 'Citizenship'],
  ['reason_residence', 'Where you live'],
  ['reason_work_auth', 'Work authorization'],
  ['reason_degree_type', 'Degree type'],
  ['reason_stage', 'Stage'],
  ['reason_study_mode', 'How you study'],
  ['reason_institution_country', 'University country'],
  ['reason_need', 'Financial need'],
  ['reason_topic', 'Topic'],
  ['reason_unpublished', 'No published rules'],
].map(([col, label]) => ({ col, label, type: 'long' as const }));

const LABELS = new Map([...BASICS, ...RULES].map((f) => [f.col, f.label]));
for (const f of REASONS) LABELS.set(f.col, `"${f.label}" message`);

/** Import errors name CSV columns; show the form's labels instead. */
const friendly = (m: string) =>
  m.replace(/^\w+|\b[a-z]+(?:_[a-z]+)+\b/g, (w) => LABELS.get(w) ?? w);

const split = (v: string) => v.split('|').map((x) => x.trim()).filter(Boolean);

export default function EntryForm(props: {
  row: AdminRow;
  onSave: (after: AdminRow) => Promise<void>;
  onCancel: () => void;
}) {
  // published is left out: Remove and Restore own it.
  const [cells, setCells] = useState(() => {
    const { published: _, ...rest } = toCells(props.row);
    return { ...rest, notes: split(rest.notes).join('\n') };
  });
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => top.current?.focus(), []);

  const values = cells as Record<string, string>;
  const set = (col: string, v: string) => setCells((c) => ({ ...c, [col]: v }));

  const field = (f: Field) => {
    const v = values[f.col];
    const hint = f.hint && <small className="muted">{f.hint}</small>;
    if (f.type === 'bool')
      return (
        <label key={f.col} className="field-check wide">
          <input type="checkbox" checked={v === 'true'} onChange={(e) => set(f.col, e.target.checked ? 'true' : '')} />
          {f.label}
        </label>
      );
    if (f.type === 'checks') {
      const on = split(v);
      return (
        <fieldset key={f.col} className="field wide">
          <legend>{f.label}</legend>
          <div className="checks">
            {f.options.map(([id, label]) => (
              <label key={id}>
                <input
                  type="checkbox"
                  checked={on.includes(id)}
                  onChange={(e) => set(f.col, (e.target.checked ? [...on, id] : on.filter((x) => x !== id)).join(' | '))}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      );
    }
    return (
      <label key={f.col} className={f.type === 'long' || f.type === 'lines' ? 'field wide' : 'field'}>
        <span>{f.label}</span>
        {f.type === 'select' ? (
          <select value={v} onChange={(e) => set(f.col, e.target.value)}>
            {f.options.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        ) : f.type === 'long' || f.type === 'lines' ? (
          <textarea rows={f.type === 'lines' ? 4 : 2} value={v} onChange={(e) => set(f.col, e.target.value)} />
        ) : (
          <input type={f.type} value={v} onChange={(e) => set(f.col, e.target.value)} />
        )}
        {hint}
      </label>
    );
  };

  return (
    <form
      className="panel entries-panel"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const plan = planEdit({ ...values, notes: values.notes.split('\n').join('|') }, props.row);
        if (plan.errors.length) {
          setErrors(plan.errors.map(friendly));
          return;
        }
        if (!plan.after) {
          setErrors(['You have not changed anything.']);
          return;
        }
        setBusy(true);
        setErrors([]);
        try {
          await props.onSave(plan.after);
        } catch (ex) {
          setErrors([`Nothing was saved. ${(ex as Error).message}`]);
          setBusy(false);
        }
      }}
    >
      <h2 ref={top} tabIndex={-1}>
        Edit {props.row.name}
      </h2>
      {!props.row.published && (
        <p className="small muted">This entry is removed. Saving does not put it back on the site.</p>
      )}
      <div className="form-grid">{BASICS.map(field)}</div>
      <h3>Who can apply</h3>
      <p className="small muted">Leave a field empty when the award has no such rule.</p>
      <div className="form-grid">{RULES.map(field)}</div>
      <details>
        <summary>Custom "why you're out" messages</summary>
        <div className="form-grid">{REASONS.map(field)}</div>
      </details>
      {errors.length > 0 && (
        <div className="alert" role="alert">
          {errors.length === 1 ? (
            errors[0]
          ) : (
            <ul>
              {errors.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="actions">
        <button className="primary" disabled={busy}>
          {busy ? 'Saving...' : 'Save changes'}
        </button>
        <button type="button" className="link inline form-cancel" disabled={busy} onClick={props.onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
