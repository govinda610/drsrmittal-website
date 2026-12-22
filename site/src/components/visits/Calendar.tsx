import { useState } from 'react';
import { MONTH_FULL, nice, STATUS_WORD } from './api';

export interface Visit { id: number; date: string; status: string; original_date: string | null; note: string; stay_id: number; left: number }
const pad = (n: number) => String(n).padStart(2, '0');

/** Month grid. Only Ajmer days are buttons. Status is shown by a symbol and a word, never by colour alone. */
export default function Calendar({ today, visits, picked, onPick }: { today: string; visits: Visit[]; picked: number | null; onPick: (v: Visit) => void }) {
  const start = visits[0]?.date ?? today;
  const [ym, setYm] = useState<[number, number]>([Number(start.slice(0, 4)), Number(start.slice(5, 7)) - 1]);
  const [y, m] = ym;
  const first = new Date(Date.UTC(y, m, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const byDate = new Map(visits.map((v) => [v.date, v]));
  const go = (d: number) => setYm(([yy, mm]) => { const t = mm + d; return [yy + Math.floor(t / 12), ((t % 12) + 12) % 12]; });
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  return (
    <div className="cal" role="group" aria-label={`Calendar, ${MONTH_FULL[m]} ${y}`}>
      <div className="cal-head">
        <button type="button" className="btn line" onClick={() => go(-1)} aria-label="Previous month">‹</button>
        <h3>{MONTH_FULL[m]} {y}</h3>
        <button type="button" className="btn line" onClick={() => go(1)} aria-label="Next month">›</button>
      </div>
      <div className="cal-grid" role="grid">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} className="cal-dow" aria-hidden="true">{d}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={i} />;
          const iso = `${y}-${pad(m + 1)}-${pad(d)}`, v = byDate.get(iso);
          if (!v) return <span key={i} className={'cal-day' + (iso === today ? ' now' : '')} aria-hidden="true">{d}</span>;
          const full = v.left <= 0;
          const label = `${nice(iso)}, Dr. Mittal in Ajmer, ${STATUS_WORD[v.status]}, ${full ? 'full' : `${v.left} place${v.left === 1 ? '' : 's'} left`}`;
          if (full) return <span key={i} className={`cal-day visit full ${v.status}`} role="img" aria-label={label}><b>{d}</b><i aria-hidden="true">full</i></span>;
          if (v.status === 'postponed' && v.original_date === v.date) return <span key={i} className="cal-day visit full postponed" role="img" aria-label={`${nice(iso)}, postponed, new date not fixed yet`}><b>{d}</b><i aria-hidden="true">on hold</i></span>;
          return (
            <button key={i} type="button" className={`cal-day visit ${v.status}` + (picked === v.id ? ' picked' : '')} aria-pressed={picked === v.id}
              aria-label={label} onClick={() => onPick(v)}>
              <b>{d}</b><i aria-hidden="true">{v.left} left</i>
            </button>
          );
        })}
      </div>
      <p className="cal-key"><span className="k k-c" /> confirmed <span className="k k-p" /> planned, not yet confirmed <span className="k k-x" /> postponed<br />Each day shows how many places are left.</p>
    </div>
  );
}
