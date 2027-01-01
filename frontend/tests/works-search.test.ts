import { describe, expect, it } from 'vitest';
import { createdDefaults, toFilters, toSearchFields } from '../src/pages/groupware/community/works/data/worksSearch';

const column = (columnId: number, name: string, type: string, extra: object = {}) =>
  ({ columnId, name, type, required: false, bulkEdit: false, options: [], autoFromColumnId: null, ...extra }) as never;
const columns = [
  column(1, '내용', 'TEXT'),
  column(2, '수량', 'NUMBER'),
  column(3, '점검일', 'DATE'),
  column(4, '상태', 'SELECT', { options: [{ id: 'a', name: '대기' }, { id: 'b', name: '완료' }] }),
  column(5, '담당자', 'USER'),
];

describe('Works 상세검색', () => {
  it('builds search fields from the table columns', () => {
    // 등록일이 먼저고, 나머지는 종류끼리 한 묶음이다.
    expect(toSearchFields(columns).map((field) => [field.group, field.field, field.label, field.type, field.required ?? false])).toEqual([
      ['등록일', 'created', '등록일', 'date', true],
      ['날짜', 'c3', '점검일', 'date', false],
      ['선택', 'c4', '상태', 'select', false],
      ['숫자', 'c2_from', '수량 최소', 'decimal', false],
      ['숫자', 'c2_to', '수량 최대', 'decimal', false],
      ['텍스트', 'c1', '내용', 'text', false],
      ['담당자·부서', 'c5', '담당자', 'text', false],
    ]);
    expect(toSearchFields(columns)[2].options).toEqual([{ value: 'a', label: '대기' }, { value: 'b', label: '완료' }]);
  });

  it('turns only the filled fields into conditions', () => {
    expect(toFilters(columns, {})).toEqual([]);
    expect(toFilters(columns, { c1: ' 필터 ', c2_from: 0, c2_to: '', c3: { from: '2026-12-01', to: '' }, c4: 'a,b', c5: '', gone: 'x' })).toEqual([
      { columnId: 1, value: '필터' },
      { columnId: 2, from: '0' },
      { columnId: 3, from: '2026-12-01' },
      { columnId: 4, values: ['a', 'b'] },
    ]);
  });

  it('searches the last month of created rows unless told otherwise', () => {
    expect(createdDefaults(new Date(2026, 2, 31))).toEqual({ created: { from: '2026-02-28', to: '2026-03-31' } });
  });
});
