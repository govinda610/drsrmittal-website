import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { call, loadMine, rawCode, saveCode } from './api';
import { RequestCard } from './YourRequest';

/** Shows every request remembered on this phone, with no typing. A code can also be typed, or arrive as ?code=K7P4QX. */
export default function StatusApp() {
  const [list, setList] = useState<any[] | null>(null);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const reload = useCallback(async () => setList(await loadMine()), []);
  const add = useCallback(async (c: string) => {
    setBusy(true); setErr('');
    try { await call('status', { code: c }); saveCode(c); setCode(''); }
    catch (x: any) { setErr(x.message); }
    finally { setBusy(false); await reload(); }
  }, [reload]);
  useEffect(() => {
    const fromLink = rawCode(new URLSearchParams(location.search).get('code') ?? '');
    if (fromLink.length === 6) add(fromLink); else reload();
  }, [add, reload]);
  const submit = (e: FormEvent) => { e.preventDefault(); add(rawCode(code)); };
  return (
    <div className="v-cols">
      <div className="v-left">
        {list === null && <p className="status-line">Looking…</p>}
        {list?.length === 0 && <section className="sheet result"><p className="big-state">No request is saved on this phone yet.</p><p className="note">If you have a code, type it on the right. Or <a href="/visits/">ask for a time</a>.</p></section>}
        {list?.map((r) => <RequestCard key={r.code} r={r} reload={reload} />)}
      </div>
      <aside className="v-right">
        <form className="form sheet" onSubmit={submit}>
          <h2>Have a code?</h2>
          <label className="fld"><span>Your reference code</span><small>6 letters and numbers, like K7P-4QX</small>
            <input required maxLength={8} autoCapitalize="characters" autoComplete="off" placeholder="K7P-4QX" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} /></label>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn solid big" disabled={busy || rawCode(code).length < 6}>{busy ? 'Looking…' : 'Check my request'}</button>
        </form>
      </aside>
    </div>
  );
}
