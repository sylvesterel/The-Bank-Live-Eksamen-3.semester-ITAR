import nodemailer from 'nodemailer';
import { getConfig } from '../config/env.js';

let transport;

// The only module that sends mail; Office 365 later means changing the transport config here (FR-013)
export function sendMail({ to, subject, text }) {
  const { smtpHost, smtpPort, mailFrom } = getConfig();
  transport ??= nodemailer.createTransport({ host: smtpHost, port: smtpPort });
  return transport.sendMail({ from: mailFrom, to, subject, text });
}
