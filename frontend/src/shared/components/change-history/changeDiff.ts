export type DiffKind = 'added' | 'removed' | 'changed' | 'same';

export type DiffRow = { path: string; kind: DiffKind; before: unknown; after: unknown };

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * 객체 배열 요소의 비교 키. 모든 요소가 중복 없는 lineNo를 가지면 lineNo(`details[2]`),
 * 아니면 1부터 시작하는 순번(`details[#2]`)으로 맞춘다.
 */
function elementKeys(items: unknown[]): string[] {
  const lineNos = items.map((item) => (isPlainObject(item) && item.lineNo != null ? String(item.lineNo) : null));
  const usable = lineNos.every((key) => key !== null) && new Set(lineNos).size === lineNos.length;
  return usable ? (lineNos as string[]) : items.map((_item, index) => `#${index + 1}`);
}

function flatten(value: unknown, path: string, out: Map<string, unknown>): void {
  if (isPlainObject(value)) {
    const keys = Object.keys(value);
    if (keys.length === 0) {
      if (path) out.set(path, value);
      return;
    }
    keys.forEach((key) => flatten(value[key], path ? `${path}.${key}` : key, out));
    return;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) {
      if (path) out.set(path, value);
      return;
    }
    const keys = elementKeys(value);
    value.forEach((item, index) => flatten(item, `${path}[${keys[index]}]`, out));
    return;
  }
  out.set(path, value);
}

const toMap = (snapshot: unknown): Map<string, unknown> => {
  const out = new Map<string, unknown>();
  if (snapshot !== null && snapshot !== undefined) flatten(snapshot, '', out);
  return out;
};

const isSame = (a: unknown, b: unknown) => (typeof a === 'object' && a !== null
  ? JSON.stringify(a) === JSON.stringify(b)
  : a === b);

/** 변경 전/후 스냅샷(JSON)을 키 단위로 비교한다. 등록은 before가, 삭제는 after가 없다. */
export function diffSnapshots(before: unknown, after: unknown): DiffRow[] {
  const beforeMap = toMap(before);
  const afterMap = toMap(after);
  const paths = [...beforeMap.keys(), ...[...afterMap.keys()].filter((path) => !beforeMap.has(path))];
  return paths.map((path) => {
    const hasBefore = beforeMap.has(path);
    const hasAfter = afterMap.has(path);
    const beforeValue = beforeMap.get(path);
    const afterValue = afterMap.get(path);
    if (!hasAfter) return { path, kind: 'removed', before: beforeValue, after: undefined };
    if (!hasBefore) return { path, kind: 'added', before: undefined, after: afterValue };
    return { path, kind: isSame(beforeValue, afterValue) ? 'same' : 'changed', before: beforeValue, after: afterValue };
  });
}

/** 숫자는 정수부에 천단위 콤마를 넣고 소수부는 자릿수를 그대로 유지한다(반올림하지 않는다). */
function formatNumber(value: number): string {
  const text = String(value);
  if (!/^-?\d+(\.\d+)?$/.test(text)) return text;
  const [integer, fraction] = text.split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

/** 비교 표에 보여 줄 값 문자열. ISO 날짜시간은 초 단위로, 숫자는 천단위 콤마로 표시한다. */
export function formatDiffValue(value: unknown, valueLabels?: Record<string, string>): string {
  if (value === undefined) return '';
  if (value === null) return '(없음)';
  if (Array.isArray(value) ? value.length === 0 : isPlainObject(value) && Object.keys(value).length === 0) return '(없음)';
  if (typeof value === 'string') {
    if (valueLabels && Object.prototype.hasOwnProperty.call(valueLabels, value)) return valueLabels[value];
    const dateTime = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.\d+)?$/.exec(value);
    return dateTime ? `${dateTime[1]} ${dateTime[2]}` : value;
  }
  if (typeof value === 'number') return formatNumber(value);
  return JSON.stringify(value);
}
