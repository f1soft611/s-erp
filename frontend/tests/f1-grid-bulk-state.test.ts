import { describe, expect, it } from 'vitest';
import { createGridData, insertGridRow, markRowsDeleted, updateGridRow, updateGridRows } from '../src/shared/components/f1-grid/state/GridState';

describe('일괄 행 변경 상태', () => {
  it('기존 변경과 삽입·삭제 상태를 유지하며 각 행의 변경 추적을 동일하게 처리한다', () => {
    const rows = [{ id: '1', value: 'A' }, { id: '2', value: 'B' }, { id: '3', value: 'C' }];
    let data = createGridData(rows, 'id');
    data = updateGridRow(data, 'id', '1', { value: 'X' });
    data = insertGridRow(data, { id: '4', value: 'D' }, 'id', 3);
    data = markRowsDeleted(data, 'id', ['3']);
    const updates = [
      { id: '1', changes: { value: 'A' } },
      { id: '2', changes: { value: 'X' } },
      { id: '2', changes: { value: 'B' } },
      { id: '3', changes: { value: 'X' } },
      { id: '4', changes: { value: 'X' } },
    ];
    const expected = updates.reduce((current, update) =>
      updateGridRow(current, 'id', update.id, update.changes), data);
    const actual = updateGridRows(data, 'id', updates);
    expect(actual).toEqual(expected);
    expect(data.rows).toEqual([{ id: '1', value: 'X' }, rows[1], rows[2], { id: '4', value: 'D' }]);
  });

  it('대량의 선택 행도 변경 추적에 모두 반영한다', () => {
    const rows = Array.from({ length: 10_000 }, (_, i) => ({ id: String(i), value: 'A' }));
    const data = createGridData(rows, 'id');
    const next = updateGridRows(data, 'id', rows.map((row) => ({ id: row.id, changes: { value: 'B' } })));
    expect(next.changedIds.size).toBe(10_000);
    expect(next.rows.every((row) => row.value === 'B')).toBe(true);
    expect(data.changedIds.size).toBe(0);
  });
});
