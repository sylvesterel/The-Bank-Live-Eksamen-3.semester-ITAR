import nodemailer from 'nodemailer';
import { getConfig } from '../config/env.js';
import { LOGOS } from './layout.js';

let transport;

// The only module that sends mail; Office 365 later means changing the transport config here (FR-013)
// cc and replyTo let a freelancer and an employee write on in the same thread (003 FR-013). text stays beside
// html, so a text-only client and a filter that strips HTML still get the whole mail.
export function sendMail({ to, cc, replyTo, subject, text, html }) {
  const { smtpHost, smtpPort, mailFrom } = getConfig();
  transport ??= nodemailer.createTransport({ host: smtpHost, port: smtpPort });
  // Only the logo the mail's layout shows, so no mail carries an attachment it never uses
  const attachments = html && Object.values(LOGOS).filter((l) => html.includes(`cid:${l.cid}`)).map(({ filename, path, cid }) => ({ filename, path, cid }));
  return transport.sendMail({ from: mailFrom, to, cc, replyTo, subject, text, html, attachments: attachments || undefined });
}
