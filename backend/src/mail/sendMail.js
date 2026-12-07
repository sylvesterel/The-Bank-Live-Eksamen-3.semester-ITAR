import nodemailer from 'nodemailer';
import { getConfig } from '../config/env.js';

let transport;

// The only module that sends mail; Office 365 later means changing the transport config here (FR-013)
// cc and replyTo let a freelancer and an employee write on in the same thread (003 FR-013)
export function sendMail({ to, cc, replyTo, subject, text }) {
  const { smtpHost, smtpPort, mailFrom } = getConfig();
  transport ??= nodemailer.createTransport({ host: smtpHost, port: smtpPort });
  return transport.sendMail({ from: mailFrom, to, cc, replyTo, subject, text });
}
