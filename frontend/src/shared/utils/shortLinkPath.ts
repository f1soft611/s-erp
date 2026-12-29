export function resolveShortLinkReturnPath(value: unknown): string | null {
  return typeof value === 'string' && /^\/s\/(?:[1-9]\d{0,9}~)?[A-Za-z0-9_-]{21}[AQgw]$/.test(value) ? value : null;
}

const PASSWORD_CHANGE_RETURN_KEY = 's-erp-short-link-return';

export function saveShortLinkReturnAfterPasswordChange(path: unknown): void {
  const valid = resolveShortLinkReturnPath(path);
  try {
    if (valid) sessionStorage.setItem(PASSWORD_CHANGE_RETURN_KEY, valid);
    else sessionStorage.removeItem(PASSWORD_CHANGE_RETURN_KEY);
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

export function readShortLinkReturnAfterPasswordChange(): string | null {
  try {
    return resolveShortLinkReturnPath(sessionStorage.getItem(PASSWORD_CHANGE_RETURN_KEY));
  } catch {
    return null;
  }
}

export function clearShortLinkReturnAfterPasswordChange(): void {
  try {
    sessionStorage.removeItem(PASSWORD_CHANGE_RETURN_KEY);
  } catch {
    // Storage can be unavailable in private browsing.
  }
}
