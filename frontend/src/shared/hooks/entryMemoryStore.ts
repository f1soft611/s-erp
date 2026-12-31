/** 방문 기록 보관함의 저장소. 테스트 설정에서도 비우므로 다른 모듈을 import하지 않는다. */
const LIMIT = 40;
const entries = new Map<string, Map<string, unknown>>();

export function entryStore(key: string): Map<string, unknown> {
  let memory = entries.get(key);
  if (!memory) {
    memory = new Map();
    entries.set(key, memory);
    if (entries.size > LIMIT) entries.delete(entries.keys().next().value as string);
  }
  return memory;
}

export function clearEntryMemory(): void {
  entries.clear();
}
