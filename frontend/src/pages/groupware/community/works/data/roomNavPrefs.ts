export type NavPrefs = { recent: string[]; collapsed: string[] };

const RECENT_KEPT = 10;

// 테넌트마다 방·표 번호가 겹치므로 키에 테넌트코드를 함께 쓴다.
const storageKey = (tenantCode: string, userId: string) => `works-nav:${tenantCode}:${userId}`;
const strings = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);

export function loadNavPrefs(tenantCode: string, userId: string): NavPrefs {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey(tenantCode, userId)) ?? '{}') as Partial<NavPrefs>;
    return { recent: strings(stored.recent), collapsed: strings(stored.collapsed) };
  } catch {
    return { recent: [], collapsed: [] };
  }
}

export function saveNavPrefs(tenantCode: string, userId: string, prefs: NavPrefs): void {
  try {
    localStorage.setItem(storageKey(tenantCode, userId), JSON.stringify(prefs));
  } catch {
    // 저장소를 쓸 수 없어도 목록은 동작해야 한다.
  }
}

export const pushRecent = (recent: string[], key: string) =>
  [key, ...recent.filter((item) => item !== key)].slice(0, RECENT_KEPT);
