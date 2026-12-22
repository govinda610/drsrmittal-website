import { useState } from 'react';
import { call, nice, niceTime, range } from './api';

const SLOTS = ['09:00', '10:00', '11:00', '12:00', '15:00', '16:00', '17:00'];
const defTime = (w: string) => (w === 'afternoon' ? '16:00' : '10:00');

export function RequestCard({ r, done, fail }: { r: any; done: (m: string) => void; fail: (m: string) => void }) {
  const [open, setOpen] = useState<'' | 'confirm' | 'suggest' | 'decline'>('');
  const [time, setTime] = useState(defTime(r.win));
  const [date, setDate] = useState(r.visit_date ?? '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      await call(`desk/request/${r.id}/${open}`, { time, date, note });
      done(`${open === 'confirm' ? 'Confirmed' : open === 'suggest' ? 'Suggestion sent to' : 'Declined'}: ${r.name}`);
    } catch (e: any) { fail(e.message); } finally { setBusy(false); }
  };
  return (
    <article className="dcard sheet">
      <h3>{r.name}, {r.age}</h3>
      <p className="dline">{r.reason}</p>
      <p className="dmeta">{r.first_visit ? 'First visit' : 'Seen before'} · prefers {r.win === 'any' ? 'any time' : r.win} · for {r.visit_date ? nice(r.visit_date) : '?'} · <a href={`tel:${r.phone}`}>{r.phone}</a>{r.email && <> · {r.email}</>}</p>
      <div className="btn3">
        <button className="btn solid huge" onClick={() => setOpen('confirm')} aria-pressed={open === 'confirm'}>Confirm at a time</button>
        <button className="btn line huge" onClick={() => setOpen('suggest')} aria-pressed={open === 'suggest'}>Suggest another time</button>
        <button className="btn red huge" onClick={() => setOpen('decline')} aria-pressed={open === 'decline'}>Decline</button>
      </div>
      {open && (
        <div className="dpanel">
          {open !== 'decline' && <>
            <div className="chips">{SLOTS.map((s) => <button key={s} type="button" className={'btn line chip-t' + (time === s ? ' on' : '')} onClick={() => setTime(s)}>{niceTime(s)}</button>)}</div>
            {open === 'suggest' && <label className="fld"><span>Day</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>}
          </>}
          <label className="fld"><span>Note for the patient (optional)</span><input maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <button className="btn solid huge" disabled={busy} onClick={send}>{busy ? 'Sending…' : open === 'confirm' ? `Confirm ${niceTime(time)}` : open === 'suggest' ? `Suggest ${niceTime(time)}` : 'Send decline'}</button>
        </div>
      )}
    </article>
  );
}

export function InquiryCard({ q, done, fail }: { q: any; done: (m: string) => void; fail: (m: string) => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try { await call(`desk/inquiry/${q.id}/reply`, { text }); done(`Reply sent to ${q.name}`); } catch (e: any) { fail(e.message); } finally { setBusy(false); }
  };
  return (
    <article className="dcard sheet">
      <h3>{q.name}</h3>
      <p className="dline">{q.reason}</p>
      <p className="dmeta"><a href={`tel:${q.phone}`}>{q.phone}</a>{q.email && <> · {q.email}</>}</p>
      <label className="fld"><span>Your reply</span><textarea rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <button className="btn solid huge" disabled={busy || !text.trim()} onClick={send}>{busy ? 'Sending…' : 'Send reply'}</button>
    </article>
  );
}

type Day = { id: number; date: string; cap: number; booked: number };
function DayRow({ d, done, fail }: { d: Day; done: (m: string) => void; fail: (m: string) => void }) {
  const bump = async (delta: number) => {
    try { await call(`desk/day/${d.id}/cap`, { delta }); done(`${nice(d.date)}: places changed to ${Math.max(0, Math.min(20, d.cap + delta))}.`); } catch (e: any) { fail(e.message); }
  };
  return (
    <li className="dayrow">
      <b>{nice(d.date)}</b>
      <span>{d.booked} booked, {Math.max(0, d.cap - d.booked)} left</span>
      <span className="capctl" role="group" aria-label={`Places on ${nice(d.date)}`}>
        <button type="button" className="btn line" aria-label={`Fewer places on ${nice(d.date)}`} disabled={d.cap <= 0} onClick={() => bump(-1)}>−</button>
        <output aria-label="places">{d.cap}</output>
        <button type="button" className="btn line" aria-label={`More places on ${nice(d.date)}`} onClick={() => bump(1)}>+</button>
      </span>
    </li>
  );
}

export function StayCard({ s, done, fail }: { s: any; done: (m: string) => void; fail: (m: string) => void }) {
  const [mode, setMode] = useState<'' | 'postpone' | 'cancel'>('');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [move, setMove] = useState(true);
  const booked = s.days.reduce((n: number, d: Day) => n + d.booked, 0);
  const told = (r: any) => (r.told ? ` ${r.told} patient${r.told > 1 ? 's' : ''} told.` : '');
  const act = async (path: string, body: any, msg: string) => {
    try { const r = await call(`desk/stay/${s.id}/${path}`, body); done(msg + told(r)); setMode(''); } catch (e: any) { fail(e.message); }
  };
  const resize = async (path: 'extend' | 'shorten') => {
    try { const r = await call(`desk/stay/${s.id}/${path}`, { days: 1 }); done(`Stay now ends on ${nice(r.leave)}.` + told(r)); }
    catch (e: any) {
      if (e.status === 409 && path === 'shorten' && confirm(`${e.message} Remove those days and tell the patients?`)) await act('shorten', { days: 1, force: true }, 'Stay made shorter.');
      else fail(e.message);
    }
  };
  return (
    <article className="dcard sheet">
      <h3>{range(s.arrive, s.leave)} <span className={'pill ' + s.status}>{s.status}</span></h3>
      <p className="dmeta">{s.days.length} day{s.days.length === 1 ? '' : 's'} · {booked} patient{booked === 1 ? '' : 's'} booked{s.original_arrive && s.original_arrive !== s.arrive ? ` · moved from ${nice(s.original_arrive)}` : ''}</p>
      <ul className="daylist">{s.days.map((d: Day) => <DayRow key={d.id} d={d} done={done} fail={fail} />)}</ul>
      <div className="btn3">
        <button className="btn line huge" onClick={() => resize('extend')}>Stay 1 day longer</button>
        <button className="btn line huge" onClick={() => resize('shorten')} disabled={s.days.length < 2}>Stay 1 day shorter</button>
        {s.status !== 'confirmed' && <button className="btn solid huge" onClick={() => act('confirm', {}, 'Stay confirmed.')}>Mark confirmed</button>}
        <button className="btn line huge" onClick={() => setMode('postpone')}>Postpone the stay</button>
        <button className="btn red huge" onClick={() => setMode('cancel')}>Cancel the stay</button>
      </div>
      {mode && (
        <div className="dpanel">
          {mode === 'postpone' && <>
            <label className="fld"><span>New first day (leave empty if not fixed yet)</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
            {date && booked > 0 && <div className="chips" role="radiogroup" aria-label="What to do with the requests">
              <button type="button" role="radio" aria-checked={move} className={'btn line chip-t' + (move ? ' on' : '')} onClick={() => setMove(true)}>Move their requests to the same days of the new stay</button>
              <button type="button" role="radio" aria-checked={!move} className={'btn line chip-t' + (!move ? ' on' : '')} onClick={() => setMove(false)}>Close their requests; they ask again</button>
            </div>}
          </>}
          <label className="fld"><span>Message to patients (optional)</span><input maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <button className="btn solid huge" onClick={() => act(mode, mode === 'postpone' ? { newArrive: date, note, moveRequests: move } : { note }, mode === 'postpone' ? 'Postponed.' : 'Cancelled.')}>
            {mode === 'postpone' ? 'Postpone' : 'Cancel the stay'} and tell {booked} patient{booked === 1 ? '' : 's'}</button>
        </div>
      )}
    </article>
  );
}
