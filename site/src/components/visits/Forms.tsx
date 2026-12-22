import { useState, type FormEvent, type ReactNode } from 'react';
import { call, nice, saveCode } from './api';
import type { Visit } from './Calendar';
import { CodeActions } from './YourRequest';

function Field({ label, hint, children, group }: { label: string; hint?: string; children: ReactNode; group?: boolean }) {
  // Buttons inside a <label> would take the whole label text as their name, so choice groups use a div.
  if (group) return <div className="fld" role="group" aria-label={label}><span>{label}</span>{children}</div>;
  return <label className="fld"><span>{label}</span>{hint && <small>{hint}</small>}{children}</label>;
}
function Choice({ name, value, set, options }: { name: string; value: string; set: (v: string) => void; options: [string, string][] }) {
  return (
    <div className="choice" role="radiogroup" aria-label={name}>
      {options.map(([v, label]) => <button key={v} type="button" role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => set(v)}>{label}</button>)}
    </div>
  );
}

export function Done({ code, children }: { code: string; children: ReactNode }) {
  return (
    <div className="done sheet" role="status" aria-live="polite">
      <p className="kicker">Your reference code</p>
      <p className="bigcode">{code}</p>
      <p>This request is saved on this phone. When you open this website again, it will be shown here. You can also copy the code, or send it to your own WhatsApp to keep it.</p>
      <CodeActions code={code} />
      {children}
      <p><a className="btn line big" href={`/visits/status/?code=${code.replace('-', '')}`}>See my request</a></p>
    </div>
  );
}

function useSubmit<T>(path: string, build: () => any, after: (r: T) => void) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { const r = await call(path, build()); if (r.code) saveCode(r.code); after(r); } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return { busy, err, submit };
}

export function SlotForm({ visit, onBooked }: { visit: Visit; onBooked: () => void }) {
  const [f, setF] = useState({ name: '', phone: '', email: '', age: '', reason: '', first: 'no', window: 'any', website: '' });
  const [done, setDone] = useState<any>(null);
  const up = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const { busy, err, submit } = useSubmit('request', () => ({ ...f, first: f.first === 'yes', visitId: visit.id }), (r) => { setDone(r); onBooked(); });
  if (done) return <Done code={done.code}><p><b>What happens next:</b> Dr. Mittal (or his family) will look at your request and confirm a time for {nice(done.visitDate)}. You will get a message on the phone number you gave. The address is sent only after he confirms.</p>{done.visitStatus !== 'confirmed' && <p>This visit is not confirmed yet. If it changes, we will tell you.</p>}</Done>;
  return (
    <form className="form sheet" onSubmit={submit}>
      <div className="row2">
        <Field label="Your name"><input required maxLength={80} autoComplete="name" value={f.name} onChange={up('name')} /></Field>
        <Field label="Age"><input required inputMode="numeric" maxLength={3} value={f.age} onChange={up('age')} /></Field>
      </div>
      <Field label="Phone or WhatsApp number" hint="Only Dr. Mittal's family will see this."><input required type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={f.phone} onChange={up('phone')} /></Field>
      <Field label="Email (optional)" hint="If you give it, we also send you our messages by email."><input type="email" inputMode="email" autoComplete="email" maxLength={120} value={f.email} onChange={up('email')} /></Field>
      <Field label="Reason, in one line"><input required maxLength={200} value={f.reason} onChange={up('reason')} /></Field>
      <Field group label="Have you seen Dr. Mittal before?"><Choice name="First visit" value={f.first} set={(v) => setF({ ...f, first: v })} options={[['no', 'Yes, I have'], ['yes', 'No, first time']]} /></Field>
      <Field group label="Which time suits you?"><Choice name="Time" value={f.window} set={(v) => setF({ ...f, window: v })} options={[['morning', 'Morning'], ['afternoon', 'Afternoon'], ['any', 'Any time']]} /></Field>
      <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={up('website')} />
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn solid big" disabled={busy}>{busy ? 'Sending…' : 'Send my request'}</button>
    </form>
  );
}

export function InquiryForm() {
  const [f, setF] = useState({ name: '', phone: '', email: '', message: '', website: '' });
  const [done, setDone] = useState<any>(null);
  const up = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const { busy, err, submit } = useSubmit('inquiry', () => f, setDone);
  if (done) return <Done code={done.code}><p>Dr. Mittal's family will reply on your phone number.</p></Done>;
  return (
    <form className="form sheet" onSubmit={submit}>
      <Field label="Your name"><input required maxLength={80} autoComplete="name" value={f.name} onChange={up('name')} /></Field>
      <Field label="Phone or WhatsApp number" hint="Only Dr. Mittal's family will see this."><input required type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={f.phone} onChange={up('phone')} /></Field>
      <Field label="Email (optional)" hint="If you give it, we also send you our messages by email."><input type="email" inputMode="email" autoComplete="email" maxLength={120} value={f.email} onChange={up('email')} /></Field>
      <Field label="Your question"><textarea required rows={4} maxLength={500} value={f.message} onChange={up('message')} /></Field>
      <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={up('website')} />
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn solid big" disabled={busy}>{busy ? 'Sending…' : 'Send my question'}</button>
    </form>
  );
}

export function NotifyForm() {
  const [f, setF] = useState({ name: '', phone: '', email: '', website: '' });
  const [done, setDone] = useState<any>(null);
  const up = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const { busy, err, submit } = useSubmit('notify-me', () => f, setDone);
  if (done) return <div className="form sheet done-plain" role="status"><p className="big-ok">Thank you, {f.name.split(' ')[0] || 'we have your number'}.</p><p>When Dr. Mittal plans his next Ajmer visit, we will send you a message{f.email ? ' and an email' : ''}. There is nothing else you need to do.</p></div>;
  return (
    <form className="form sheet" onSubmit={submit}>
      <Field label="Your name"><input required maxLength={80} autoComplete="name" value={f.name} onChange={up('name')} /></Field>
      <Field label="Phone or WhatsApp number"><input required type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={f.phone} onChange={up('phone')} /></Field>
      <Field label="Email (optional)" hint="If you give it, we also send you our messages by email."><input type="email" inputMode="email" autoComplete="email" maxLength={120} value={f.email} onChange={up('email')} /></Field>
      <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={up('website')} />
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn solid big" disabled={busy}>{busy ? 'Sending…' : 'Tell me when he is in Ajmer'}</button>
    </form>
  );
}
