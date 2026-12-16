// One place for the SMTP settings (Vercel env: SMTP_USER, SMTP_PASS, optional SMTP_HOST/PORT).
import { sendMail } from "./smtp.ts";

export const COMPANY_TO = process.env.OFFER_TO || "info@fxflytt.se";
export const mailConfigured = () => Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

export async function send(to: string, m: { subject: string; text: string; html: string }, replyTo?: string,
  thread?: { inReplyTo?: string; references?: string[]; fromName?: string }): Promise<string> {
  const user = process.env.SMTP_USER!, pass = process.env.SMTP_PASS!;
  return await sendMail(
    { host: process.env.SMTP_HOST || "mail.inleed.com", port: Number(process.env.SMTP_PORT || 465), user, pass },
    { from: user, to, replyTo, subject: m.subject, text: m.text, html: m.html, ...(thread || {}) },
  );
}

/** A copy of a sent e-mail into the mailbox's Sent folder (Skickat), so it shows in Outlook / webmail / the phone too.
 *  Best effort: a slow or failing mailbox never stops the e-mail itself (waits at most 6 s). */
export async function copyToSent(raw: string): Promise<void> {
  try {
    const { saveToSent } = await import("./imap.ts");
    await Promise.race([saveToSent(raw).catch(() => false), new Promise((r) => setTimeout(r, 6000))]);
  } catch { /* best effort */ }
}

/** Sends an e-mail to a customer and keeps a copy in Skickat (offers, reminders, answers, discounts, confirmations). */
export async function sendSaved(to: string, m: { subject: string; text: string; html: string }, replyTo?: string,
  thread?: { inReplyTo?: string; references?: string[]; fromName?: string }): Promise<string> {
  const raw = await send(to, m, replyTo, thread);
  await copyToSent(raw);
  return raw;
}
