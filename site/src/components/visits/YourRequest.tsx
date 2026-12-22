import { useState } from 'react';
import { call, nice, niceTime, prettyCode, rawCode, shareText, whatsappHref } from './api';

/** Copy the code + link, or send it to your own WhatsApp chat. */
export function CodeActions({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(shareText(code)); }
    catch { const t = document.createElement('textarea'); t.value = shareText(code); document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
    setCopied(true); setTimeout(() => setCopied(false), 2500);
  };
  return (
    <div className="codeact">
      <button type="button" className="btn line big" onClick={copy}>{copied ? 'Copied ✓' : 'Copy'}</button>
      <a className="btn line big" href={whatsappHref(code)} target="_blank" rel="noopener">Share to WhatsApp</a>
      <span className="sr-only" role="status">{copied ? 'Copied to the clipboard' : ''}</span>
    </div>
  );
}

export function oneLine(r: any): string {
  const when = r.slot_date ? `${nice(r.slot_date)} at ${niceTime(r.slot_time)}` : '';
  if (r.kind === 'inquiry') return r.status === 'answered' ? 'Dr. Mittal has replied to your question.' : 'Your question was received. A reply will come.';
  if (r.kind === 'notify') return 'You are on the list for his next Ajmer visit.';
  switch (r.status) {
    case 'requested': return `Requested${r.visit_date ? ' for ' + nice(r.visit_date) : ''}. Waiting for Dr. Mittal to choose a time.`;
    case 'confirmed': return `Confirmed: ${when}.`;
    case 'suggested': return `Dr. Mittal suggests ${when}. Please answer.`;
    case 'declined': return 'Dr. Mittal cannot see you on this visit.';
    default: return 'This request was cancelled.';
  }
}

export function Words({ r }: { r: any }) {
  const when = r.slot_date ? `${nice(r.slot_date)} at ${niceTime(r.slot_time)}` : '';
  const note = r.doctor_note ? <p className="note">Dr. Mittal says: "{r.doctor_note}"</p> : null;
  if (r.kind === 'inquiry') return r.status === 'answered' ? <><p className="big-state ok">Dr. Mittal has replied.</p><p className="note">"{r.doctor_note}"</p></> : <p className="big-state">Your question has been received. A reply will come on your phone.</p>;
  if (r.kind === 'notify') return <p className="big-state">You are on the list. We will message you when he plans his next Ajmer visit.</p>;
  const moved = r.visit_status === 'postponed' && r.visit_original ? <p className="note">The visit on {nice(r.visit_original)} was postponed{r.visit_original !== r.visit_date ? ` to ${nice(r.visit_date)}` : '. The new date is not fixed yet'}. Please do not travel until you are told.</p> : null;
  switch (r.status) {
    case 'requested': return <><p className="big-state">Requested. Waiting for Dr. Mittal to choose a time on {r.visit_date ? nice(r.visit_date) : 'his visit'}.</p>{moved}</>;
    case 'confirmed': return <><p className="big-state ok">Confirmed: {when}.</p><p className="note">{r.addressNote}</p>{note}{moved}</>;
    case 'declined': return <><p className="big-state no">Dr. Mittal cannot see you on this visit.</p>{note}</>;
    case 'withdrawn': return <p className="big-state">This request was cancelled.</p>;
    default: return null;
  }
}

/** The full card: words, accept/decline/cancel buttons, copy and WhatsApp. */
export function RequestCard({ r, reload }: { r: any; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const code = rawCode(r.code);
  const act = async (action: string) => {
    setBusy(true); setErr('');
    try { const d = await call('respond', { code, action }); setMsg(d.message); reload(); } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <section className="result sheet" aria-live="polite">
      <p className="kicker">Your request · Hello {r.name} · Code {prettyCode(code)}</p>
      {msg && <p className="done" role="status">{msg}</p>}
      <Words r={r} />
      {r.status === 'suggested' && <>
        <p className="big-state">Dr. Mittal suggests another time: <b>{nice(r.slot_date)} at {niceTime(r.slot_time)}</b>.</p>
        {r.doctor_note && <p className="note">"{r.doctor_note}"</p>}
        <div className="btnrow"><button className="btn solid big" disabled={busy} onClick={() => act('accept')}>Accept this time</button><button className="btn line big" disabled={busy} onClick={() => act('decline')}>I cannot come then</button></div></>}
      {err && <p className="err" role="alert">{err}</p>}
      <CodeActions code={code} />
      {['requested', 'confirmed'].includes(r.status) && r.kind === 'slot' && <p><button className="btn line" disabled={busy} onClick={() => confirm('Cancel this request?') && act('cancel')}>Cancel my request</button></p>}
    </section>
  );
}

/** Small version for the Visits page. */
export function YourRequests({ list }: { list: any[] }) {
  if (!list.length) return null;
  return (
    <section className="mine sheet" aria-labelledby="mine-h">
      <h2 id="mine-h">Your request</h2>
      {list.slice(0, 3).map((r) => (
        <div key={r.code} className="mine-row">
          <p className="mine-line">{oneLine(r)}</p>
          <p className="mine-meta">Code <b>{prettyCode(r.code)}</b> · <a href={`/visits/status/?code=${rawCode(r.code)}`}>See details</a></p>
        </div>
      ))}
    </section>
  );
}
