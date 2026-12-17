import { after } from 'next/server';
import { z } from 'zod';
export function queueMail(to: string | null, event: 'issued' | 'revoked' | 'device', id: string) {
  const { RESEND_API_KEY: key, CERTTRUST_MAIL_FROM: from, NEXT_PUBLIC_APP_URL: origin } = process.env;
  if (!key || !from || !origin || !z.email().safeParse(to).success) return;
  const subject = {
    issued: 'A certificate was issued to you',
    revoked: 'A certificate was revoked',
    device: 'An unfamiliar device accessed CertTrust',
  }[event];
  after(async () => {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'error',
        headers: {
          Authorization: 'Bearer ' + key,
          'Content-Type': 'application/json',
          'Idempotency-Key': event + '-' + id,
        },
        body: JSON.stringify({
          from,
          to,
          subject,
          text:
            subject +
            '. Sign in to review your account at ' +
            new URL('/wallet' + (event === 'device' ? '#profile' : ''), origin).href,
        }),
        signal: AbortSignal.timeout(7000),
      });
      if (!res.ok) throw Error();
    } catch {
      console.error('Notification delivery failed', event);
    }
  });
}
