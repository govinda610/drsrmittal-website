import { emailNotifier } from './email.ts';
// Notifier interface. Handlers only call notifier.send(); adapters decide how it is delivered.
// Default 'log'. Telegram when TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID are set. WhatsApp is a stub.
export interface Outgoing {
  to: 'doctor' | 'patient';
  name?: string;
  phone?: string; // patients only; never sent anywhere public
  email?: string; // optional; when set and an email provider key exists, the patient also gets an email
  kind: string; // e.g. confirmed, suggested, postponed, reminder, agenda
  text: string;
}
export interface Notifier { name: string; send(m: Outgoing): Promise<void> }

export interface NotifierEnv {
  NOTIFIER?: string; // 'log' | 'telegram' | 'whatsapp'
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  appendLog?: (line: string) => void; // dev API passes a file appender
  RESEND_API_KEY?: string; // email providers: see email.ts
  BREVO_API_KEY?: string;
  EMAIL_FROM?: string;
  EMAIL_REPLY_TO?: string;
  fetchImpl?: typeof fetch;
}

export function logNotifier(append?: (line: string) => void): Notifier {
  return {
    name: 'log',
    async send(m) {
      const line = JSON.stringify({ at: new Date().toISOString(), ...m });
      if (append) append(line); else console.log('[notifier]', line);
    },
  };
}

/** Sends everything to one family/agent chat. Patient messages are prefixed so a person or the phone agent can relay them. */
export function telegramNotifier(token: string, chatId: string): Notifier {
  return {
    name: 'telegram',
    async send(m) {
      const head = m.to === 'patient' ? `To patient ${m.name ?? ''} ${m.phone ?? ''}:\n` : '';
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text: head + m.text }),
      });
      if (!res.ok) throw new Error(`Telegram ${res.status}`);
    },
  };
}

// TODO(phone agent): implement with the WhatsApp Business Cloud API or the agent's own bridge.
export function whatsappNotifier(): Notifier {
  return { name: 'whatsapp', async send() { throw new Error('WhatsApp adapter is not implemented yet'); } };
}

export function createNotifier(env: NotifierEnv): Notifier {
  const log = logNotifier(env.appendLog);
  let chosen: Notifier = log;
  if (env.NOTIFIER === 'whatsapp') chosen = whatsappNotifier();
  else if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID && env.NOTIFIER !== 'log') chosen = telegramNotifier(env.TELEGRAM_BOT_TOKEN, env.TELEGRAM_CHAT_ID);
  // A failing channel must never lose the message or break the request: fall back to the log.
  const main: Notifier = chosen === log ? log
    : { name: chosen.name, async send(m) { try { await chosen.send(m); } catch { await log.send({ ...m, kind: m.kind + ':delivery-failed' }); } } };
  const mail = emailNotifier(env);
  if (!mail) return main; // no provider key: the log line above already has the email address and text
  return { name: main.name + '+' + mail.name, async send(m) {
    await main.send(m);
    if (m.to === 'patient' && m.email) { try { await mail.send(m); } catch { await log.send({ ...m, kind: m.kind + ':email-failed' }); } }
  } };
}
