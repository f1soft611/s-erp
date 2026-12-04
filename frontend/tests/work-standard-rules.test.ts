import { describe, expect, it } from 'vitest';
import {
  classifyItem,
  closePreviousEndDate,
  hasNewerGroupRevision,
  isProcessRowEditable,
  mergeProcessRows,
  pickSelfProcessRows,
  validateRevision,
  validateWorkStandard,
} from '../src/pages/co/work-standard/services/workStandardRules';
import { createEmptyProcessRow } from '../src/pages/co/work-standard/data/workStandardProcess';
import { createEmptyWorkStandardHeader } from '../src/pages/co/work-standard/data/workStandard.data';
import type {
  WorkStandardMaterialInfo,
  WorkStandardProcessRow,
} from '../src/pages/co/work-standard/types/workStandard.types';

const material = (
  materialId: number,
  parentAt: boolean,
  parentMaterialId: number | null,
): WorkStandardMaterialInfo => ({
  materialId,
  materialCode: String(materialId),
  materialName: `품목${materialId}`,
  spec: '',
  itemAccount: '반제품',
  parentAt,
  parentMaterialId,
});

const processRow = (
  rowId: string,
  source: 'group' | 'self',
  processName = rowId,
): WorkStandardProcessRow => ({ ...createEmptyProcessRow(source), rowId, processName });

describe('classifyItem', () => {
  const group = material(1, true, null);
  const child = material(2, false, 1);
  const single = material(3, false, null);
  const orphanChild = material(4, false, 3);
  const byId = new Map([group, child, single, orphanChild].map((item) => [item.materialId, item]));

  it('treats parent_at = Y as a group', () => {
    expect(classifyItem(group, byId)).toBe('group');
  });

  it('treats an item whose parent is a group as a child', () => {
    expect(classifyItem(child, byId)).toBe('child');
  });

  it('treats other items, including a child of a non-group parent, as single', () => {
    expect(classifyItem(single, byId)).toBe('single');
    expect(classifyItem(orphanChild, byId)).toBe('single');
    expect(classifyItem(material(5, false, 999), byId)).toBe('single');
  });

  it('keeps a group a group even if it has a parent', () => {
    expect(classifyItem(material(6, true, 1), byId)).toBe('group');
  });
});

describe('mergeProcessRows', () => {
  it('places group rows first, locked, followed by own rows with the original order kept', () => {
    const merged = mergeProcessRows(
      [processRow('g1', 'self'), processRow('g2', 'self')],
      [processRow('s1', 'group'), processRow('s2', 'group')],
    );
    expect(merged.map((row) => [row.rowId, row.source])).toEqual([
      ['g1', 'group'],
      ['g2', 'group'],
      ['s1', 'self'],
      ['s2', 'self'],
    ]);
  });

  it('works with no group rows', () => {
    expect(mergeProcessRows([], [processRow('s1', 'self')]).map((row) => row.source)).toEqual(['self']);
  });

  it('marks only own rows editable and extracts only own rows for saving', () => {
    const merged = mergeProcessRows([processRow('g1', 'self')], [processRow('s1', 'self')]);
    expect(merged.map(isProcessRowEditable)).toEqual([false, true]);
    expect(pickSelfProcessRows(merged).map((row) => row.rowId)).toEqual(['s1']);
  });
});

describe('revision', () => {
  it('closes the previous revision the day before the new start date', () => {
    expect(closePreviousEndDate('2026-12-02')).toBe('2026-12-01');
    expect(closePreviousEndDate('2026-03-01')).toBe('2026-02-28');
    expect(closePreviousEndDate('2027-01-01')).toBe('2026-12-31');
  });

  it('reports a newer group revision only when the group is ahead of the stored reference', () => {
    expect(hasNewerGroupRevision(2, 3)).toBe(true);
    expect(hasNewerGroupRevision(3, 3)).toBe(false);
    expect(hasNewerGroupRevision(null, 3)).toBe(false);
  });
});

describe('validateRevision', () => {
  const base = { managementNo: 'MGT-1', applyStartDt: '2026-11-01', revision: 2 };
  const sameNo = '새 버전의 관리번호를 입력해 주세요. 관리번호는 버전마다 달라야 합니다.';
  const lateStart = '적용시작일은 이전 버전(Rev 2)의 적용시작일보다 늦어야 합니다.';

  it('requires a different 관리번호 and a later 적용시작일 than the base revision', () => {
    expect(validateRevision({ managementNo: ' MGT-1 ', applyStartDt: '2026-11-01' }, base)).toEqual([sameNo, lateStart]);
    expect(validateRevision({ managementNo: '', applyStartDt: '' }, base)).toEqual([sameNo, lateStart]);
    expect(validateRevision({ managementNo: 'MGT-2', applyStartDt: '2026-10-31' }, base)).toEqual([lateStart]);
    expect(validateRevision({ managementNo: 'MGT-2', applyStartDt: '2026-11-02' }, base)).toEqual([]);
  });
});

describe('validateWorkStandard', () => {
  const baseHeader = {
    ...createEmptyWorkStandardHeader(),
    materialId: 10,
    materialCode: '100',
    materialName: '품목',
    changeType: 'NEW',
    managementNo: 'A-1',
    applyStartDt: '2026-12-02',
  };

  it('defaults a new header to 신규등록 with an empty server-issued number and 관리번호', () => {
    expect(createEmptyWorkStandardHeader()).toEqual(expect.objectContaining({
      workStandardNo: '',
      managementNo: '',
      changeTypeCode: 'NEW',
      changeType: '신규등록',
      changeReason: '',
    }));
    expect(createEmptyWorkStandardHeader()).not.toHaveProperty('materialTypeCode');
    expect(createEmptyWorkStandardHeader()).not.toHaveProperty('productCategory');
  });

  it('requires item, 관리번호 and apply start date while the server generates the 작업표준서 번호', () => {
    const messages = validateWorkStandard({
      header: createEmptyWorkStandardHeader(),
      kind: 'single',
      processRows: [],
      formulaRows: [],
    });
    expect(messages).toEqual([
      '품목을 선택해 주세요.',
      '관리번호를 입력해 주세요.',
      '적용시작일을 입력해 주세요.',
    ]);
  });

  it('treats a whitespace-only 관리번호 as missing and still requires a change type', () => {
    const messages = validateWorkStandard({
      header: { ...baseHeader, managementNo: '   ', changeType: '' },
      kind: 'single',
      processRows: [],
      formulaRows: [],
    });
    expect(messages).toEqual(['관리번호를 입력해 주세요.', '변경구분을 선택해 주세요.']);
  });

  it('rejects an end date before the start date', () => {
    const messages = validateWorkStandard({
      header: { ...baseHeader, applyEndDt: '2026-12-01' },
      kind: 'single',
      processRows: [],
      formulaRows: [],
    });
    expect(messages).toContain('적용종료일은 적용시작일 이후여야 합니다.');
  });

  it('requires process name and description for own process rows only', () => {
    const messages = validateWorkStandard({
      header: baseHeader,
      kind: 'child',
      processRows: [
        { ...processRow('a', 'self', ''), description: '설명' },
        { ...processRow('b', 'self', '투입'), description: '' },
        { ...processRow('g', 'group', ''), description: '' },
      ],
      formulaRows: [],
    });
    expect(messages).toEqual(['공정절차 1행: 공정명을 입력해 주세요.', '공정절차 2행: 작업설명을 입력해 주세요.']);
  });

  it('skips formula validation for a child item', () => {
    const badFormula = [{
      rowId: 'f',
      inputOrder: '',
      materialId: null,
      materialCode: '',
      materialName: '',
      spec: '',
      unit: '',
      contentPercent: 0,
      consumeProcess: '',
      bomType: '',
      materialDissolving: false,
      validFrom: '',
      validTo: '',
    }];
    const input = { header: baseHeader, processRows: [], formulaRows: badFormula };
    expect(validateWorkStandard({ ...input, kind: 'child' })).toEqual([]);
    expect(validateWorkStandard({ ...input, kind: 'group' })).toEqual([
      '배합비 1행: 투입순서를 입력해 주세요.',
      '배합비 1행: 원료를 선택해 주세요.',
    ]);
  });

  it('allows different ingredients to share a user-entered input order', () => {
    const formulaRows = ['원료 A', '원료 A-2'].map((materialName, index) => ({
      rowId: `formula-${index}`,
      inputOrder: '가',
      materialId: index + 1,
      materialCode: `MAT-${index + 1}`,
      materialName,
      spec: '',
      unit: 'kg',
      contentPercent: 50,
      consumeProcess: '',
      bomType: '',
      materialDissolving: false,
      validFrom: '',
      validTo: '',
    }));

    expect(validateWorkStandard({
      header: baseHeader,
      kind: 'group',
      processRows: [],
      formulaRows,
    })).toEqual([]);
  });
});
