/**
 * localStorage that never throws: with storage blocked (Safari "Block all cookies",
 * some private modes) every call throws SecurityError, which would crash the page.
 * Blocked storage reads as empty and writes are dropped.
 */
export function storageGet(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function storageSet(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* blocked or full: the preference is not kept */ }
}

export function storageRemove(key: string): void {
  try { localStorage.removeItem(key); } catch { /* blocked: nothing stored to remove */ }
}
