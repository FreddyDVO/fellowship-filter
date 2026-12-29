import { useEffect, useMemo, useState } from 'react';
import type { DegreeType, Opportunity, Profile, Result, Stage, StudyMode } from './types';
import { loadOpportunities, type Source } from './data';
import { screenAll } from './screen';
import { COUNTRIES, countryName } from './countries';
import { DEGREE_LABELS, MODE_LABELS, STAGE_LABELS, TIER_LABELS, TOPICS } from './labels';

const EMPTY: Profile = { citizenships: [], workAuth: [], topics: [] };

/** YYYY-MM-DD to "Dec 16, 2026" without time zone shifts. */
function formatDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function App() {
  const [list, setList] = useState<Opportunity[] | null>(null);
  const [source, setSource] = useState<Source>('bundled');
  const [p, setP] = useState<Profile>(EMPTY);

  useEffect(() => {
    loadOpportunities().then(({ list, source }) => {
      setList(list);
      setSource(source);
    });
  }, []);

  const groups = useMemo(() => (list ? screenAll(list, p) : null), [list, p]);
  const set = (patch: Partial<Profile>) => setP((prev) => ({ ...prev, ...patch }));
  const lastChecked = list
    ?.map((o) => o.lastVerified ?? o.checkedOn)
    .filter(Boolean)
    .sort()
    .pop();

  return (
    <div className="page">
      <header className="hero">
        <h1>Fellowship Finder</h1>
        <p className="lede">
          Find PhD and doctoral fellowships you can apply for. Tell it who you are. It removes the ones you can't get,
          names the reason, and ranks the rest by what they pay for.
        </p>
        <p className="small">
          Built for diaspora and Global South researchers, and for working professionals in part-time, applied or
          professional doctorates. Nothing you enter leaves your browser.
        </p>
      </header>

      <main className="layout">
        <form className="panel form" onSubmit={(e) => e.preventDefault()} aria-label="About you">
          <h2>About you</h2>
          <p className="small muted">Skip anything you'd rather not answer. Skipped questions move matches to "Check first", never to "Ruled out".</p>

          <label className="field">
            <span>Age</span>
            <input
              type="number"
              inputMode="numeric"
              min={15}
              max={99}
              value={p.age ?? ''}
              onChange={(e) => set({ age: e.target.value ? Number(e.target.value) : undefined })}
            />
          </label>

          <CountryList
            label="Citizenship"
            hint="Add every citizenship you hold."
            value={p.citizenships}
            onChange={(citizenships) => set({ citizenships })}
          />

          <label className="field">
            <span>Country where you live now</span>
            <select value={p.residence ?? ''} onChange={(e) => set({ residence: e.target.value || undefined })}>
              <option value="">Skip</option>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <CountryList
            label="Other countries where you can already work"
            hint="Green card, permanent residence or a work permit. Your citizenships already count."
            value={p.workAuth}
            onChange={(workAuth) => set({ workAuth })}
          />

          <Select
            label="Degree type"
            value={p.degreeType}
            options={DEGREE_LABELS}
            onChange={(v) => set({ degreeType: v as DegreeType | undefined })}
          />
          <Select label="Stage" value={p.stage} options={STAGE_LABELS} onChange={(v) => set({ stage: v as Stage | undefined })} />
          <Select
            label="How you study"
            value={p.studyMode}
            options={MODE_LABELS}
            onChange={(v) => set({ studyMode: v as StudyMode | undefined })}
          />

          <label className="field">
            <span>Country of your university</span>
            <select
              value={p.institutionCountry ?? ''}
              onChange={(e) => set({ institutionCountry: e.target.value || undefined })}
            >
              <option value="">Skip</option>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <fieldset className="field">
            <legend>Do you have financial need?</legend>
            <div className="segmented">
              {[
                ['Yes', true],
                ['No', false],
                ['Skip', undefined],
              ].map(([label, val]) => (
                <label key={String(label)}>
                  <input
                    type="radio"
                    name="need"
                    checked={p.financialNeed === val}
                    onChange={() => set({ financialNeed: val as boolean | undefined })}
                  />
                  {label as string}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="field">
            <legend>Your topics</legend>
            <div className="checks">
              {TOPICS.map((t) => (
                <label key={t.id}>
                  <input
                    type="checkbox"
                    checked={p.topics.includes(t.id)}
                    onChange={(e) =>
                      set({ topics: e.target.checked ? [...p.topics, t.id] : p.topics.filter((x) => x !== t.id) })
                    }
                  />
                  {t.label}
                </label>
              ))}
            </div>
          </fieldset>

          <button type="button" className="link" onClick={() => setP(EMPTY)}>
            Clear my answers
          </button>
        </form>

        <section className="results" aria-live="polite">
          {!groups ? (
            <p className="muted">Loading opportunities...</p>
          ) : (
            <>
              <p className="summary">
                <strong>{groups.eligible.length}</strong> you can apply for, <strong>{groups.check.length}</strong> to
                check first, <strong>{groups.out.length}</strong> ruled out.
              </p>
              <div className="notice">
                Every entry is unverified for the 2027 cycle until it carries a "Verified" date. Amounts and deadlines
                appear only after that. Always confirm on the source page before you apply.
              </div>
              <Group title="You can apply" empty="Nothing passes every rule yet. Check the list below." results={groups.eligible} />
              <Group title="Check first" empty="" results={groups.check} />
              <Group title="Ruled out" empty="" results={groups.out} defaultClosed />
            </>
          )}
        </section>
      </main>

      <footer className="footer small muted">
        <p>
          Ranked by what the award pays for: stipend or tuition first, then research travel and fieldwork, then
          conference and publication support, then recognition only.
          {lastChecked ? ` Rules last read from sources on ${formatDay(lastChecked)}.` : ''}
          {source === 'bundled' ? ' Showing the copy bundled with this page.' : ''}
        </p>
        <p>
          Built by <a href="https://research.frederickcoleman.com/">Frederick R. Coleman</a>.{' '}
          <a href="https://github.com/FreddyDVO/fellowship-filter">Source and data on GitHub</a>. Spot a wrong rule?
          Open an issue there.
        </p>
        <p>
          <a className="admin-link" href="#admin">
            Admin sign in
          </a>
        </p>
      </footer>
    </div>
  );
}

function Select<T extends string>(props: {
  label: string;
  value: T | undefined;
  options: Record<T, string>;
  onChange: (v: T | undefined) => void;
}) {
  return (
    <label className="field">
      <span>{props.label}</span>
      <select value={props.value ?? ''} onChange={(e) => props.onChange((e.target.value || undefined) as T | undefined)}>
        <option value="">Skip</option>
        {(Object.keys(props.options) as T[]).map((k) => (
          <option key={k} value={k}>
            {props.options[k]}
          </option>
        ))}
      </select>
    </label>
  );
}

function CountryList(props: { label: string; hint: string; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="field">
      <span>{props.label}</span>
      <small className="muted">{props.hint}</small>
      {props.value.length > 0 && (
        <ul className="chips">
          {props.value.map((c) => (
            <li key={c}>
              {countryName(c)}
              <button
                type="button"
                aria-label={`Remove ${countryName(c)}`}
                onClick={() => props.onChange(props.value.filter((x) => x !== c))}
              >
                x
              </button>
            </li>
          ))}
        </ul>
      )}
      <select
        aria-label={`Add ${props.label.toLowerCase()}`}
        value=""
        onChange={(e) => e.target.value && props.onChange([...props.value, e.target.value])}
      >
        <option value="">{props.value.length ? 'Add another' : 'Choose a country'}</option>
        {COUNTRIES.filter((c) => !props.value.includes(c.code)).map((c) => (
          <option key={c.code} value={c.code}>
            {c.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function Group(props: { title: string; empty: string; results: Result[]; defaultClosed?: boolean }) {
  if (!props.results.length && !props.empty) return null;
  return (
    <details className="group" open={!props.defaultClosed}>
      <summary>
        <h2>
          {props.title} <span className="count">{props.results.length}</span>
        </h2>
      </summary>
      {props.results.length ? props.results.map((r) => <Card key={r.opportunity.id} r={r} />) : <p className="muted">{props.empty}</p>}
    </details>
  );
}

function Card({ r }: { r: Result }) {
  const o = r.opportunity;
  const fails = r.findings.filter((f) => f.status === 'fail');
  const unknowns = r.findings.filter((f) => f.status === 'unknown');
  return (
    <article className={`card ${r.verdict}`}>
      <div className="card-head">
        <span className={`tier t${o.tier ?? 'x'}`}>{TIER_LABELS[String(o.tier)]}</span>
        {o.verified && o.lastVerified ? (
          <span className="badge ok">Verified {formatDay(o.lastVerified)}</span>
        ) : (
          <span className="badge warn">Unverified{o.cycle ? ` for ${o.cycle}` : ''}</span>
        )}
      </div>
      <h3>
        <a href={o.url} target="_blank" rel="noopener noreferrer">
          {o.name}
        </a>
      </h3>
      <p className="sponsor muted">{o.sponsor}</p>
      <p>{o.summary}</p>
      <p className="small">
        <strong>What it pays for:</strong> {o.benefit}
      </p>
      {o.verified && (o.amount || o.deadline) && (
        <p className="small">
          {o.amount && (
            <>
              <strong>Amount:</strong> {o.amount}.{' '}
            </>
          )}
          {o.deadline && (
            <>
              <strong>Deadline:</strong> {formatDay(o.deadline)}.
            </>
          )}
        </p>
      )}
      {fails.length > 0 && (
        <div className="why out">
          <strong>Why you're out</strong>
          <ul>
            {fails.map((f) => (
              <li key={f.rule + f.text}>{f.text}</li>
            ))}
          </ul>
        </div>
      )}
      {unknowns.length > 0 && (
        <div className="why check">
          <strong>Check first</strong>
          <ul>
            {unknowns.map((f) => (
              <li key={f.rule + f.text}>{f.text}</li>
            ))}
          </ul>
        </div>
      )}
      {o.rules.notes?.length ? (
        <div className="why also">
          <strong>Also check</strong>
          <ul>
            {o.rules.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="small muted">
        <a href={o.sourceUrl} target="_blank" rel="noopener noreferrer">
          Source
        </a>
        {o.checkedOn ? `, read ${formatDay(o.checkedOn)}` : ''}
      </p>
    </article>
  );
}
