import { describe, expect, it } from 'vitest';
import {
  WORK_STANDARD_STATUS_SEARCH_FIELDS,
  toWorkStandardFilters,
} from '../src/pages/co/work-standard/status/data/workStandardStatusSearch';
import { filterWorkStandards } from '../src/pages/co/work-standard/services/workStandard.service';
import { SAMPLE_WORK_STANDARDS } from '../src/pages/co/work-standard/data/workStandard.data';

describe('작업표준서 현황 배합 원료명 검색', () => {
  it('검색 영역에 배합 원료명 텍스트 칸이 있다', () => {
    const field = WORK_STANDARD_STATUS_SEARCH_FIELDS.find((item) => item.field === 'ingredientName');
    expect(field).toMatchObject({ label: '배합 원료명', type: 'text' });
  });

  it('입력한 원료명을 필터로 넘기고 빈 값은 보내지 않는다', () => {
    expect(toWorkStandardFilters('', { ingredientName: ' 우유 ' }).ingredientName).toBe('우유');
    expect(toWorkStandardFilters('', { ingredientName: '  ' }).ingredientName).toBeUndefined();
  });

  it('배합비에 해당 원료가 없는 작업표준서는 제외한다', () => {
    const withFormula = SAMPLE_WORK_STANDARDS.find((item) => item.formulaRows.length > 0);
    expect(withFormula).toBeDefined();
    const name = withFormula!.formulaRows[0].materialName;
    const filters = { keyword: '', latestOnly: false, ingredientName: name };
    const found = filterWorkStandards(SAMPLE_WORK_STANDARDS, filters);
    expect(found).toContain(withFormula);
    expect(found.every((item) => item.formulaRows.some((row) => row.materialName.includes(name)))).toBe(true);
    expect(filterWorkStandards(SAMPLE_WORK_STANDARDS, { ...filters, ingredientName: '존재하지않는원료zzz' })).toHaveLength(0);
  });
});
