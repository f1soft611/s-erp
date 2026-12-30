import { describe, expect, it } from 'vitest';
import { applyUser, toBatch, toGridRows } from '../src/pages/groupware/community/works/data/worksRows';
import type { WorksColumn, WorksColumnType } from '../src/pages/groupware/community/works/types/works.types';

const col = (id: number, type: WorksColumnType, autoFrom: number | null = null): WorksColumn => ({
  columnId: id, name: `항목${id}`, type, required: false, options: [], autoFromColumnId: autoFrom,
});
const kim = { userId: 7, userNm: '김담당', departmentId: 3, departmentNm: '영업부' };

describe('applyUser', () => {
  const columns = [col(1, 'USER'), col(2, 'DEPARTMENT', 1), col(3, 'USER'), col(4, 'DEPARTMENT', 3)];

  it('fills the departments that follow the picked user column only', () => {
    expect(applyUser(columns, 1, kim)).toEqual({ c1: 7, c1__label: '김담당', c2: 3, c2__label: '영업부' });
  });

  it('empties the department when the user has none', () => {
    expect(applyUser(columns, 1, { ...kim, departmentId: null, departmentNm: '' })).toMatchObject({ c2: null, c2__label: '' });
  });

  it('empties both when the user is cleared', () => {
    expect(applyUser(columns, 1, null)).toEqual({ c1: null, c1__label: '', c2: null, c2__label: '' });
  });

  it('follows the first user column when the department has no source', () => {
    expect(applyUser([col(1, 'USER'), col(2, 'DEPARTMENT')], 1, kim)).toMatchObject({ c2: 3 });
  });
});

describe('toGridRows / toBatch', () => {
  const columns = [col(1, 'NUMBER'), col(2, 'USER')];

  it('keeps labels beside values and never sends them back', () => {
    const rows = toGridRows([{ rowId: 5, updatedAt: 't', values: { c1: 10, c2: 7 }, labels: { c2: '김담당' } }]);
    expect(rows[0]).toEqual({ id: '5', rowId: 5, updatedAt: 't', c1: 10, c2: 7, c2__label: '김담당' });

    const batch = toBatch({ insertedRows: [{ id: 'new', c1: 1.5 }], updatedRows: rows, deletedRows: rows }, columns);
    expect(batch.created).toEqual([{ values: { c1: '1.5', c2: null } }]);
    expect(batch.updated).toEqual([{ rowId: 5, updatedAt: 't', values: { c1: '10', c2: 7 } }]);
    expect(batch.deleted).toEqual([{ rowId: 5, updatedAt: 't' }]);
  });
});
