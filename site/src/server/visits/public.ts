import { CONFIG } from './config.ts';
import { ACTIVE, notify, rateBump, rateCheck, rateLimit, todayOf, type Ctx, type VisitRow } from './core.ts';
import { email, fail, makeCode, niceDate, niceTime, normCode, phone, showCode, text } from './util.ts';

const LEFT = `MAX(0, v.cap - (SELECT COUNT(*) FROM requests r WHERE r.visit_id = v.id AND r.kind = 'slot' AND r.status IN ${ACTIVE}))`;

/** What the public page needs. No phone numbers, no patient data, only "places left" per day. */
export async function publicState(c: Ctx) {
  const t = todayOf(c);
  const visits = await c.db.all<VisitRow & { left: number }>(
    `SELECT v.id, v.stay_id, v.date, v.status, v.original_date, v.note, ${LEFT} AS left
     FROM visits v WHERE v.date >= ? AND v.status != 'cancelled' ORDER BY v.date LIMIT 90`, [t]);
  const stays = await c.db.all(
    "SELECT id, arrive, leave, status, original_arrive FROM stays WHERE leave >= ? AND status != 'cancelled' ORDER BY arrive", [t]);
  return { today: t, stays, visits, jaipur: CONFIG.jaipur };
}

async function newCode(c: Ctx): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const code = makeCode();
    if (!(await c.db.first('SELECT 1 FROM requests WHERE code = ?', [code]))) return code;
  }
  return fail(500, 'Please try again.');
}

export const link = (code: string) => `${CONFIG.siteUrl}/visits/status/?code=${code}`;

async function insert(c: Ctx, kind: string, f: Record<string, any>): Promise<string> {
  const code = await newCode(c);
  const r = await c.db.run(
    'INSERT INTO requests (code, kind, visit_id, name, phone, email, age, reason, first_visit, win) VALUES (?,?,?,?,?,?,?,?,?,?)',
    [code, kind, f.visitId, f.name, f.phone, f.email, f.age, f.reason, f.first, f.win ?? 'any']);
  const label = { slot: 'New visit request', inquiry: 'New question', notify: 'Wants to know the next Ajmer visit' }[kind];
  await notify(c, { to: 'doctor', kind: 'new-' + kind, requestId: r.id ?? undefined,
    text: `${label}: ${f.name}${f.age ? ', ' + f.age : ''}. ${f.reason}${f.visitDate ? ' (for ' + niceDate(f.visitDate) + ')' : ''}` });
  if (f.email) await notify(c, { to: 'patient', name: f.name, phone: f.phone, email: f.email, kind: 'received', requestId: r.id ?? undefined,
    text: `We have received your ${kind === 'slot' ? 'request' : kind === 'inquiry' ? 'question' : 'sign-up'}. Dr. Mittal's family will reply soon. You can see how it is going at any time: ${link(code)}  (your code is ${showCode(code)}).` });
  return code;
}

export async function requestSlot(c: Ctx, b: any) {
  await rateLimit(c, 'post');
  const ph = phone(b.phone);
  const name = text(b.name, 80, 'name');
  const mail = email(b.email);
  const age = Math.round(Number(b.age));
  if (!(age >= 0 && age <= 120)) fail(400, 'Please check the age.');
  const reason = text(b.reason, 200, 'reason');
  const win = ['morning', 'afternoon', 'any'].includes(b.window) ? b.window : 'any';
  const visit = await c.db.first<any>(`SELECT v.id, v.date, v.status, v.original_date, ${LEFT} AS left FROM visits v WHERE v.id = ?`, [Number(b.visitId)]);
  if (!visit || visit.status === 'cancelled' || visit.date < todayOf(c)) fail(400, 'That day is not available. Please pick another day.');
  // postponed with no new date yet: booked patients were told not to travel, so take no new requests
  if (visit.status === 'postponed' && visit.original_date === visit.date) fail(400, 'This visit is postponed and the new date is not fixed yet. Please use "Tell me when he is next in Ajmer".');
  if (visit.left <= 0) fail(409, 'Sorry, that day is full. Please pick another day.');
  const dup = await c.db.first(`SELECT code FROM requests WHERE visit_id = ? AND phone = ? AND kind = 'slot' AND status IN ${ACTIVE}`, [visit.id, ph.phone]);
  if (dup) fail(409, 'You already asked for this day. Open "Check my request" to see it.');
  const code = await insert(c, 'slot', { visitId: visit.id, visitDate: visit.date, name, ...ph, email: mail, age, reason, first: b.first ? 1 : 0, win });
  return { code: showCode(code), visitDate: visit.date, visitStatus: visit.status, left: visit.left - 1 };
}

export async function sendInquiry(c: Ctx, b: any) {
  await rateLimit(c, 'post');
  const ph = phone(b.phone);
  const code = await insert(c, 'inquiry', { name: text(b.name, 80, 'name'), ...ph, email: email(b.email), reason: text(b.message, 500, 'question') });
  return { code: showCode(code) };
}

export async function notifyMe(c: Ctx, b: any) {
  await rateLimit(c, 'post');
  const ph = phone(b.phone);
  await insert(c, 'notify', { name: text(b.name, 80, 'name'), ...ph, email: email(b.email), reason: 'Please tell me when he is next in Ajmer.' });
  return { ok: true }; // no code: there is nothing for them to check, we simply message them
}

/** The code is the key, so wrong guesses are counted: 20 per IP and 300 in total per 10 minutes. */
async function findOwn(c: Ctx, b: any) {
  await rateCheck(c, 'lookup', CONFIG.lookupLimit.perIp);
  await rateCheck(c, 'lookup', CONFIG.lookupLimit.allIps, 'all');
  const code = normCode(b.code);
  const row = code.length === 6 && await c.db.first<any>(
    `SELECT r.id, r.code, r.kind, r.name, r.email, r.status, r.slot_date, r.slot_time, r.doctor_note, r.win, r.phone, r.visit_id,
            v.date AS visit_date, v.status AS visit_status, v.original_date AS visit_original
     FROM requests r LEFT JOIN visits v ON v.id = r.visit_id WHERE r.code = ?`, [code]);
  if (!row) {
    await rateBump(c, 'lookup'); await rateBump(c, 'lookup', 'all');
    fail(404, 'We could not find that code. Please check it. It has 6 letters and numbers, like K7P-4QX.');
  }
  return row;
}

/** Status lookup by code only. The phone number, email and reason are never returned. */
export async function status(c: Ctx, b: any) {
  const r = await findOwn(c, b);
  const { phone: _p, email: _e, id: _i, visit_id: _v, ...safe } = r;
  return { ...safe, code: showCode(r.code), jaipur: CONFIG.jaipur, addressNote: CONFIG.ajmer.addressNote };
}

/** Patient answers his suggestion (accept / decline) or cancels their own request. */
export async function respond(c: Ctx, b: any) {
  const r = await findOwn(c, b);
  const when = r.slot_date ? `${niceDate(r.slot_date)} ${niceTime(r.slot_time)}` : '';
  const set = (s: string) => c.db.run("UPDATE requests SET status = ?, updated_at = datetime('now') WHERE id = ?", [s, r.id]);
  if (b.action === 'accept' && r.status === 'suggested') {
    await set('confirmed');
    await notify(c, { to: 'doctor', kind: 'accepted', requestId: r.id, text: `${r.name} accepted ${when}.` });
    return { ok: true, message: `Thank you. Your visit is confirmed for ${when}. ${CONFIG.ajmer.addressNote}` };
  }
  if (b.action === 'decline' && r.status === 'suggested') {
    await set('withdrawn');
    await notify(c, { to: 'doctor', kind: 'declined-suggestion', requestId: r.id, text: `${r.name} cannot make ${when}.` });
    return { ok: true, message: 'Noted. You can ask for another day on the Visits page.' };
  }
  if (b.action === 'cancel' && ['requested', 'confirmed', 'suggested'].includes(r.status)) {
    await set('withdrawn');
    await notify(c, { to: 'doctor', kind: 'cancelled', requestId: r.id, text: `${r.name} cancelled${when ? ' (was ' + when + ')' : ''}.` });
    return { ok: true, message: 'Your request has been cancelled.' };
  }
  return fail(400, 'That cannot be done now.');
}
