import { describe, expect, it } from 'vitest';
import {
  applyItemGridLock,
  buildGroupColumns,
  isCommonCodeGroupLocked,
  LOCKED_GROUP_NOTICE,
} from '../src/pages/co/master/common-code/data/commonCodeManagementGrid';
import {
  buildCommonCodeBatchPayload,
  toGroupRow,
} from '../src/pages/co/master/common-code/services/commonCodeManagement.service';
import type {
  CommonCodeGroupRow,
  CommonCodeItemRow,
} from '../src/pages/co/master/common-code/types/commonCodeManagement.types';
import type { F1GridColumn } from '../src/shared/components/f1-grid';

const group = (codeLockYn?: 'Y' | 'N'): CommonCodeGroupRow => ({
  id: '1',
  groupCode: 'SALES_STATUS',
  groupNm: '영업 상태',
  moduleCd: 'SALES',
  parentGroupId: null,
  groupDc: '',
  sortOrder: 1,
  useAt: 'Y',
  codeLockYn,
});

describe('common code group lock', () => {
  it('maps codeLockYn from the API and treats anything but Y as unlocked', () => {
    expect(toGroupRow({ commonCodeGroupId: 1, codeLockYn: 'Y' }).codeLockYn).toBe('Y');
    expect(toGroupRow({ commonCodeGroupId: 1, codeLockYn: 'n' }).codeLockYn).toBe('N');
    expect(toGroupRow({ commonCodeGroupId: 1 }).codeLockYn).toBe('N');
  });

  it('never sends codeLockYn to the server in a batch save', () => {
    const row = group('Y');
    const payload = buildCommonCodeBatchPayload({
      groups: { insertedRows: [row], updatedRows: [row], deletedRows: [row] },
      items: { insertedRows: [], updatedRows: [], deletedRows: [] },
    });

    for (const rows of [
      payload.groups.insertedRows,
      payload.groups.updatedRows,
      payload.groups.deletedRows,
    ]) {
      expect(rows[0]).not.toHaveProperty('codeLockYn');
      expect(rows[0]).toMatchObject({ id: '1', groupCode: 'SALES_STATUS' });
    }
  });

  it('detects locked groups only for the exact Y value', () => {
    expect(isCommonCodeGroupLocked(group('Y'))).toBe(true);
    expect(isCommonCodeGroupLocked(group('N'))).toBe(false);
    expect(isCommonCodeGroupLocked(group())).toBe(false);
    expect(isCommonCodeGroupLocked(null)).toBe(false);
    expect(isCommonCodeGroupLocked(undefined)).toBe(false);
  });

  it('keeps name, sort order, abbreviation and note editable but locks code, use flag and parent in a locked group', () => {
    const columns: F1GridColumn<CommonCodeItemRow>[] = [
      { field: 'itemCode', headerName: '상세코드', editable: true },
      { field: 'itemNm', headerName: '상세코드명', editable: true },
      { field: 'parentItemNm', headerName: '상위코드명', editable: () => true },
      { field: 'useAt', headerName: '사용여부', type: 'checkbox' },
      { field: 'sortOrder', headerName: '정렬순서', editable: true },
      { field: 'itemNmAbbr', headerName: '약어', editable: true },
      { field: 'itemDc', headerName: '비고', editable: true },
    ];

    const locked = applyItemGridLock(columns, true);
    const byField = (field: string) => locked.find((column) => column.field === field)!;

    for (const field of ['itemCode', 'parentItemNm', 'useAt']) {
      expect(byField(field).editable).toBe(false);
    }
    for (const field of ['itemNm', 'sortOrder', 'itemNmAbbr', 'itemDc']) {
      expect(byField(field).editable).toBe(true);
    }
    expect(applyItemGridLock(columns, false)).toBe(columns);
  });

  it('makes the group code uneditable only on locked group rows', () => {
    const groupCode = buildGroupColumns().find((column) => column.field === 'groupCode')!;
    const editable = groupCode.editable as (row: CommonCodeGroupRow) => boolean;

    expect(typeof editable).toBe('function');
    expect(editable(group('Y'))).toBe(false);
    expect(editable(group('N'))).toBe(true);
    expect(editable(group())).toBe(true);
  });

  it('adds a lock checkbox column that only a platform admin can edit', () => {
    const readOnly = buildGroupColumns().find((c) => c.field === 'codeLockYn');
    const admin = buildGroupColumns([], { canEditLock: true }).find(
      (c) => c.field === 'codeLockYn',
    );

    expect(readOnly).toMatchObject({
      headerName: '잠금',
      type: 'checkbox',
      editable: false,
      syncWithTreeCheckbox: false,
    });
    expect(admin?.editable).toBe(true);
    const patch = admin?.onValueChange as (row: unknown, v: unknown) => unknown;
    expect(patch(group('N'), true)).toEqual({ codeLockYn: 'Y' });
    expect(patch(group('Y'), false)).toEqual({ codeLockYn: 'N' });
  });

  it('keeps codeLockYn in the batch payload only when includeCodeLock is set', () => {
    const row = group('Y');
    const changes = {
      groups: { insertedRows: [row], updatedRows: [row], deletedRows: [] },
      items: { insertedRows: [], updatedRows: [], deletedRows: [] },
    };

    const kept = buildCommonCodeBatchPayload(changes, { includeCodeLock: true });
    expect(kept.groups.insertedRows[0]).toHaveProperty('codeLockYn', 'Y');
    expect(kept.groups.updatedRows[0]).toHaveProperty('codeLockYn', 'Y');
    const pasted = { ...row, codeLockYn: true as unknown as 'Y' };
    const normalized = buildCommonCodeBatchPayload(
      {
        groups: { insertedRows: [pasted], updatedRows: [pasted], deletedRows: [] },
        items: changes.items,
      },
      { includeCodeLock: true },
    );
    expect(normalized.groups.updatedRows[0]).toHaveProperty('codeLockYn', 'Y');
    expect(
      buildCommonCodeBatchPayload(changes).groups.updatedRows[0],
    ).not.toHaveProperty('codeLockYn');
  });

  it('explains what remains editable in a locked group', () => {
    expect(LOCKED_GROUP_NOTICE).toBe(
      '잠긴 그룹입니다. 이름·정렬순서·약어·비고만 수정할 수 있습니다.',
    );
  });
});
