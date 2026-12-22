// Email adapter over an HTTP email API (no SMTP, so it runs on Cloudflare Workers).
// Provider comes from env: RESEND_API_KEY or BREVO_API_KEY. EMAIL_FROM is the sender, e.g.
// "Dr. Mittal's office <visits@drsrmittal.com>" (the domain must be verified at the provider).
import type { Notifier, Outgoing } from './notifier.ts';

export interface EmailEnv {
  RESEND_API_KEY?: string;
  BREVO_API_KEY?: string;
  EMAIL_FROM?: string;
  EMAIL_REPLY_TO?: string;
  fetchImpl?: typeof fetch; // tests pass a fake
}

const SUBJECTS: Record<string, string> = {
  received: 'We have received your request',
  confirmed: 'Your visit with Dr. Mittal is confirmed',
  suggested: 'Dr. Mittal suggests another time',
  declined: 'About your visit request',
  postponed: "Dr. Mittal's Ajmer visit has been postponed",
  'visit-cancelled': "Dr. Mittal's Ajmer visit is cancelled",
  reminder: 'Reminder: your visit with Dr. Mittal is tomorrow',
  reply: "Dr. Mittal's reply to your question",
  'next-visit': 'Dr. Mittal will be in Ajmer',
};

/** Plain, kind wording. English for now; a Hindi version can be added next to these two lines. */
export function emailBody(m: Outgoing): string {
  return `Dear ${m.name || 'friend'},\n\n${m.text}\n\nWith good wishes,\nDr. S.R. Mittal's family\n`;
}

/** Returns null when no provider key is set (the caller then relies on the log). */
export function emailNotifier(env: EmailEnv): Notifier | null {
  const f = env.fetchImpl ?? fetch;
  const from = env.EMAIL_FROM || (env.RESEND_API_KEY ? 'Dr. Mittal <onboarding@resend.dev>' : '');
  const send = async (m: Outgoing, subject: string) => {
    const to = m.email!;
    let res: Response;
    if (env.RESEND_API_KEY) {
      res = await f('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from, to: [to], subject, text: emailBody(m), ...(env.EMAIL_REPLY_TO && { reply_to: env.EMAIL_REPLY_TO }) }),
      });
    } else {
      const m2 = /^(.*?)\s*<(.+)>$/.exec(from);
      res = await f('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': env.BREVO_API_KEY!, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { name: m2?.[1] || 'Dr. Mittal', email: m2?.[2] || from }, to: [{ email: to, name: m.name }],
          subject, textContent: emailBody(m), ...(env.EMAIL_REPLY_TO && { replyTo: { email: env.EMAIL_REPLY_TO } }),
        }),
      });
    }
    if (!res.ok) throw new Error(`Email API ${res.status}`);
  };
  if (!env.RESEND_API_KEY && !(env.BREVO_API_KEY && env.EMAIL_FROM)) return null;
  return {
    name: env.RESEND_API_KEY ? 'email:resend' : 'email:brevo',
    async send(m) { if (m.to === 'patient' && m.email) await send(m, SUBJECTS[m.kind] ?? "A message from Dr. Mittal's office"); },
  };
}
