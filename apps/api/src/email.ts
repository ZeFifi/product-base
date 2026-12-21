import { Resend } from 'resend';

import type { Env } from './env.ts';

interface Email {
  to: string;
  subject: string;
  html: string;
}

export type SendEmail = (email: Email) => Promise<void>;

/** Without `RESEND_API_KEY`, e-mails are logged instead of sent, so nothing leaves the machine. */
export function createMailer(env: Pick<Env, 'RESEND_API_KEY' | 'EMAIL_FROM'>): SendEmail {
  if (env.RESEND_API_KEY === undefined) {
    return async (email) => {
      console.warn(`[email not sent: no RESEND_API_KEY] to=${email.to} subject=${email.subject}`);
      console.warn(email.html);
    };
  }

  const resend = new Resend(env.RESEND_API_KEY);
  return async (email) => {
    const { error } = await resend.emails.send({ from: env.EMAIL_FROM, ...email });
    if (error) throw new Error(`Resend failed: ${error.message}`);
  };
}
