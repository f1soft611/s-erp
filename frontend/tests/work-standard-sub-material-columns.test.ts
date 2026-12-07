import { describe, expect, it } from 'vitest';
import { createSubMaterialColumns, createSubMaterialRow } from '../src/pages/co/work-standard/data/workStandardSubMaterial';

const BOM = [
  { value: 'SUB', label: '부재료' },
  { value: 'SET', label: '셋트제품' },
];
const PROCESS = [
  { value: '용해', label: '용해' },
  { value: '성형', label: '성형' },
];

describe('부재료 컬럼', () => {
  const columns = createSubMaterialColumns({
    disabled: false,
    onOpenMaterialPicker: () => {},
    processOptions: PROCESS,
    bomTypeOptions: BOM,
  });
  const byField = (field: string) => columns.find((column) => column.field === field);

  it('소모공정은 공정절차 공정 목록을, BOM구분은 공통코드 선택지를 쓴다', () => {
    expect(byField('consumeProcess')).toMatchObject({ type: 'select', options: PROCESS });
    expect(byField('bomType')).toMatchObject({ type: 'select', options: BOM });
  });

  it('유효기간 컬럼이 없고 새 행은 부재료(SUB) 코드로 시작한다', () => {
    expect(byField('validFrom')).toBeUndefined();
    expect(byField('validTo')).toBeUndefined();
    const row = createSubMaterialRow();
    expect(row.bomType).toBe('SUB');
    expect(row).not.toHaveProperty('validFrom');
  });
});
