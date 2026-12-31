// Shown through the end of 7 January 2027, India Standard Time.
export const NEW_YEAR_END = Date.parse("2027-01-08T00:00:00+05:30");
const KEY = "lv_newyear_2027_shown";
export const NEW_YEAR_CLOSED = "lv:newyear-closed";

let active = false;
let seen = false;
let startedAt = 0;

export function isPrivatePath(path: string | null | undefined) {
  return path === "/visitors" || !!path?.startsWith("/visitors/");
}

export function isNewYearPending(path: string | null | undefined): boolean {
  if (typeof window === "undefined" || Date.now() >= NEW_YEAR_END) return false;
  if (isPrivatePath(path)) return false;
  if (active) return true;
  if (seen) return false;
  try {
    return window.sessionStorage.getItem(KEY) !== "1";
  } catch {
    return true;
  }
}

export function beginNewYear(): number {
  if (!active) {
    active = true;
    seen = true;
    startedAt = Date.now();
    try { window.sessionStorage.setItem(KEY, "1"); } catch {}
  }
  return startedAt;
}

export function endNewYear() {
  if (!active) return;
  active = false;
  window.dispatchEvent(new Event(NEW_YEAR_CLOSED));
}
