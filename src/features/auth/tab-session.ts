/**
 * Several staff members share one computer, so a session only counts in the
 * browser tab where the person actually typed their password. A tab opened
 * from a link or bookmark has an empty sessionStorage and must log in again.
 */
export const TAB_SESSION_KEY = "forever_tab_login";

export function markTabLoggedIn() {
  try {
    sessionStorage.setItem(TAB_SESSION_KEY, "1");
  } catch {}
}

export function isTabLoggedIn() {
  try {
    return sessionStorage.getItem(TAB_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

export function clearTabLogin() {
  try {
    sessionStorage.removeItem(TAB_SESSION_KEY);
  } catch {}
}
