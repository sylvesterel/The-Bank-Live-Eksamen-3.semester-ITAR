const REQUIRED = [
  'DATABASE_URL',
  'LOGIN_CODE_SECRET',
  'FRONTEND_ORIGIN',
  'SMTP_HOST',
  'SMTP_PORT',
  'MAIL_FROM',
  'INITIAL_ADMIN_EMAIL',
  'INITIAL_ADMIN_NAME',
];

export function loadConfig(env = process.env) {
  for (const key of REQUIRED) {
    if (!env[key]) throw new Error(`Miljøvariablen ${key} mangler`);
  }
  if (env.LOGIN_CODE_SECRET.length < 32) {
    throw new Error('LOGIN_CODE_SECRET skal være mindst 32 tegn');
  }
  // FR-008: the dev login bypasses Microsoft, so it must never reach production
  if (env.NODE_ENV === 'production' && env.AUTH_DEV_LOGIN === 'true') {
    throw new Error('AUTH_DEV_LOGIN må ikke være slået til i produktion');
  }

  // Optional: without all three there is no SystemOne to talk to, and automatic cannot be turned on
  const { SYSTEMONE_API_URL: url, SYSTEMONE_API_KEY: key, SYSTEMONE_WEBHOOK_SECRET: webhookSecret } = env;

  return Object.freeze({
    nodeEnv: env.NODE_ENV,
    port: Number(env.PORT ?? 3000),
    databaseUrl: env.DATABASE_URL,
    loginCodeSecret: env.LOGIN_CODE_SECRET,
    frontendOrigin: env.FRONTEND_ORIGIN,
    smtpHost: env.SMTP_HOST,
    smtpPort: Number(env.SMTP_PORT),
    mailFrom: env.MAIL_FROM,
    authDevLogin: env.AUTH_DEV_LOGIN === 'true',
    trustProxy: Number(env.TRUST_PROXY ?? 0),
    systemone: url && key && webhookSecret ? Object.freeze({ url, key, webhookSecret }) : null,
    initialAdmin: Object.freeze({
      email: env.INITIAL_ADMIN_EMAIL.trim().toLowerCase(),
      name: env.INITIAL_ADMIN_NAME,
    }),
  });
}

let cached;

export function getConfig() {
  cached ??= loadConfig();
  return cached;
}
