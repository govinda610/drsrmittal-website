import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { call, nice, niceTime } from './api';
import { InquiryCard, RequestCard, StayCard } from './DeskCards';

function Agenda({ title, rows }: { title: string; rows: any[] }) {
  return (
    <section className="v-sec"><h2>{title}</h2>
      {rows.length === 0 ? <p className="dline">No patients booked.</p> : (
        <ol className="agenda">{rows.map((r) => <li key={r.id} className="sheet"><b>{niceTime(r.slot_time)}</b> <span>{r.name}, {r.age}</span> <small>{r.reason}</small></li>)}</ol>)}
    </section>
  );
}

export default function DeskApp() {
  const [s, setS] = useState<any>(null);
  const [needLogin, setNeedLogin] = useState(false);
  const [pass, setPass] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [arrive, setArrive] = useState('');
  const [leave, setLeave] = useState('');
  const load = useCallback(async () => {
    try {
      if (!(await call('desk/me')).authed) { setNeedLogin(true); return; }
      setS(await call('desk/state')); setNeedLogin(false);
    } catch (e: any) { if (e.status === 401) setNeedLogin(true); else setErr(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const done = (m: string) => { setMsg(m); setErr(''); load(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const fail = (m: string) => { setErr(m); setMsg(''); };
  const login = async (e: FormEvent) => {
    e.preventDefault();
    try { await call('desk/login', { passcode: pass }); setPass(''); setErr(''); await load(); } catch (x: any) { setErr(x.message); }
  };
  if (needLogin) return (
    <form className="form sheet desk" onSubmit={login}>
      <label className="fld"><span>Passcode</span><input type="password" required autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} /></label>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn solid huge">Open my desk</button>
    </form>
  );
  if (!s) return <p className="status-line">{err || 'Loading…'}</p>;
  const addStay = async (e: FormEvent) => {
    e.preventDefault();
    try { const r = await call('desk/stay', { arrive, leave }); setArrive(''); setLeave(''); done(`Stay added.${r.told ? ` ${r.told} people told.` : ''}`); } catch (x: any) { fail(x.message); }
  };
  const remind = async () => { try { const r = await call('desk/remind', {}); done(`Reminders sent for ${nice(r.target)}: ${r.patients} patient${r.patients === 1 ? '' : 's'}${r.agenda ? ', agenda sent to you' : ''}.`); } catch (x: any) { fail(x.message); } };
  return (
    <div className="desk">
      <p className="dtoday">Today is {nice(s.today)}</p>
      {msg && <p className="done sheet" role="status">{msg}</p>}
      {err && <p className="err" role="alert">{err}</p>}
      <Agenda title="Today in Ajmer" rows={s.agenda} />
      <Agenda title="Tomorrow" rows={s.tomorrow} />
      <section className="v-sec"><h2>Waiting for your answer ({s.pending.length})</h2>
        {s.pending.length === 0 && <p className="dline">Nothing waiting.</p>}
        {s.pending.map((r: any) => <RequestCard key={r.id} r={r} done={done} fail={fail} />)}
      </section>
      <section className="v-sec"><h2>Questions ({s.inquiries.length})</h2>
        {s.inquiries.length === 0 && <p className="dline">No questions.</p>}
        {s.inquiries.map((q: any) => <InquiryCard key={q.id} q={q} done={done} fail={fail} />)}
      </section>
      <section className="v-sec"><h2>My Ajmer stays</h2>
        {s.stays.map((st: any) => <StayCard key={st.id + st.arrive + st.leave + st.status} s={st} done={done} fail={fail} />)}
        <form className="dcard sheet" onSubmit={addStay}>
          <h3>Add a stay</h3>
          <label className="fld"><span>First day in Ajmer</span><input type="date" required min={s.today} value={arrive} onChange={(e) => { setArrive(e.target.value); if (!leave || leave < e.target.value) setLeave(e.target.value); }} /></label>
          <label className="fld"><span>Last day in Ajmer</span><input type="date" required min={arrive || s.today} value={leave} onChange={(e) => setLeave(e.target.value)} /></label>
          <button className="btn solid huge">Add this stay</button>
          <p className="hint">The days get places automatically: 6 on the first days, fewer later. You can change any day with + and −.</p>
        </form>
      </section>
      {(s.waiting.length > 0 || s.notifyList.length > 0) && <section className="v-sec"><h2>For information</h2>
        {s.waiting.length > 0 && <p className="dline">Waiting for patient to answer your suggestion: {s.waiting.map((w: any) => w.name).join(', ')}.</p>}
        {s.notifyList.length > 0 && <p className="dline">{s.notifyList.length} people want to hear about his next Ajmer visit.</p>}
      </section>}
      <section className="v-sec"><button className="btn line huge" onClick={remind}>Send tomorrow's reminders now</button>
        <p className="hint">Sends your agenda for tomorrow, and a reminder to each confirmed patient.</p></section>
      <p><button className="btn line" onClick={async () => { await call('desk/logout', {}); location.reload(); }}>Log out</button></p>
    </div>
  );
}
