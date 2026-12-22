import { useCallback, useEffect, useState } from 'react';
import Calendar, { type Visit } from './Calendar';
import { InquiryForm, NotifyForm, SlotForm } from './Forms';
import { YourRequests } from './YourRequest';
import { call, daysBetween, loadMine, nice, range } from './api';

interface Stay { id: number; arrive: string; leave: string; status: string; original_arrive: string | null }
interface Pub { today: string; stays: Stay[]; visits: Visit[]; jaipur: { place: string; bookVia: string; hours: string | null; hospitalPhone: string; hospitalAddress: string } }
const places = (n: number) => `${n} place${n === 1 ? '' : 's'} left`;
const unsure = (s: Stay) => s.status === 'postponed' && s.original_arrive === s.arrive;

function Headline({ p }: { p: Pub }) {
  const stay = p.stays[0];
  if (!stay) return <><p className="status-line">In Jaipur. No Ajmer visit is planned yet.</p><p className="status-sub">He consults at Saket Hospital, Jaipur. Use "Tell me when he is next in Ajmer" below.</p></>;
  const here = stay.arrive <= p.today && stay.leave >= p.today && !unsure(stay);
  if (here) return <><p className="status-line">In Ajmer now, until <span className="when">{nice(stay.leave)}</span>.</p><p className="status-sub">{stay.status === 'confirmed' ? 'Confirmed.' : 'Not yet confirmed.'}</p></>;
  const n = daysBetween(p.today, stay.arrive);
  const state = stay.status === 'confirmed' ? 'confirmed' : stay.status === 'postponed' ? (unsure(stay) ? 'postponed, new date not fixed yet' : `postponed from ${nice(stay.original_arrive!)}`) : 'planned, not yet confirmed';
  return (
    <>
      <p className="status-line">In Jaipur. Next in Ajmer: <span className="when">{unsure(stay) ? 'date to be fixed' : range(stay.arrive, stay.leave)}</span> <span className={'pill ' + stay.status}>{state}</span></p>
      <p className="status-sub">{unsure(stay) ? '' : n === 1 ? 'He arrives tomorrow. ' : `He arrives in ${n} days. `}Until then he consults at Saket Hospital, Jaipur.</p>
    </>
  );
}

function AskTime({ p, picked, booked, onPick, onBooked }: { p: Pub; picked: Visit | null; booked: number | null; onPick: (v: Visit) => void; onBooked: (id: number) => void }) {
  const onHold = (v: Visit) => v.status === 'postponed' && v.original_date === v.date; // postponed, new date not fixed
  const open = p.visits.filter((v) => v.left > 0 && !onHold(v));
  const next = open[0];
  const stay = picked && p.stays.find((s) => s.id === picked.stay_id);
  const dayBtn = (v: Visit, i = 0) => <button key={v.id} type="button" className={'btn big ' + (i ? 'line' : 'solid')} onClick={() => onPick(v)}>{nice(v.date)} · {places(v.left)}</button>;
  const nextBtn = next && dayBtn(next);
  return (
    <section className="ask-time sheet" aria-labelledby="slot-h">
      <h2 id="slot-h">Ask for a time</h2>
      {!picked && (
        <>
          <p className="lead">Tap a marked day on the calendar. Dr. Mittal's family will look at your request and choose a time. You will get a message on your phone.</p>
          {next ? <><p className="hint"><b>Next days with places:</b></p><div className="nextdays">{open.slice(0, 3).map(dayBtn)}</div></> : <p className="hint">No day is open for requests right now. Please use "Tell me when he is next in Ajmer" below.</p>}
          <ol className="steps">
            <li>Choose a day on the calendar and fill in a short form.</li>
            <li>Dr. Mittal's family looks at it and chooses a time for you.</li>
            <li>You get a message with the time. The address is sent only after he confirms.</li>
          </ol>
        </>
      )}
      {picked && (
        <>
          <p className="pick-day">{nice(picked.date)}</p>
          <p className="pick-sub">{stay && `Day ${daysBetween(stay.arrive, picked.date) + 1} of his stay, ${range(stay.arrive, stay.leave)}. `}{booked === picked.id ? <b>Your request has been sent.</b> : <b>{picked.left > 0 ? places(picked.left) : 'This day is full'}.</b>}</p>
          {picked.left > 0 || booked === picked.id
            ? <SlotForm key={picked.id} visit={picked} onBooked={() => onBooked(picked.id)} />
            : <>{next ? <><p className="hint">Please choose another day:</p>{nextBtn}</> : <p className="hint">No other day is open right now.</p>}</>}
        </>
      )}
    </section>
  );
}

export default function VisitsApp() {
  const [p, setP] = useState<Pub | null>(null);
  const [err, setErr] = useState('');
  const [pickedId, setPickedId] = useState<number | null>(null);
  const [booked, setBooked] = useState<number | null>(null);
  const [mine, setMine] = useState<any[]>([]);
  const [mode, setMode] = useState<'inquiry' | 'notify'>('inquiry');
  const refresh = useCallback(() => call('public').then(setP).catch((e) => setErr(e.message)), []);
  useEffect(() => { refresh(); loadMine().then(setMine); }, [refresh]);
  if (err) return <p className="err" role="alert">{err} <button className="btn line" onClick={() => location.reload()}>Try again</button></p>;
  if (!p) return <p className="status-line">Loading…</p>;
  const picked = p.visits.find((v) => v.id === pickedId) ?? null;
  const pick = (v: Visit) => {
    setPickedId(v.id);
    setTimeout(() => document.getElementById('slot-h')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  const jp = p.jaipur;
  return (
    <>
      <div className="v-cols">
        <div className="v-left">
          <section className="status sheet" aria-live="polite"><Headline p={p} /></section>
          <YourRequests list={mine} />
          <section className="v-sec" aria-labelledby="cal-h">
            <h2 id="cal-h">Dr. Mittal's days in Ajmer</h2>
            {p.visits.length ? <><p className="hint">Tap a marked day to ask for a time.</p><Calendar today={p.today} visits={p.visits} picked={pickedId} onPick={pick} /></> : <p className="hint">No Ajmer days are planned yet.</p>}
          </section>
        </div>
        <aside className={'v-right' + (picked ? ' open' : '')}><AskTime p={p} picked={picked} booked={booked} onPick={pick} onBooked={(id) => { setBooked(id); refresh(); loadMine().then(setMine); }} /></aside>
      </div>
      <div className="v-cols below">
        <section className="v-sec" id="ask" aria-labelledby="ask-h">
          <h2 id="ask-h">Ask Dr. Mittal</h2>
          <div className="tabs" role="tablist">
            {([['inquiry', 'Ask a question'], ['notify', 'Tell me when he is next in Ajmer']] as const).map(([k, l]) =>
              <button key={k} role="tab" aria-selected={mode === k} className={mode === k ? 'on' : ''} onClick={() => setMode(k)}>{l}</button>)}
          </div>
          {mode === 'inquiry' ? <InquiryForm /> : <NotifyForm />}
          <p className="hint">Please do not phone him to ask. He will reply on the number you give here.</p>
        </section>
        <div>
          <section className="v-sec" aria-labelledby="chk-h">
            <h2 id="chk-h">Check my request</h2>
            <p className="hint">{mine.length ? 'Your requests from this phone are shown at the top of this page.' : 'After you ask for a time, your request is saved on this phone and shown at the top of this page.'}</p>
            <a className="btn solid big" href="/visits/status/">I have a code</a>
          </section>
          <section className="v-sec jaipur sheet">
            <h2>In Jaipur</h2>
            <p>Dr. Mittal consults at <b>{jp.place}</b>. To see him there, please book through {jp.bookVia}.</p>
            {jp.hours
              ? <p>Hours: {jp.hours}. Please check with the hospital before you go.</p>
              : <p>The hospital does not publish his clinic days and times. Please check with the hospital before you go.</p>}
            <p className="jp-contact">Hospital phone: <a href={`tel:${jp.hospitalPhone.replace(/[^0-9+]/g, '')}`}>{jp.hospitalPhone}</a><br />{jp.hospitalAddress}</p>
          </section>
        </div>
      </div>
    </>
  );
}
