/**
 * Transactional email via Resend.
 *
 * - Needs the `RESEND_API_KEY` + `EMAIL_FROM` wrangler secrets.
 * - Without the secret (local dev), the email is logged to the console instead.
 * - NEVER throws — email failure must never break a request.
 */
import type { Context } from 'hono';
import { shop } from '../config';

export type EmailPayload = {
  to: string;
  subject: string;
  html: string;
};

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Send immediately (awaits). Never throws. */
export async function sendEmail(c: Context<AppEnv>, payload: EmailPayload): Promise<void> {
  try {
    const key = c.env.RESEND_API_KEY;
    if (!key) {
      console.log(`[email:dev] To: ${payload.to} | Subject: ${payload.subject}`);
      console.log(`[email:dev] ${stripHtml(payload.html).slice(0, 400)}`);
      return;
    }
    const from = c.env.EMAIL_FROM ?? `${shop.name} <onboarding@resend.dev>`;
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
      }),
    });
    if (!res.ok) {
      console.error('email send failed:', res.status, await res.text().catch(() => ''));
    }
  } catch (err) {
    console.error('email error:', err);
  }
}

/** Fire-and-forget: wrapped in waitUntil + try/catch so requests never block or crash. */
export function queueEmail(c: Context<AppEnv>, payload: EmailPayload): void {
  try {
    c.executionCtx.waitUntil(sendEmail(c, payload));
  } catch {
    void sendEmail(c, payload);
  }
}

/* ------------------------------------------------------------------ */
/* Shared template                                                     */
/* ------------------------------------------------------------------ */

export function emailLayout(title: string, inner: string): string {
  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 0;">
    <tr><td align="center">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;">
        <tr><td style="background:#0b1020;padding:20px 28px;">
          <span style="color:#ffffff;font-size:20px;font-weight:bold;">${shop.name}</span>
          <span style="color:#94a3b8;font-size:12px;margin-left:8px;">${shop.tagline}</span>
        </td></tr>
        <tr><td style="padding:28px;">
          <h1 style="margin:0 0 16px;font-size:22px;color:#0f172a;">${title}</h1>
          ${inner}
        </td></tr>
        <tr><td style="background:#f8fafc;padding:20px 28px;border-top:1px solid #e2e8f0;">
          <p style="margin:0;font-size:12px;color:#64748b;line-height:1.6;">
            ${shop.address} · ${shop.phone}<br/>
            ${shop.hours}
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function rows(rows: Array<[string, string]>): string {
  return rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 0;color:#64748b;font-size:13px;width:140px;">${k}</td><td style="padding:6px 0;color:#0f172a;font-size:13px;font-weight:bold;">${v}</td></tr>`
    )
    .join('');
}

export type BookingEmailData = {
  bookingNumber: string;
  service: string;
  device: string;
  issue: string;
  slot: string;
  estimated: string;
  finalPrice?: string | null;
  customerName: string;
  trackingUrl: string;
};

export function bookingConfirmationEmail(d: BookingEmailData): EmailPayload['html'] {
  return emailLayout(
    'Booking confirmed ✅',
    `<p style="margin:0 0 4px;color:#334155;font-size:14px;">Hi ${d.customerName}, your repair booking is confirmed.</p>
     <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:18px 0;">${rows([
       ['Booking #', d.bookingNumber],
       ['Service', d.service],
       ['Device', d.device],
       ['Issue', d.issue],
       ['Slot', d.slot],
       ['Estimate', d.estimated],
     ])}</table>
     <p style="margin:0 0 18px;font-size:12px;color:#94a3b8;">Prices are estimates — the final quote is shared after free diagnosis.</p>
     <a href="${d.trackingUrl}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-size:14px;font-weight:bold;">Track your repair</a>`
  );
}

export function bookingStatusEmail(d: BookingEmailData & { statusLabel: string; note?: string | null }): EmailPayload['html'] {
  return emailLayout(
    `Booking update: ${d.statusLabel}`,
    `<p style="margin:0 0 4px;color:#334155;font-size:14px;">Hi ${d.customerName}, your booking <strong>${d.bookingNumber}</strong> is now <strong>${d.statusLabel}</strong>.</p>
     ${d.note ? `<p style="margin:8px 0 0;color:#475569;font-size:13px;background:#f1f5f9;border-radius:8px;padding:10px 12px;">${d.note}</p>` : ''}
     <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:18px 0;">${rows(
       [
         ['Device', d.device],
         ['Slot', d.slot],
         ...(d.finalPrice ? [['Final price', d.finalPrice] as [string, string]] : []),
       ] as Array<[string, string]>
     )}</table>
     <a href="${d.trackingUrl}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-size:14px;font-weight:bold;">View live status</a>`
  );
}

export function adminBookingAlertEmail(d: BookingEmailData): EmailPayload['html'] {
  return emailLayout(
    '🔧 New repair booking',
    `<p style="margin:0 0 4px;color:#334155;font-size:14px;">A new repair booking was just created.</p>
     <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:18px 0;">${rows([
       ['Booking #', d.bookingNumber],
       ['Customer', d.customerName],
       ['Service', d.service],
       ['Device', d.device],
       ['Issue', d.issue],
       ['Slot', d.slot],
       ['Estimate', d.estimated],
     ])}</table>
     <a href="${d.trackingUrl}" style="display:inline-block;background:#0b1020;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-size:14px;font-weight:bold;">Open admin panel</a>`
  );
}
