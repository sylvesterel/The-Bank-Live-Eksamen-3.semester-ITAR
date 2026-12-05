import { CODE_TTL_MIN } from '../config/auth.js';

export function loginCodeMail(code) {
  return {
    subject: 'Din login-kode',
    text: `Din kode til The Back Office er ${code}. Den virker i ${CODE_TTL_MIN} minutter.`,
  };
}
