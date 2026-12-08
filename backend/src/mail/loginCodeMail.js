import { CODE_TTL_MIN } from '../config/auth.js';
import { C, esc, layout, MONO, paragraph } from './layout.js';

export function loginCodeMail(code) {
  const valid = `Den virker i ${CODE_TTL_MIN} minutter.`;
  // Large and in mono, so the code is read and typed digit by digit without mixing them up
  const box = `<p style="margin:0 0 22px;padding:18px 0;border-top:1px solid ${C.ink};border-bottom:1px solid ${C.ink};font-family:${MONO};font-size:40px;letter-spacing:.3em;color:${C.ink}">${esc(code)}</p>`;
  return {
    subject: 'Din login-kode',
    text: `Din kode til The Back Office er ${code}. ${valid}`,
    // Only freelancers log in with a code, so it carries The Bank Live's logo like their other mails
    html: layout({ title: 'Din login-kode', body: [paragraph('Din kode til The Back Office er:'), box, paragraph(valid)].join('\n'), brand: 'bank' }),
  };
}
