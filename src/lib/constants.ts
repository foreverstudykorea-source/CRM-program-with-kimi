export const APP_NAME = "Forever Study";
export const SESSION_COOKIE = "forever_session";
/** Hard limit for one login; the cookie itself is dropped when the browser closes. */
export const SESSION_DURATION_SECONDS = 60 * 60 * 12;
/** Shared office computers: a session left untouched this long must log in again. */
export const SESSION_IDLE_MINUTES = 60;
