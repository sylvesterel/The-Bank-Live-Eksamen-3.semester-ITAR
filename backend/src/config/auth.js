export const CODE_TTL_MIN = 10;
export const CODE_MAX_ATTEMPTS = 5;
export const CODE_REQUESTS_PER_WINDOW = 3;
export const CODE_REQUEST_WINDOW_MIN = 15;
export const CODE_RETENTION_HOURS = 24;

export const SESSION_IDLE_HOURS = 8;
export const SESSION_TOUCH_SECONDS = 60;
export const SESSION_COOKIE = 'bo_session';

export const AUTH_IP_WINDOW_MIN = 15;
export const AUTH_IP_LIMIT = 20;

// The link in a staffing mail answers without a login, so it ends at the answer or after this at the latest
// (constitution III: unpredictable and time-limited)
export const ANSWER_LINK_DAYS = 14;
