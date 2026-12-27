import { useMemo, useState } from 'react';
import { adminConfigured, loadAllRows, saveRows, setPublished, signIn, signOut, type Session } from './admin';
import EntryForm from './EntryForm';
import { planImport, rowsToCsv, templateCsv, type AdminRow } from './csv';

const DOCS = 'https://github.com/FreddyDVO/fellowship-filter/blob/main/docs/CSV.md';

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const today = () => new Date().toISOString().slice(0, 10);

export default function Admin() {
  const [session, setSession] = useState<Session | null>(null);
  const [rows, setRows] = useState<AdminRow[]>([]);
  const [error, setError] = useState('');

  if (!adminConfigured)
    return (
      <Shell>
        <p>Supabase isn't connected to this build, so there's no database to update.</p>
      </Shell>
    );

  if (!session)
    return (
      <Shell>
        <SignIn
          onSignedIn={async (s) => {
            setSession(s);
            try {
              setRows(await loadAllRows(s));
            } catch (e) {
              setError(`Signed in, but couldn't read the list: ${(e as Error).message}`);
            }
          }}
        />
      </Shell>
    );

  return (
    <Shell
      right={
        <span className="small muted">
          {session.email}{' '}
          <button
            type="button"
            className="link inline"
            onClick={async () => {
              await signOut(session);
              setSession(null);
              setRows([]);
            }}
          >
            Sign out
          </button>
        </span>
      }
    >
      {error && <p className="alert">{error}</p>}
      <Importer
        session={session}
        rows={rows}
        reload={async () => setRows(await loadAllRows(session))}
        expired={() => setSession(null)}
      />
      <Entries
        session={session}
        rows={rows}
        onChanged={(row) => setRows((rs) => rs.map((r) => (r.id === row.id ? row : r)))}
        expired={() => setSession(null)}
      />
    </Shell>
  );
}

function Shell(props: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="page admin">
      <header className="hero admin-head">
        <div>
          <h1>Fellowship Finder admin</h1>
          <p className="small muted">
            <a href="#">Back to Fellowship Finder</a>
          </p>
        </div>
        {props.right}
      </header>
      {props.children}
    </div>
  );
}

function SignIn({ onSignedIn }: { onSignedIn: (s: Session) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <form
      className="panel narrow"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr('');
        try {
          onSignedIn(await signIn(email.trim(), password));
        } catch (ex) {
          setErr((ex as Error).message);
        } finally {
          setBusy(false);
          setPassword('');
        }
      }}
    >
      <h2>Sign in</h2>
      <label className="field">
        <span>Email</span>
        <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="field">
        <span>Password</span>
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {err && <p className="alert">{err}</p>}
      <button className="primary" disabled={busy}>
        {busy ? 'Signing in...' : 'Sign in'}
      </button>
    </form>
  );
}

function Entries(props: {
  session: Session;
  rows: AdminRow[];
  onChanged: (row: AdminRow) => void;
  expired: () => void;
}) {
  const [q, setQ] = useState('');
  const [busyId, setBusyId] = useState('');
  const [last, setLast] = useState<{ row: AdminRow; did: 'Removed' | 'Restored' | 'Saved' } | null>(null);
  const [editId, setEditId] = useState('');
  const [err, setErr] = useState('');

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = props.rows
    .filter((r) => words.every((w) => `${r.name} ${r.sponsor} ${r.id}`.toLowerCase().includes(w)))
    .sort((a, b) => a.name.localeCompare(b.name));
  const live = shown.filter((r) => r.published);
  const removed = shown.filter((r) => !r.published);

  const change = async (row: AdminRow, published: boolean) => {
    if (Date.now() > props.session.expiresAt) {
      props.expired();
      return;
    }
    setBusyId(row.id);
    setErr('');
    setLast(null);
    try {
      await setPublished(props.session, row.id, published);
      const after = { ...row, published };
      props.onChanged(after);
      setLast({ row: after, did: published ? 'Restored' : 'Removed' });
    } catch (e) {
      setErr(`${row.name} was not ${published ? 'restored' : 'removed'}. ${(e as Error).message}`);
    } finally {
      setBusyId('');
    }
  };

  const list = (rows: AdminRow[]) => (
    <ul className="entries">
      {rows.map((r) => (
        <li key={r.id}>
          <div>
            <strong>{r.name}</strong>
            <div className="small muted">{r.sponsor}</div>
          </div>
          <div className="entry-actions">
            <button
              type="button"
              className="entry-btn"
              disabled={busyId !== ''}
              aria-label={`Edit ${r.name}`}
              onClick={() => {
                setLast(null);
                setErr('');
                setEditId(r.id);
              }}
            >
              Edit
            </button>
            <button
              type="button"
              className={r.published ? 'entry-btn remove' : 'entry-btn'}
              disabled={busyId !== ''}
              aria-label={`${r.published ? 'Remove' : 'Restore'} ${r.name}`}
              onClick={() => change(r, !r.published)}
            >
              {r.published ? 'Remove' : 'Restore'}
            </button>
          </div>
        </li>
      ))}
    </ul>
  );

  const editing = props.rows.find((r) => r.id === editId);
  if (editing)
    return (
      <EntryForm
        key={editing.id}
        row={editing}
        onCancel={() => setEditId('')}
        onSave={async (after) => {
          if (Date.now() > props.session.expiresAt) throw new Error('Your session expired. Copy your changes, then sign out and in again.');
          await saveRows(props.session, [after]);
          props.onChanged(after);
          setLast({ row: after, did: 'Saved' });
          setEditId('');
        }}
      />
    );

  return (
    <section className="panel entries-panel">
      <h2>Edit or remove an entry</h2>
      <p className="small">
        Edits show on the site on the next page load. Remove takes an entry off the public site. It moves to Removed below, where you can restore it.
      </p>
      <label className="field">
        <span>Find an entry</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, sponsor or id" />
      </label>
      <div role="status">
        {last && (
          <p className="success entries-msg">
            {last.did} {last.row.name}.{' '}
            {last.did !== 'Saved' && (
              <button type="button" className="link inline" onClick={() => change(last.row, !last.row.published)}>
                Undo
              </button>
            )}
          </p>
        )}
      </div>
      {err && <p className="alert" role="alert">{err}</p>}
      <h3>On the site ({live.length})</h3>
      {live.length ? list(live) : <p className="small muted">{q ? 'Nothing matches.' : 'No entries.'}</p>}
      <h3>Removed ({removed.length})</h3>
      {removed.length ? list(removed) : <p className="small muted">{q ? 'Nothing matches.' : 'No removed entries.'}</p>}
    </section>
  );
}

function Importer(props: { session: Session; rows: AdminRow[]; reload: () => Promise<void>; expired: () => void }) {
  const [fileName, setFileName] = useState('');
  const [csv, setCsv] = useState<string | null>(null);
  // Recomputed when rows change, so removing an entry can't be undone by an
  // import preview that was built before it.
  const plan = useMemo(() => (csv === null ? null : planImport(csv, props.rows)), [csv, props.rows]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const published = props.rows.filter((r) => r.published).length;
  const blocked = plan ? plan.fileErrors.length + plan.rowErrors.length > 0 : true;
  const toSave = plan ? [...plan.added, ...plan.changed.map((c) => c.after)] : [];

  return (
    <div className="admin-grid">
      <section className="panel">
        <h2>Update the list from a CSV</h2>
        <p className="small">
          The database has <strong>{props.rows.length}</strong> opportunities ({published} published). Upload a CSV to
          add new ones or update existing ones, matched by <code>id</code>. Nothing is saved until you review the
          changes and press Save.
        </p>
        <ol className="small steps">
          <li>
            <button type="button" className="link inline" onClick={() => download(`fellowship-finder-${today()}.csv`, rowsToCsv(props.rows))}>
              Download the current list
            </button>{' '}
            (or a{' '}
            <button type="button" className="link inline" onClick={() => download('fellowship-finder-template.csv', templateCsv())}>
              blank template
            </button>
            ).
          </li>
          <li>Edit it in Excel, Numbers or Google Sheets and save as CSV (UTF-8).</li>
          <li>Upload it below, check the preview, then save.</li>
        </ol>
        <label className="upload">
          <span className="primary">Choose CSV file</span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              setMsg(null);
              setFileName(f.name);
              setCsv(await f.text());
            }}
          />
        </label>
        {fileName && <p className="small muted">File: {fileName}</p>}
        <p className="small muted">
          Column names and allowed values: <a href={DOCS} target="_blank" rel="noopener noreferrer">CSV guide</a>.
          Rows you leave out of the file are not touched. To change or remove just one, use the list below.
        </p>
      </section>

      {msg && <p className={msg.kind === 'ok' ? 'success' : 'alert'}>{msg.text}</p>}

      {plan && (
        <section className="panel">
          <h2>Preview</h2>
          {plan.fileErrors.length > 0 && (
            <div className="alert">
              <strong>The file can't be used yet</strong>
              <ul>
                {plan.fileErrors.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          )}
          {plan.fileErrors.length === 0 && (
            <p className="summary">
              <strong>{plan.added.length}</strong> new, <strong>{plan.changed.length}</strong> changed,{' '}
              <strong>{plan.unchanged}</strong> unchanged
              {plan.rowErrors.length > 0 && (
                <>
                  , <strong className="bad">{plan.rowErrors.length}</strong> with errors
                </>
              )}
              .
            </p>
          )}
          {plan.rowErrors.length > 0 && (
            <div className="alert">
              <strong>Fix these rows, then upload the file again. Nothing is saved while any row has an error.</strong>
              <ul>
                {plan.rowErrors.map((r) => (
                  <li key={r.line}>
                    Row {r.line}
                    {r.id ? ` (${r.id})` : ''}: {r.messages.join(' ')}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {plan.added.length > 0 && (
            <>
              <h3>New</h3>
              <ul className="small">
                {plan.added.map((o) => (
                  <li key={o.id}>
                    <strong>{o.name}</strong> <code>{o.id}</code>
                    {!o.published && ' (unpublished)'}
                  </li>
                ))}
              </ul>
            </>
          )}
          {plan.changed.length > 0 && (
            <>
              <h3>Changed</h3>
              <ul className="small">
                {plan.changed.map((c) => (
                  <li key={c.after.id}>
                    <strong>{c.after.name}</strong> <code>{c.after.id}</code>: {c.fields.join(', ')}
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="actions">
            <button
              type="button"
              className="primary"
              disabled={blocked || busy || toSave.length === 0}
              onClick={async () => {
                if (Date.now() > props.session.expiresAt) {
                  props.expired();
                  return;
                }
                setBusy(true);
                setMsg(null);
                try {
                  await saveRows(props.session, toSave);
                  await props.reload();
                  setMsg({
                    kind: 'ok',
                    text: `Saved ${toSave.length} ${toSave.length === 1 ? 'opportunity' : 'opportunities'}. Visitors see the change on their next page load.`,
                  });
                  setCsv(null);
                  setFileName('');
                } catch (e) {
                  setMsg({ kind: 'err', text: `Nothing was saved. The database said: ${(e as Error).message}` });
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? 'Saving...' : toSave.length ? `Save ${toSave.length} change${toSave.length === 1 ? '' : 's'}` : 'No changes to save'}
            </button>
            <button type="button" className="link inline" onClick={() => { setCsv(null); setFileName(''); }}>
              Cancel
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
