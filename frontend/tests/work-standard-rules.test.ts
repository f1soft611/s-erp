import { describe, expect, it } from 'vitest';
import {
  classifyItem,
  applyInputOrderSelection,
  closePreviousEndDate,
  deriveInputMaterials,
  expandInputOrderToRowIds,
  findInputOrderCaseVariants,
  findUnlinkedFormulaRows,
  hasNewerGroupRevision,
  isProcessRowEditable,
  linkState,
  mergeProcessRows,
  normalizeInputOrder,
  pickSelfProcessRows,
  pruneInputLinks,
  validateInputOrder,
  validateRevision,
  validateWorkStandard,
} from '../src/pages/co/work-standard/services/workStandardRules';
import { createEmptyProcessRow } from '../src/pages/co/work-standard/data/workStandardProcess';
import { createEmptyWorkStandardHeader } from '../src/pages/co/work-standard/data/workStandard.data';
import { createFormulaRow } from '../src/pages/co/work-standard/data/workStandardFormula';
import type {
  WorkStandardFormulaRow,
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
  const hundredPercentRow = {
    rowId: 'full',
    inputOrder: '가',
    materialId: 1,
    materialCode: 'MAT-1',
    materialName: '원료',
    spec: '',
    unit: 'kg',
    contentWeight: 10,
    contentPercent: 100,
    bomType: 'PURCHASE',
    materialDissolving: false,
  };

  const baseHeader = {
    ...createEmptyWorkStandardHeader(),
    materialId: 10,
    materialCode: '100',
    materialName: '품목',
    changeType: 'NEW',
    establishedDt: '2026-01-01',
    managementNo: 'A-1',
    applyStartDt: '2026-12-02',
  };

  it('requires a weight for existing rows and a positive total', () => {
    const input = { header: baseHeader, kind: 'single' as const, processRows: [] };
    expect(validateWorkStandard({
      ...input, formulaRows: [{ ...hundredPercentRow, contentWeight: null }],
    })).toContain('배합비 1행: 중량을 입력해 주세요.');
    expect(validateWorkStandard({
      ...input, formulaRows: [{ ...hundredPercentRow, contentWeight: 0 }],
    })).toContain('배합비 중량 합계는 0보다 커야 합니다.');
  });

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
      formulaRows: [hundredPercentRow],
    });
    expect(messages).toEqual([
      '품목을 선택해 주세요.',
      '관리번호를 입력해 주세요.',
      '적용시작일을 입력해 주세요.',
      '제정일자를 입력해 주세요.',
    ]);
  });

  it('requires 제정일자 only for a new standard; a saved one (with a number) is not asked again', () => {
    const input = { kind: 'single' as const, processRows: [], formulaRows: [hundredPercentRow] };
    expect(validateWorkStandard({ ...input, header: { ...baseHeader, establishedDt: '' } }))
      .toEqual(['제정일자를 입력해 주세요.']);
    expect(validateWorkStandard({ ...input, header: { ...baseHeader, establishedDt: '', workStandardNo: 'WS-1' } }))
      .toEqual([]);
  });

  it('treats a whitespace-only 관리번호 as missing and still requires a change type', () => {
    const messages = validateWorkStandard({
      header: { ...baseHeader, managementNo: '   ', changeType: '' },
      kind: 'single',
      processRows: [],
      formulaRows: [hundredPercentRow],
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
      contentWeight: null,
      contentPercent: 0,
      bomType: '',
      materialDissolving: false,
    }];
    const input = { header: baseHeader, processRows: [], formulaRows: badFormula };
    expect(validateWorkStandard({ ...input, kind: 'child' })).toEqual([]);
    expect(validateWorkStandard({ ...input, kind: 'group' })).toEqual([
      '배합비 1행: 투입순서를 입력해 주세요.',
      '배합비 1행: 원료를 선택해 주세요.',
      '배합비 1행: 중량을 입력해 주세요.',
      '배합비 함량 합계는 100%여야 합니다. (현재 0%)',
    ]);
  });

  describe('formula total', () => {
    const formulaRow = (rowId: string, contentPercent: number, extra: Record<string, unknown> = {}) => ({
      rowId,
      inputOrder: rowId,
      materialId: 1,
      materialCode: 'MAT-1',
      materialName: '원료',
      spec: '',
      unit: 'kg',
      contentWeight: 1,
      contentPercent,
      bomType: 'PURCHASE',
      materialDissolving: false,
      ...extra,
    });
    const check = (kind: 'single' | 'group' | 'child', rows: ReturnType<typeof formulaRow>[]) =>
      validateWorkStandard({ header: baseHeader, kind, processRows: [], formulaRows: rows });

    it('rejects a total that is not exactly 100 and reports the current total', () => {
      expect(check('single', [formulaRow('가', 50), formulaRow('나', 49.99)])).toEqual([
        '배합비 함량 합계는 100%여야 합니다. (현재 99.99%)',
      ]);
      expect(check('group', [formulaRow('가', 60), formulaRow('나', 40.01)])).toEqual([
        '배합비 함량 합계는 100%여야 합니다. (현재 100.01%)',
      ]);
    });

    it('accepts decimals that sum to exactly 100 despite floating point error', () => {
      expect(check('single', [
        formulaRow('가', 33.33), formulaRow('나', 33.33), formulaRow('다', 33.34),
      ])).toEqual([]);
      expect(check('single', [formulaRow('가', 0.1), formulaRow('나', 0.2), formulaRow('다', 99.7)]))
        .toEqual([]);
    });

    it('rejects an empty formula for single and group items but not for a child item', () => {
      expect(check('single', [])).toEqual(['배합비 중량 합계는 0보다 커야 합니다.', '배합비 함량 합계는 100%여야 합니다. (현재 0%)']);
      expect(check('group', [])).toEqual(['배합비 중량 합계는 0보다 커야 합니다.', '배합비 함량 합계는 100%여야 합니다. (현재 0%)']);
      expect(check('child', [])).toEqual([]);
    });

    it('ignores read-only child rows when summing', () => {
      expect(check('single', [
        formulaRow('가', 100, { bomType: 'SEMI' }),
        formulaRow('가::1', 70, { readOnly: true, parentRowId: '가' }),
        formulaRow('가::2', 30, { readOnly: true, parentRowId: '가' }),
      ])).toEqual([]);
      expect(check('single', [
        formulaRow('가', 60, { bomType: 'SEMI' }),
        formulaRow('가::1', 40, { readOnly: true, parentRowId: '가' }),
      ])).toEqual(['배합비 함량 합계는 100%여야 합니다. (현재 60%)']);
    });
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
      contentWeight: 50,
      contentPercent: 50,
      bomType: '',
      materialDissolving: false,
    }));

    expect(validateWorkStandard({
      header: baseHeader,
      kind: 'group',
      processRows: [],
      formulaRows,
    })).toEqual([]);
  });
});

const formula = (rowId: string, inputOrder: string, materialName = rowId): WorkStandardFormulaRow => ({
  ...createFormulaRow(),
  rowId,
  inputOrder,
  materialName,
  materialCode: rowId,
  materialId: 1,
});
const linked = (rowId: string, ids: string[], processName = rowId): WorkStandardProcessRow => ({
  ...processRow(rowId, 'self', processName),
  inputFormulaRowIds: ids,
});

describe('input order rules', () => {
  it('trims and collapses whitespace like the server', () => {
    expect(normalizeInputOrder('  가   나\u00A0다　 ')).toBe('가 나 다');
  });

  it('rejects > , and labels longer than 100 characters after normalizing', () => {
    expect(validateInputOrder('가>나')).toBe("배합비 투입순서에는 '>' 또는 ','를 사용할 수 없습니다.");
    expect(validateInputOrder('가,나')).toBe("배합비 투입순서에는 '>' 또는 ','를 사용할 수 없습니다.");
    expect(validateInputOrder('가'.repeat(101))).toBe('배합비 투입순서는 100자 이하여야 합니다.');
    expect(validateInputOrder('가'.repeat(100))).toBeNull();
    expect(validateInputOrder(' 가  나 ')).toBeNull();
    expect(validateInputOrder('')).toBeNull();
  });

  it('reports labels that differ only by case or width', () => {
    const rows = [formula('f1', 'A'), formula('f2', 'a'), formula('f3', '가'), formula('f4', 'A')];
    expect(findInputOrderCaseVariants(rows)).toEqual([['A', 'a']]);
    expect(findInputOrderCaseVariants([formula('f1', '가'), formula('f2', '가')])).toEqual([]);
  });

  it('validateWorkStandard blocks a forbidden or overlong 투입순서', () => {
    const header = { ...createEmptyWorkStandardHeader(), materialId: 1, managementNo: 'M', changeType: 'X', applyStartDt: '2026-01-01', establishedDt: '2026-01-01' };
    const messages = validateWorkStandard({
      header,
      kind: 'single',
      processRows: [],
      formulaRows: [formula('f1', '가>나')],
    });
    expect(messages).toContain("배합비 1행: 배합비 투입순서에는 '>' 또는 ','를 사용할 수 없습니다.");
  });
});

describe('process input links', () => {
  const rows = [formula('f1', '가', '원료1'), formula('f2', '가', '원료2'), formula('f3', '나', '원료3')];

  it('expands a label to every formula row carrying it, in formula order', () => {
    expect(expandInputOrderToRowIds(rows, '가')).toEqual(['f1', 'f2']);
    expect(expandInputOrderToRowIds(rows, ' 나 ')).toEqual(['f3']);
    expect(expandInputOrderToRowIds(rows, '다')).toEqual([]);
  });

  it('derives the display from distinct current labels of linked rows in link order', () => {
    expect(deriveInputMaterials(rows, ['f1', 'f2', 'f3'])).toBe('가 > 나');
    // 배합비1 renamed 가 -> 다: link kept, display follows the current labels.
    const renamed = [formula('f1', '다'), formula('f2', '가'), formula('f3', '나')];
    expect(deriveInputMaterials(renamed, ['f1', 'f2', 'f3'])).toBe('다 > 가 > 나');
    expect(deriveInputMaterials(rows, ['gone', 'f3'])).toBe('나');
    expect(deriveInputMaterials(rows, [])).toBe('');
  });

  it('classifies a label as all / partial / none / other for a process row', () => {
    const p1 = linked('p1', ['f1', 'f2']);
    expect(linkState(rows, p1, '가')).toBe('all');
    expect(linkState(rows, linked('p1', ['f1']), '가')).toBe('partial');
    expect(linkState(rows, p1, '나')).toBe('none');
    const p2 = linked('p2', ['f3']);
    expect(linkState(rows, p1, '나', [p2])).toBe('other');
    expect(linkState(rows, p2, '가', [p1])).toBe('other');
  });

  it('lists formula rows no process links, including rows added later with an already linked label', () => {
    const p1 = linked('p1', ['f1', 'f2']);
    expect(findUnlinkedFormulaRows(rows, [p1]).map((row) => row.rowId)).toEqual(['f3']);
    const later = [...rows, formula('f4', '가', '나중 원료')];
    expect(findUnlinkedFormulaRows(later, [linked('p1', ['f1', 'f2', 'f3'])]).map((row) => row.rowId)).toEqual(['f4']);
  });

  it('removes the id of a deleted formula row from every process row', () => {
    const remaining = rows.filter((row) => row.rowId !== 'f2');
    const pruned = pruneInputLinks([linked('p1', ['f1', 'f2']), linked('p2', ['f3'])], remaining);
    expect(pruned.map((row) => row.inputFormulaRowIds)).toEqual([['f1'], ['f3']]);
  });
});

describe('applyInputOrderSelection', () => {
  const rows = [formula('f1', '가'), formula('f2', '가'), formula('f3', '나'), formula('f4', '다')];
  const none = { checked: [], unchecked: [] };

  it('keeps every existing link for labels the user did not toggle', () => {
    const p1 = linked('p1', ['f1', 'f3']);
    const p2 = linked('p2', ['f2']);
    expect(applyInputOrderSelection(rows, p1, [p2], none)).toEqual(['f1', 'f3']);
  });

  it('checking a label adds only its rows that no other process uses, keeping own ones', () => {
    const p1 = linked('p1', ['f1']);
    expect(applyInputOrderSelection(rows, p1, [], { checked: ['가'], unchecked: [] })).toEqual(['f1', 'f2']);
    const p2 = linked('p2', ['f2']);
    expect(applyInputOrderSelection(rows, p1, [p2], { checked: ['가'], unchecked: [] })).toEqual(['f1']);
    expect(applyInputOrderSelection(rows, linked('p1', []), [p2], { checked: ['가'], unchecked: [] })).toEqual(['f1']);
  });

  it('unchecking removes only this process rows of that label', () => {
    const p1 = linked('p1', ['f1', 'f2', 'f3']);
    expect(applyInputOrderSelection(rows, p1, [], { checked: [], unchecked: ['가'] })).toEqual(['f3']);
  });

  it('orders links by label first appearance in the formula, then formula order', () => {
    const p1 = linked('p1', ['f3']);
    expect(applyInputOrderSelection(rows, p1, [], { checked: ['다', '가'], unchecked: [] })).toEqual(['f1', 'f2', 'f3', 'f4']);
  });
});
