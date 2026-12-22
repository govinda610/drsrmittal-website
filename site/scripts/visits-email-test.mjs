// Checks the email adapter with a fake fetch (no network). Run: node scripts/visits-email-test.mjs
import assert from 'node:assert/strict';
import { createNotifier } from '../src/server/visits/notifier.ts';

const msg = { to: 'patient', name: 'Asha', phone: '9829010001', email: 'asha@example.com', kind: 'confirmed', text: 'Your visit is confirmed.' };
const run = async (env, m = msg) => {
  const calls = [], lines = [];
  const fetchImpl = async (url, init) => { calls.push({ url, init, body: JSON.parse(init.body) }); return new Response('{}', { status: env.status ?? 200 }); };
  await createNotifier({ ...env, fetchImpl, appendLog: (l) => lines.push(JSON.parse(l)) }).send(m);
  return { calls, lines };
};

let r = await run({ RESEND_API_KEY: 're_test', EMAIL_FROM: "Dr. Mittal's office <visits@drsrmittal.com>", EMAIL_REPLY_TO: 'family@example.com' });
assert.equal(r.calls.length, 1); assert.equal(r.calls[0].url, 'https://api.resend.com/emails');
assert.equal(r.calls[0].init.headers.authorization, 'Bearer re_test');
assert.deepEqual(r.calls[0].body.to, ['asha@example.com']); assert.equal(r.calls[0].body.reply_to, 'family@example.com');
assert.match(r.calls[0].body.subject, /confirmed/); assert.match(r.calls[0].body.text, /^Dear Asha,/);

r = await run({ BREVO_API_KEY: 'xkey', EMAIL_FROM: "Dr. Mittal's office <visits@drsrmittal.com>" });
assert.equal(r.calls[0].url, 'https://api.brevo.com/v3/smtp/email'); assert.equal(r.calls[0].init.headers['api-key'], 'xkey');
assert.deepEqual(r.calls[0].body.sender, { name: "Dr. Mittal's office", email: 'visits@drsrmittal.com' }); assert.equal(r.calls[0].body.to[0].email, 'asha@example.com');

r = await run({}); // no key: falls back to the log, which carries the email address and text
assert.equal(r.calls.length, 0); assert.equal(r.lines[0].email, 'asha@example.com');

r = await run({ RESEND_API_KEY: 're_test', status: 500 }); // provider down: the message is still logged
assert.ok(r.lines.some((l) => l.kind === 'confirmed:email-failed'));

r = await run({ RESEND_API_KEY: 're_test' }, { ...msg, email: undefined }); // no address: no email
assert.equal(r.calls.length, 0);
r = await run({ RESEND_API_KEY: 're_test' }, { to: 'doctor', kind: 'agenda', text: 'x', email: 'a@b.co' }); // never emails the doctor channel
assert.equal(r.calls.length, 0);
console.log('email adapter OK');
