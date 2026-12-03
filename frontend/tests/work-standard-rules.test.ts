import { describe, expect, it } from 'vitest';
import {
  classifyItem,
  closePreviousEndDate,
  hasNewerGroupRevision,
  isProcessRowEditable,
  mergeProcessRows,
  nextRevision,
  pickSelfProcessRows,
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
  it('starts at 1 and increments from the highest existing revision', () => {
    expect(nextRevision([])).toBe(1);
    expect(nextRevision([{ revision: 1 }, { revision: 3 }, { revision: 2 }])).toBe(4);
  });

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

  it('requires item, change type and apply start date while the server generates the number', () => {
    const messages = validateWorkStandard({
      header: createEmptyWorkStandardHeader(),
      kind: 'single',
      processRows: [],
      formulaRows: [],
      previous: null,
    });
    expect(messages).toEqual([
      '품목을 선택해 주세요.',
      '변경구분을 선택해 주세요.',
      '적용시작일을 입력해 주세요.',
    ]);
  });

  it('rejects an end date before the start date', () => {
    const messages = validateWorkStandard({
      header: { ...baseHeader, applyEndDt: '2026-12-01' },
      kind: 'single',
      processRows: [],
      formulaRows: [],
      previous: null,
    });
    expect(messages).toContain('적용종료일은 적용시작일 이후여야 합니다.');
  });

  it('requires a start date after the previous revision when revising', () => {
    const messages = validateWorkStandard({
      header: baseHeader,
      kind: 'single',
      processRows: [],
      formulaRows: [],
      previous: { revision: 1, applyStartDt: '2026-12-02' },
    });
    expect(messages).toContain('개정 적용시작일은 이전 Revision 적용시작일(2026-12-02) 이후여야 합니다.');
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
      previous: null,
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
    const input = { header: baseHeader, processRows: [], formulaRows: badFormula, previous: null };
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
      previous: null,
    })).toEqual([]);
  });
});
