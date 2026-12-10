import { describe, expect, it } from 'vitest';
import { diffSnapshots, formatDiffValue } from '../src/shared/components/change-history/changeDiff';

const byPath = (rows: ReturnType<typeof diffSnapshots>) => Object.fromEntries(rows.map((row) => [row.path, row]));

describe('diffSnapshots', () => {
  it('같은 값은 same, 다른 값은 changed, 한쪽에만 있으면 added/removed로 구분한다', () => {
    const rows = byPath(diffSnapshots(
      { remark: 'old', status: '수주등록', gone: 1 },
      { remark: 'new', status: '수주등록', fresh: 2 },
    ));
    expect(rows.remark).toMatchObject({ kind: 'changed', before: 'old', after: 'new' });
    expect(rows.status.kind).toBe('same');
    expect(rows.gone).toMatchObject({ kind: 'removed', before: 1 });
    expect(rows.fresh).toMatchObject({ kind: 'added', after: 2 });
  });

  it('등록(before 없음)은 모든 항목이 added, 삭제(after 없음)는 모든 항목이 removed다', () => {
    const created = diffSnapshots(null, { a: 1, b: { c: 2 } });
    expect(created.map((row) => [row.path, row.kind])).toEqual([['a', 'added'], ['b.c', 'added']]);
    const deleted = diffSnapshots({ a: 1 }, null);
    expect(deleted.map((row) => [row.path, row.kind])).toEqual([['a', 'removed']]);
  });

  it('null에서 값으로, 값에서 null로 바뀌면 changed다', () => {
    const rows = byPath(diffSnapshots({ x: null, y: 'v' }, { x: 'now', y: null }));
    expect(rows.x).toMatchObject({ kind: 'changed', before: null, after: 'now' });
    expect(rows.y).toMatchObject({ kind: 'changed', before: 'v', after: null });
  });

  it('중첩 객체 경로는 점으로 이어 붙인다', () => {
    const rows = byPath(diffSnapshots({ a: { b: { c: 1 } } }, { a: { b: { c: 2 } } }));
    expect(rows['a.b.c']).toMatchObject({ kind: 'changed', before: 1, after: 2 });
  });

  it('lineNo가 있는 객체 배열은 lineNo로 맞춘다(순서가 바뀌어도 같은 행끼리 비교)', () => {
    const before = { details: [{ lineNo: 1, qty: '2.00' }, { lineNo: 2, qty: '3.00' }] };
    const after = { details: [{ lineNo: 2, qty: '4.00' }, { lineNo: 1, qty: '2.00' }, { lineNo: 3, qty: '1.00' }] };
    const rows = byPath(diffSnapshots(before, after));
    expect(rows['details[1].qty'].kind).toBe('same');
    expect(rows['details[2].qty']).toMatchObject({ kind: 'changed', before: '3.00', after: '4.00' });
    expect(rows['details[3].qty']).toMatchObject({ kind: 'added', after: '1.00' });
  });

  it('lineNo가 없거나 중복이면 1부터 시작하는 순번(#n)으로 맞춘다', () => {
    const rows = byPath(diffSnapshots({ tags: [{ n: 'a' }, { n: 'b' }] }, { tags: [{ n: 'a' }] }));
    expect(rows['tags[#1].n'].kind).toBe('same');
    expect(rows['tags[#2].n'].kind).toBe('removed');
    const dup = diffSnapshots({ d: [{ lineNo: 1, v: 1 }, { lineNo: 1, v: 2 }] }, { d: [{ lineNo: 1, v: 1 }, { lineNo: 1, v: 2 }] });
    expect(dup.map((row) => row.path)).toEqual(['d[#1].lineNo', 'd[#1].v', 'd[#2].lineNo', 'd[#2].v']);
  });

  it('원시 값 배열과 빈 배열·빈 객체도 한 항목으로 비교한다', () => {
    const rows = byPath(diffSnapshots({ ids: [1, 2], empty: [], obj: {} }, { ids: [1, 3], empty: [], obj: {} }));
    expect(rows['ids[#1]'].kind).toBe('same');
    expect(rows['ids[#2]']).toMatchObject({ kind: 'changed', before: 2, after: 3 });
    expect(rows.empty.kind).toBe('same');
    expect(rows.obj.kind).toBe('same');
  });

  it('둘 다 비어 있으면 빈 목록이다', () => {
    expect(diffSnapshots(null, null)).toEqual([]);
    expect(diffSnapshots(undefined, {})).toEqual([]);
  });
});

describe('formatDiffValue', () => {
  it('문자열은 그대로, null은 (없음), 값이 없으면 빈 문자열, 나머지는 JSON으로 보여 준다', () => {
    expect(formatDiffValue('abc')).toBe('abc');
    expect(formatDiffValue(null)).toBe('(없음)');
    expect(formatDiffValue(undefined)).toBe('');
    expect(formatDiffValue(12.5)).toBe('12.5');
    expect(formatDiffValue(1234567)).toBe('1,234,567');
    expect(formatDiffValue(-1234567.125)).toBe('-1,234,567.125');
    expect(formatDiffValue(0)).toBe('0');
    expect(formatDiffValue(999)).toBe('999');
    expect(formatDiffValue(true)).toBe('true');
    expect(formatDiffValue([])).toBe('(없음)');
    expect(formatDiffValue({})).toBe('(없음)');
  });
});
