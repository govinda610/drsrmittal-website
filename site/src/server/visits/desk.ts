import { CONFIG, capForDay } from './config.ts';
import { ACTIVE, notify, todayOf, type Ctx } from './core.ts';
import { link } from './public.ts';
import { addDays, fail, isDate, isTime, niceDate, niceTime, showCode, text } from './util.ts';

const COLS = 'r.id, r.code, r.kind, r.visit_id, r.name, r.phone, r.email, r.age, r.reason, r.first_visit, r.win, r.status, r.slot_date, r.slot_time, r.doctor_note, r.created_at, v.date AS visit_date, v.status AS visit_status';
const FROM = 'FROM requests r LEFT JOIN visits v ON v.id = r.visit_id';
const show = (rows: any[]) => rows.map((r) => ({ ...r, code: showCode(r.code) }));
const days = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
const BOOKED = `(SELECT COUNT(*) FROM requests r WHERE r.visit_id = v.id AND r.kind = 'slot' AND r.status IN ${ACTIVE})`;

export async function deskState(c: Ctx) {
  const t = todayOf(c);
  const q = (where: string, p: any[] = []) => c.db.all(`SELECT ${COLS} ${FROM} WHERE ${where}`, p).then(show);
  const stays = await c.db.all<any>("SELECT * FROM stays WHERE leave >= ? AND status != 'cancelled' ORDER BY arrive", [addDays(t, -7)]);
  for (const s of stays)
    s.days = await c.db.all(`SELECT v.id, v.date, v.cap, ${BOOKED} AS booked FROM visits v WHERE v.stay_id = ? AND v.status != 'cancelled' ORDER BY v.date`, [s.id]);
  return {
    today: t,
    agenda: await q("r.kind = 'slot' AND r.status = 'confirmed' AND r.slot_date = ? ORDER BY r.slot_time", [t]),
    tomorrow: await q("r.kind = 'slot' AND r.status = 'confirmed' AND r.slot_date = ? ORDER BY r.slot_time", [addDays(t, 1)]),
    pending: await q("r.kind = 'slot' AND r.status = 'requested' AND (v.date IS NULL OR v.date >= ?) ORDER BY v.date, r.created_at", [t]),
    waiting: await q("r.kind = 'slot' AND r.status = 'suggested' ORDER BY r.created_at"),
    inquiries: await q("r.kind = 'inquiry' AND r.status = 'requested' ORDER BY r.created_at"),
    notifyList: await q("r.kind = 'notify' AND r.status = 'requested' ORDER BY r.created_at"),
    stays,
    config: CONFIG,
  };
}

async function load(c: Ctx, id: number, kind: string) {
  const r = await c.db.first<any>(`SELECT ${COLS} ${FROM} WHERE r.id = ? AND r.kind = ?`, [id, kind]);
  return r ?? fail(404, 'Not found.');
}
const set = (c: Ctx, id: number, status: string, date: string | null, time: string | null, note: string) =>
  c.db.run("UPDATE requests SET status = ?, slot_date = ?, slot_time = ?, doctor_note = ?, updated_at = datetime('now') WHERE id = ?", [status, date, time, note, id]);
const toPatient = (c: Ctx, r: any, kind: string, body: string) =>
  notify(c, { to: 'patient', name: r.name, phone: r.phone, email: r.email || undefined, kind, requestId: r.id, text: body });
const code6 = (r: any) => String(r.code).replace('-', '');
const tail = (r: any, note: string) => (note ? ` Dr. Mittal says: "${note}"` : '') + ` See your request any time: ${link(code6(r))} (code ${showCode(code6(r))}).`;

export async function confirmRequest(c: Ctx, id: number, b: any) {
  const r = await load(c, id, 'slot');
  const date = b.date ? isDate(b.date) : r.visit_date ?? fail(400, 'No date.');
  const time = isTime(b.time), note = text(b.note, 300, 'note', false);
  await set(c, id, 'confirmed', date, time, note);
  await toPatient(c, r, 'confirmed', `Good news: Dr. Mittal has confirmed your visit in Ajmer on ${niceDate(date)} at ${niceTime(time)}. ${CONFIG.ajmer.addressNote}${tail(r, note)}`);
  return { ok: true };
}
export async function suggestRequest(c: Ctx, id: number, b: any) {
  const r = await load(c, id, 'slot');
  const date = b.date ? isDate(b.date) : r.visit_date ?? fail(400, 'No date.');
  const time = isTime(b.time), note = text(b.note, 300, 'note', false);
  await set(c, id, 'suggested', date, time, note);
  await toPatient(c, r, 'suggested', `Dr. Mittal can see you on ${niceDate(date)} at ${niceTime(time)} instead. Please open the link below and press Accept, or tell us if it does not suit you.${tail(r, note)}`);
  return { ok: true };
}
export async function declineRequest(c: Ctx, id: number, b: any) {
  const r = await load(c, id, 'slot');
  const note = text(b.note, 300, 'note', false);
  await set(c, id, 'declined', null, null, note);
  await toPatient(c, r, 'declined', `We are sorry. Dr. Mittal cannot see you on this visit. You are welcome to ask for another day.${tail(r, note)}`);
  return { ok: true };
}
export async function replyInquiry(c: Ctx, id: number, b: any) {
  const r = await load(c, id, 'inquiry');
  const reply = text(b.text, 500, 'reply');
  await set(c, id, 'answered', null, null, reply);
  await toPatient(c, r, 'reply', `Dr. Mittal's reply to your question: ${reply}  (Your code: ${showCode(code6(r))}, ${link(code6(r))})`);
  return { ok: true };
}

// ---------- Stays: arrive to leave, one row per day in `visits` ----------
async function loadStay(c: Ctx, id: number) {
  const s = await c.db.first<any>('SELECT * FROM stays WHERE id = ?', [id]);
  return !s || s.status === 'cancelled' ? fail(404, 'Stay not found.') : s;
}
async function checkRoom(c: Ctx, arrive: string, leave: string, exceptId = 0) {
  if (leave < arrive) fail(400, 'The last day must not be before the first day.');
  if (days(arrive, leave) + 1 > CONFIG.maxStayDays) fail(400, `A stay can be at most ${CONFIG.maxStayDays} days.`);
  const clash = await c.db.first<any>("SELECT arrive, leave FROM stays WHERE status != 'cancelled' AND id != ? AND arrive <= ? AND leave >= ?", [exceptId, leave, arrive]);
  if (clash) fail(409, `That overlaps another stay (${niceDate(clash.arrive)} to ${niceDate(clash.leave)}).`);
}
/** Make sure there is a live day row for this date of the stay, with the default cap for its place in the stay. */
async function ensureDay(c: Ctx, s: any, date: string) {
  const status = s.status === 'cancelled' ? 'planned' : s.status;
  const old = await c.db.first<any>('SELECT id FROM visits WHERE stay_id = ? AND date = ?', [s.id, date]);
  if (old) return c.db.run("UPDATE visits SET status = ? WHERE id = ?", [status, old.id]);
  return c.db.run('INSERT INTO visits (stay_id, date, status, cap) VALUES (?,?,?,?)', [s.id, date, status, capForDay(days(s.arrive, date))]);
}
const activeOn = (c: Ctx, where: string, p: any[]) =>
  c.db.all<any>(`SELECT r.id, r.code, r.name, r.phone, r.email, r.status, v.date AS day FROM requests r JOIN visits v ON v.id = r.visit_id
    WHERE r.kind = 'slot' AND r.status IN ${ACTIVE} AND ${where}`, p);

export async function addStay(c: Ctx, b: any) {
  const arrive = isDate(b.arrive), leave = b.leave ? isDate(b.leave) : arrive, note = text(b.note, 200, 'note', false);
  if (arrive < todayOf(c)) fail(400, 'That date has passed.');
  await checkRoom(c, arrive, leave);
  const status = b.status === 'confirmed' ? 'confirmed' : 'planned';
  const r = await c.db.run('INSERT INTO stays (arrive, leave, status, note) VALUES (?,?,?,?)', [arrive, leave, status, note]);
  const s = { id: r.id, arrive, leave, status };
  for (let d = arrive; d <= leave; d = addDays(d, 1)) await ensureDay(c, s, d);
  const subs = await c.db.all<any>("SELECT id, name, phone, email FROM requests WHERE kind = 'notify' AND status = 'requested'");
  for (const x of subs) {
    await notify(c, { to: 'patient', name: x.name, phone: x.phone, email: x.email || undefined, kind: 'next-visit', requestId: x.id,
      text: `Dr. Mittal plans to be in Ajmer from ${niceDate(arrive)} to ${niceDate(leave)} (${status === 'confirmed' ? 'confirmed' : 'not yet confirmed'}). You can ask for a time at ${CONFIG.siteUrl.replace('https://', '')}/visits/` });
    await c.db.run("UPDATE requests SET status = 'answered' WHERE id = ?", [x.id]);
  }
  return { ok: true, id: r.id, told: subs.length };
}

export async function confirmStay(c: Ctx, id: number) {
  const s = await loadStay(c, id);
  await c.db.run("UPDATE stays SET status = 'confirmed' WHERE id = ?", [s.id]);
  await c.db.run("UPDATE visits SET status = 'confirmed' WHERE stay_id = ? AND status != 'cancelled'", [s.id]);
  return { ok: true };
}

/** Longer (days > 0) or shorter (days < 0) at the leaving end. Shortening past booked days needs force. */
export async function resizeStay(c: Ctx, id: number, n: number, b: any) {
  const s = await loadStay(c, id);
  n = Math.trunc(n);
  if (!n || Math.abs(n) > 14) fail(400, 'Please choose between 1 and 14 days.');
  const leave = addDays(s.leave, n);
  await checkRoom(c, s.arrive, leave, s.id);
  let told = 0;
  if (n > 0) for (let d = addDays(s.leave, 1); d <= leave; d = addDays(d, 1)) await ensureDay(c, s, d);
  else {
    const hit = await activeOn(c, 'v.stay_id = ? AND v.date > ?', [s.id, leave]);
    if (hit.length && !b.force) fail(409, `${hit.length} patient${hit.length > 1 ? 's are' : ' is'} booked on the days you would remove.`);
    for (const p of hit) {
      await c.db.run("UPDATE requests SET status = 'declined', slot_date = NULL, slot_time = NULL, updated_at = datetime('now') WHERE id = ?", [p.id]);
      await toPatient(c, p, 'declined', `We are sorry. Dr. Mittal's Ajmer stay is now shorter and he will not be there on ${niceDate(p.day)}. You are welcome to ask for another day. See: ${link(code6(p))} (code ${showCode(code6(p))}).`);
      told++;
    }
    await c.db.run("UPDATE visits SET status = 'cancelled' WHERE stay_id = ? AND date > ?", [s.id, leave]);
  }
  await c.db.run('UPDATE stays SET leave = ? WHERE id = ?', [leave, s.id]);
  return { ok: true, leave, told };
}

/** Move the whole stay. Everyone booked is told. moveRequests keeps their request on the same day-of-stay in the new dates. */
export async function postponeStay(c: Ctx, id: number, b: any) {
  const s = await loadStay(c, id);
  const newArrive = b.newArrive ? isDate(b.newArrive) : null;
  const note = text(b.note, 200, 'note', false);
  const move = b.moveRequests !== false;
  const delta = newArrive ? days(s.arrive, newArrive) : 0;
  const newLeave = addDays(s.leave, delta);
  if (newArrive) {
    if (newArrive < todayOf(c)) fail(400, 'That date has passed.');
    await checkRoom(c, newArrive, newLeave, s.id);
  }
  const people = await activeOn(c, 'v.stay_id = ?', [s.id]);
  await c.db.run("UPDATE stays SET status = 'postponed', original_arrive = COALESCE(original_arrive, arrive), arrive = ?, leave = ?, note = ? WHERE id = ?",
    [newArrive ?? s.arrive, newLeave, note || s.note, s.id]);
  await c.db.run("UPDATE visits SET original_date = COALESCE(original_date, date), date = date(date, ?), status = 'postponed', agenda_sent = 0 WHERE stay_id = ? AND status != 'cancelled'",
    [`${delta >= 0 ? '+' : ''}${delta} days`, s.id]);
  const keep = !newArrive || move;
  await c.db.run(`UPDATE requests SET status = ?, slot_date = NULL, slot_time = NULL, reminded_at = NULL, updated_at = datetime('now')
    WHERE kind = 'slot' AND status IN ('requested','confirmed','suggested') AND visit_id IN (SELECT id FROM visits WHERE stay_id = ?)`, [keep ? 'requested' : 'declined', s.id]);
  const why = note ? ` ${note.replace(/[.]$/, '')}.` : '';
  for (const p of people) {
    const ref = `See: ${link(code6(p))} (code ${showCode(code6(p))}).`;
    const t = !newArrive
      ? `Dr. Mittal's Ajmer visit on ${niceDate(p.day)} is postponed, and the new date is not fixed yet.${why} Your request stays with it. We will tell you the new date. Please do not travel until you hear from us. ${ref}`
      : move
        ? `Dr. Mittal's Ajmer visit has been postponed to ${niceDate(newArrive)} to ${niceDate(newLeave)}.${why} Your request has moved to ${niceDate(addDays(p.day, delta))} (it was ${niceDate(p.day)}), and he will confirm a time. Please do not travel until you hear from us. ${ref}`
        : `Dr. Mittal's Ajmer visit on ${niceDate(p.day)} has been postponed to ${niceDate(newArrive)} to ${niceDate(newLeave)}.${why} Your request has been closed. Please ask again for one of the new days at ${CONFIG.siteUrl.replace('https://', '')}/visits/. ${ref}`;
    await toPatient(c, p, 'postponed', t);
  }
  return { ok: true, told: people.length, moved: keep ? people.length : 0 };
}

export async function cancelStay(c: Ctx, id: number, b: any) {
  const s = await loadStay(c, id);
  const note = text(b.note, 200, 'note', false);
  const people = await activeOn(c, 'v.stay_id = ?', [s.id]);
  await c.db.run("UPDATE stays SET status = 'cancelled' WHERE id = ?", [s.id]);
  await c.db.run("UPDATE visits SET status = 'cancelled' WHERE stay_id = ?", [s.id]);
  await c.db.run(`UPDATE requests SET status = 'declined', doctor_note = ? WHERE id IN (${people.map(() => '?').join(',') || 'NULL'})`, [note || 'Visit cancelled', ...people.map((p) => p.id)]);
  for (const p of people)
    await toPatient(c, p, 'visit-cancelled', `We are sorry. Dr. Mittal's Ajmer visit on ${niceDate(p.day)} is cancelled.${note ? ' ' + note : ''} Sorry for the trouble.`);
  return { ok: true, told: people.length };
}

/** + / - on one day. `delta` of +1 or -1, or an exact `cap`. */
export async function setCap(c: Ctx, dayId: number, b: any) {
  const v = (await c.db.first<any>("SELECT id, cap FROM visits WHERE id = ? AND status != 'cancelled'", [dayId])) ?? fail(404, 'Day not found.');
  const cap = Math.min(Math.max(b.cap !== undefined ? Math.trunc(Number(b.cap)) : v.cap + Math.trunc(Number(b.delta) || 0), 0), 20);
  await c.db.run('UPDATE visits SET cap = ? WHERE id = ?', [cap, v.id]);
  return { ok: true, cap };
}

/** Next-day agenda for him, and a reminder for each confirmed patient. Safe to call repeatedly. */
export async function remind(c: Ctx, b: any) {
  const n = Math.min(Math.max(Number(b?.days ?? CONFIG.reminderDaysBefore) || 1, 0), 14);
  const target = addDays(todayOf(c), n);
  const rows = await c.db.all<any>(
    "SELECT id, code, name, phone, email, age, reason, slot_time, reminded_at FROM requests WHERE kind = 'slot' AND status = 'confirmed' AND slot_date = ? ORDER BY slot_time", [target]);
  let patients = 0;
  for (const r of rows) {
    if (r.reminded_at) continue;
    await toPatient(c, r, 'reminder', `A kind reminder: your visit with Dr. Mittal in Ajmer is ${n === 1 ? 'tomorrow, ' : 'on '}${niceDate(target)} at ${niceTime(r.slot_time)}. ${CONFIG.ajmer.addressNote} Your code is ${showCode(r.code)} (${link(r.code)}).`);
    await c.db.run("UPDATE requests SET reminded_at = datetime('now') WHERE id = ?", [r.id]);
    patients++;
  }
  const visit = await c.db.first<any>("SELECT id, agenda_sent FROM visits WHERE date = ? AND status != 'cancelled'", [target]);
  let agenda = false;
  if (visit && !visit.agenda_sent) {
    const lines = rows.map((r) => `${niceTime(r.slot_time)}  ${r.name}, ${r.age ?? '?'}: ${r.reason}`);
    await notify(c, { to: 'doctor', kind: 'agenda', text: `Ajmer ${niceDate(target)}: ${rows.length} patient${rows.length === 1 ? '' : 's'}.\n${lines.join('\n') || 'No one booked yet.'}` });
    await c.db.run('UPDATE visits SET agenda_sent = 1 WHERE id = ?', [visit.id]);
    agenda = true;
  }
  return { ok: true, target, patients, agenda };
}

export async function outbox(c: Ctx, sinceId: number) {
  return c.db.all('SELECT id, to_role, name, phone, email, kind, body, request_id, created_at FROM messages WHERE id > ? ORDER BY id LIMIT 100', [sinceId]);
}
