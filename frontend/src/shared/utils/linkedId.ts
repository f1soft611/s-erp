/** 이동해 온 화면이 navigate state에서 대상 ID를 읽는다. 올바른 양의 정수가 아니면 null. */
export function readLinkedId(state: unknown, key: string): number | null {
  if (typeof state !== 'object' || state === null) return null;
  const value = (state as Record<string, unknown>)[key];
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : null;
}
