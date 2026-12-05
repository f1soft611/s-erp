import type { DefectItemRow } from '../types/processDefect.types';

/** 불량항목 관리 다이얼로그의 신규 행. */
export function createDefectItemRow(): DefectItemRow {
  return {
    id: `d:new-${crypto.randomUUID()}`,
    defectItemId: null,
    name: '',
    unitCode: '',
    useAt: 'Y',
    sortOrder: 0,
    linkedProcessCount: 0,
  };
}
