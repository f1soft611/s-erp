import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import AddIcon from '@mui/icons-material/Add';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import { Alert, Box, Button, Typography } from '@mui/material';
import {
  F1Tree,
  type F1GridChanges,
  type F1GridOption,
  type F1GridRowId,
  type F1TreeRef,
} from '../../../../shared/components/f1-grid';
import { MaterialSelectDialog, type MaterialPickerOption } from '../../../../shared/components/material-picker';
import { WorkStandardGridHeader } from './WorkStandardGridHeader';
import { PageMessageSlot } from '../../../../shared/components/PageMessageSlot';
import {
  calculateFormulaPercentages,
  createFormulaColumns,
  createFormulaRow,
  duplicateFormulaRow,
  toFormulaMaterialPatch,
  resolveActiveFormulaRows,
} from '../data/workStandardFormula';
import { usePolicyDecimalStatus } from '../../../../shared/components/f1-grid/core/gridDecimalPolicyContext';
import { getDecimalColumnContract, resolveDecimalColumn } from '../../../../shared/services/decimalColumnContract';
import { BOM_TYPE_SEMI } from '../data/workStandard.data';
import { fetchSemiFormula } from '../services/workStandard.service';
import { findInputOrderCaseVariants } from '../services/workStandardRules';
import type { WorkStandardFormulaRow } from '../types/workStandard.types';

type Props = {
  rows: WorkStandardFormulaRow[];
  disabled?: boolean;
  /** 읽기 전용 사유 안내(품규가 품군 배합비를 볼 때). 있으면 행 추가·삭제를 숨긴다. */
  readOnlyNotice?: string;
  /** BOM 구분(공통코드 WORK_STANDARD_BOM_TYPE) 선택지. */
  bomTypeOptions: F1GridOption[];
  onRowsChange?: (rows: WorkStandardFormulaRow[], dirty: boolean) => void;
};

/** 반제품 행 하나의 하위 배합비 조회 상태. 읽기 전용이며 저장하지 않는다. */
type SemiChildren = {
  materialId: number;
  status: 'loading' | 'ready' | 'error';
  rows: WorkStandardFormulaRow[];
};

const COLLAPSED_BY_DEFAULT: F1GridRowId[] = [];
const SUMMARY_FEATURES: { ftype: 'summary'; dock: 'top' | 'bottom' }[] = [{ ftype: 'summary', dock: 'bottom' }];
const isOwnRow = (row: WorkStandardFormulaRow) => !row.readOnly;
const isReadOnlyRow = (row: WorkStandardFormulaRow) => Boolean(row.readOnly);

/** 저장 대상 필드만으로 만든 비교 키. 변경 여부 판단과 중복 통지 방지에 쓴다. */
function formulaRowsKey(rows: WorkStandardFormulaRow[]): string {
  return rows
    .map((row) =>
      [row.rowId, row.inputOrder, row.materialId, row.contentWeight, row.contentPercent, row.bomType, row.materialDissolving].join('\u0001'),
    )
    .join('\u0002');
}

type FormulaPickerTarget =
  | { kind: 'row'; rowId: F1GridRowId }
  | { kind: 'cell'; applyPatch: (changes: Partial<WorkStandardFormulaRow>) => void }
  | { kind: 'add' };

export function WorkStandardFormulaTab({
  rows,
  disabled = false,
  readOnlyNotice,
  bomTypeOptions,
  onRowsChange,
}: Props) {
  const gridRef = useRef<F1TreeRef<WorkStandardFormulaRow> | null>(null);
  const decimalStatus = usePolicyDecimalStatus();
  const percentRule = useMemo(() => decimalStatus.rule
    ? resolveDecimalColumn(getDecimalColumnContract('co.workStandard').contentPercent, decimalStatus.rule)
    : undefined, [decimalStatus.rule]);
  const [selectedRowIds, setSelectedRowIds] = useState<F1GridRowId[]>([]);
  const [pickerTarget, setPickerTarget] = useState<FormulaPickerTarget | null>(null);
  const locked = disabled || Boolean(readOnlyNotice);
  // F1Grid는 편집 중인 변경이 있으면 rows prop 변경(하위 행 주입·제거)을 반영하지 않는다.
  // 그래서 하위 배합비가 바뀔 때는 현재 입력값을 새 기준으로 삼아 트리를 다시 만든다(rebase).
  const [baseRows, setBaseRows] = useState(rows);
  const [gridKey, setGridKey] = useState(0);
  const [liveRows, setLiveRows] = useState(rows);
  const liveRowsRef = useRef(rows);
  const lastEmitKey = useRef<string | null>(null);
  const caseVariants = useMemo(() => findInputOrderCaseVariants(liveRows), [liveRows]);
  const [semiChildren, setSemiChildren] = useState<Record<string, SemiChildren>>({});
  const [semiError, setSemiError] = useState<string | null>(null);
  const semiRequests = useRef(new Map<string, { materialId: number; token: number }>());
  const semiTokenSeq = useRef(0);
  const appliedChildrenKey = useRef('');
  const originalKey = useMemo(() => formulaRowsKey(rows), [rows]);

  const emitRows = useCallback(
    (next: WorkStandardFormulaRow[]) => {
      const key = formulaRowsKey(next);
      liveRowsRef.current = next;
      setLiveRows(next);
      if (lastEmitKey.current === key) return;
      lastEmitKey.current = key;
      onRowsChange?.(next, key !== originalKey);
    },
    [onRowsChange, originalKey],
  );

  const rebase = useCallback((next: WorkStandardFormulaRow[]) => {
    setBaseRows(next);
    setGridKey((current) => current + 1);
  }, []);

  // 반제품 행의 하위 배합비를 조회한다. 행·원료가 바뀌면 이전 응답은 토큰으로 버린다.
  const syncSemiChildren = useCallback((active: WorkStandardFormulaRow[]) => {
    const wanted = new Map<string, number>();
    active.forEach((row) => {
      if (row.bomType === BOM_TYPE_SEMI && row.materialId !== null) wanted.set(row.rowId, row.materialId);
    });
    const requests = semiRequests.current;
    const dropped: string[] = [];
    requests.forEach((_value, rowId) => {
      if (!wanted.has(rowId) || requests.get(rowId)?.materialId !== wanted.get(rowId)) {
        requests.delete(rowId);
        dropped.push(rowId);
      }
    });
    if (dropped.length > 0) {
      setSemiChildren((current) => {
        const next = { ...current };
        dropped.forEach((rowId) => delete next[rowId]);
        return next;
      });
    }
    wanted.forEach((materialId, rowId) => {
      if (requests.get(rowId)?.materialId === materialId) return;
      const token = ++semiTokenSeq.current;
      requests.set(rowId, { materialId, token });
      setSemiChildren((current) => ({ ...current, [rowId]: { materialId, status: 'loading', rows: [] } }));
      const isCurrent = () => requests.get(rowId)?.token === token;
      void fetchSemiFormula(materialId)
        .then((children) => {
          if (!isCurrent()) return;
          setSemiError(null);
          setSemiChildren((current) => ({
            ...current,
            [rowId]: {
              materialId,
              status: 'ready',
              rows: children.map((child) => ({ ...child, rowId: `${rowId}::${child.rowId}`, parentRowId: rowId })),
            },
          }));
        })
        .catch((cause: unknown) => {
          if (!isCurrent()) return;
          setSemiError(cause instanceof Error ? cause.message : '반제품 배합비를 불러오지 못했습니다.');
          setSemiChildren((current) => ({ ...current, [rowId]: { materialId, status: 'error', rows: [] } }));
        });
    });
  }, []);

  // 원료풀기는 하위 배합비가 있는 반제품에서만 유지한다. 저장돼 있던 값은 건드리지 않고,
  // 사용자가 BOM 구분·원료를 바꾼 행(changedIds)과 하위 배합비가 없다고 확정된 반제품 행만 해제한다.
  const clearUnusableDissolving = useCallback(
    (active: WorkStandardFormulaRow[], children: Record<string, SemiChildren>, changedIds: Set<string>) =>
      active.map((row) => {
        if (!row.materialDissolving) return row;
        if (changedIds.has(row.rowId)) return { ...row, materialDissolving: false };
        if (row.bomType !== BOM_TYPE_SEMI || row.materialId === null) return row;
        const entry = children[row.rowId];
        const settledEmpty =
          entry?.materialId === row.materialId &&
          entry.status === 'ready' &&
          entry.rows.length === 0;
        return settledEmpty ? { ...row, materialDissolving: false } : row;
      }),
    [],
  );

  useEffect(() => {
    syncSemiChildren(liveRows);
  }, [liveRows, syncSemiChildren]);

  const childrenKey = useMemo(
    () =>
      Object.entries(semiChildren)
        .filter(([, entry]) => entry.status === 'ready')
        .map(([rowId, entry]) => `${rowId}=${entry.rows.map((row) => row.rowId).join(',')}`)
        .sort()
        .join('|'),
    [semiChildren],
  );

  // 하위 배합비가 바뀌었거나 원료풀기를 쓸 수 없게 되면 현재 입력값으로 트리를 다시 만든다.
  useEffect(() => {
    const current = liveRowsRef.current;
    // 조회 실패는 '하위 배합 없음'이 아니므로 저장된 값을 건드리지 않는다. 읽기 전용 화면에서도 지우지 않는다.
    const cleaned = locked ? current : clearUnusableDissolving(current, semiChildren, new Set());
    const cleanedChanged = cleaned.some((row, index) => row !== current[index]);
    if (!cleanedChanged && appliedChildrenKey.current === childrenKey) return;
    appliedChildrenKey.current = childrenKey;
    rebase(cleaned);
    if (cleanedChanged) emitRows(cleaned);
  }, [childrenKey, clearUnusableDissolving, emitRows, locked, rebase, semiChildren]);

  const treeRows = useMemo(
    () => [...baseRows, ...Object.values(semiChildren).flatMap((entry) => (entry.status === 'ready' ? entry.rows : []))],
    [baseRows, semiChildren],
  );
  const hasSemiChildren = treeRows.length > baseRows.length;
  const readOnlySelected = useMemo(() => {
    const readOnlyIds = new Set(treeRows.filter((row) => row.readOnly).map((row) => row.rowId));
    return selectedRowIds.some((id) => readOnlyIds.has(String(id)));
  }, [selectedRowIds, treeRows]);
  // 읽기 전용 하위 행이 선택된 채로는 Delete/Backspace로 지울 수 없다(메뉴는 deleteMenuDisabled로 막는다).
  const blockDeleteKey = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (readOnlySelected && (event.key === 'Delete' || event.key === 'Backspace')) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    [readOnlySelected],
  );
  const canDissolve = useCallback(
    (row: WorkStandardFormulaRow) => {
      const entry = semiChildren[row.rowId];
      return row.bomType === BOM_TYPE_SEMI && entry?.status === 'ready' && entry.rows.length > 0;
    },
    [semiChildren],
  );

  const openMaterialPicker = useCallback(
    (applyPatch: (changes: Partial<WorkStandardFormulaRow>) => void) => {
      setPickerTarget({ kind: 'cell', applyPatch });
    },
    [],
  );

  const openAddMaterialPicker = useCallback(() => {
    setPickerTarget({ kind: 'add' });
  }, []);

  const closeMaterialPicker = useCallback(() => {
    setPickerTarget(null);
  }, []);

  const openSelectedMaterialPicker = useCallback(() => {
    const [selectedRow] = gridRef.current?.getSelectedRows() ?? [];
    if (!selectedRow) return;
    setPickerTarget({ kind: 'row', rowId: selectedRow.rowId });
  }, []);

  const selectMaterial = useCallback(
    (option: MaterialPickerOption) => {
      if (pickerTarget === null) return;
      if (pickerTarget.kind === 'row') {
        gridRef.current?.setCellValue(pickerTarget.rowId, 'materialCode', option);
      } else if (pickerTarget.kind === 'cell') {
        pickerTarget.applyPatch(toFormulaMaterialPatch(option));
      }
      closeMaterialPicker();
    },
    [closeMaterialPicker, pickerTarget],
  );

  const addMaterialRows = useCallback(
    (options: MaterialPickerOption[]) => {
      const current = liveRowsRef.current;
      const knownIds = new Set(current.flatMap((row) => row.materialId === null ? [] : [row.materialId]));
      const additions = options.flatMap((option) => {
        if (knownIds.has(option.materialId)) return [];
        knownIds.add(option.materialId);
        return [{ ...createFormulaRow(), ...toFormulaMaterialPatch(option) }];
      });
      if (additions.length > 0) {
        const next = [...current, ...additions];
        rebase(next);
        emitRows(next);
      }
      closeMaterialPicker();
    },
    [closeMaterialPicker, emitRows, rebase],
  );

  const contentPercentById = useMemo(
    () => new Map(liveRows.map((row) => [row.rowId, row.contentPercent])),
    [liveRows],
  );
  const columns = useMemo(
    () =>
      createFormulaColumns({
        disabled: locked,
        weightEnabled: Boolean(percentRule),
        bomTypeOptions,
        canDissolve,
        getContentPercent: (row) => contentPercentById.get(row.rowId) ?? row.contentPercent,
        onOpenMaterialPicker: openMaterialPicker,
      }),
    [locked, percentRule, bomTypeOptions, canDissolve, contentPercentById, openMaterialPicker],
  );

  // 하위 행 추가는 없다. 어느 메뉴로든 최상위 원료 행만 추가한다.
  const treeContextMenu = useMemo(
    () => ({
      onAddRoot: openAddMaterialPicker,
      onAddChild: openAddMaterialPicker,
      addChildLabel: '원료 추가',
    }),
    [openAddMaterialPicker],
  );

  // F1Tree는 같은 선택을 새 배열로 반복 통지하므로 내용이 같으면 상태를 유지한다.
  const handleSelectionChange = useCallback((rowIds: F1GridRowId[]) => {
    setSelectedRowIds((current) =>
      current.length === rowIds.length && current.every((id, index) => id === rowIds[index]) ? current : rowIds,
    );
  }, []);

  const handleChangesChange = useCallback(
    (next: F1GridChanges<WorkStandardFormulaRow>) => {
      const active = resolveActiveFormulaRows(baseRows, next);
      // 읽기 전용 하위 행은 지울 수 없다. 삭제 표시가 되면 현재 입력값 기준으로 트리를 다시 만들어 되돌린다.
      if (next.deletedRows.some((row) => row.readOnly)) {
        rebase(active);
        emitRows(active);
        return;
      }
      const previousById = new Map(liveRowsRef.current.map((row) => [row.rowId, row]));
      const changedIds = new Set(
        active
          .filter((row) => {
            const previous = previousById.get(row.rowId);
            return previous !== undefined && (previous.bomType !== row.bomType || previous.materialId !== row.materialId);
          })
          .map((row) => row.rowId),
      );
      const cleaned = clearUnusableDissolving(active, semiChildren, changedIds);
      const percentages = percentRule
        ? calculateFormulaPercentages(cleaned.map((row) => row.contentWeight ?? null), percentRule)
        : null;
      const calculated = cleaned.map((row, index) => {
        const contentPercent = percentages?.[index] ?? previousById.get(row.rowId)?.contentPercent ?? row.contentPercent;
        return row.contentPercent === contentPercent ? row : { ...row, contentPercent };
      });
      // F1Tree는 투영이 바뀔 때마다 변경 사항을 다시 알린다. 내용이 같으면 상태를 갱신하지 않는다.
      if (formulaRowsKey(calculated) === formulaRowsKey(liveRowsRef.current)) return;
      if (cleaned.some((row, index) => row !== active[index])) rebase(calculated);
      emitRows(calculated);
    },
    [baseRows, clearUnusableDissolving, emitRows, percentRule, rebase, semiChildren],
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, minWidth: 0 }}>
      <PageMessageSlot>
        {decimalStatus.status === 'error' || decimalStatus.status === 'unmanaged'
          || (decimalStatus.status === 'ready' && !percentRule) ? (
            <Alert severity="error" sx={{ mb: 1 }}>
              소수점 정책을 확인할 수 없어 중량을 편집할 수 없습니다.
            </Alert>
          ) : null}
        {semiError ? (
          <Alert severity="warning" sx={{ mb: 1 }}>
            {semiError}
          </Alert>
        ) : null}
        {caseVariants.length > 0 && !readOnlyNotice ? (
          <Alert severity="warning" role="status" sx={{ mb: 1 }}>
            {`대소문자·전각 차이만 있는 투입순서가 있습니다(${caseVariants
              .map((variants) => variants.join(' / '))
              .join(', ')}). 서로 다른 투입순서로 구분됩니다.`}
          </Alert>
        ) : null}
        {readOnlyNotice ? (
          <Alert severity="info" sx={{ mb: 1 }}>
            {readOnlyNotice}
          </Alert>
        ) : null}
      </PageMessageSlot>
      <WorkStandardGridHeader
        title="배합비"
        description={readOnlyNotice ? '상위 품군에 등록된 배합비를 확인하세요.' : '원료를 추가하고 중량을 입력하면 함량이 자동 계산됩니다.'}
        testId="work-standard-formula-toolbar"
      >
        {readOnlyNotice ? null : (
          <>
          <Button
            size="small"
            variant="outlined"
            startIcon={<AddIcon fontSize="small" />}
            disabled={locked}
            onClick={openAddMaterialPicker}
          >
            원료 추가
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<SearchOutlinedIcon fontSize="small" />}
            disabled={locked || selectedRowIds.length !== 1}
            onClick={openSelectedMaterialPicker}
          >
            원료 선택
          </Button>
          </>
        )}
      </WorkStandardGridHeader>
      {hasSemiChildren ? (
        <Typography variant="caption" color="text.secondary" sx={{ mb: 1 }}>
          반제품 하위 배합비는 읽기 전용이며 저장되지 않습니다.
        </Typography>
      ) : null}
      <Box
        onKeyDownCapture={blockDeleteKey}
        sx={{ flex: '1 0 320px', minHeight: 320, minWidth: 0, overflow: 'hidden' }}
      >
        <F1Tree
          key={gridKey}
          ref={gridRef}
          ariaLabel="배합비 목록"
          storageKey="work-standard-formula-tree-v1"
          rows={treeRows}
          parentKey="parentRowId"
          treeColumn="materialName"
          defaultExpanded={COLLAPSED_BY_DEFAULT}
          isRowSelectable={isOwnRow}
          isDeleteDisabled={isReadOnlyRow}
          treeContextMenu={treeContextMenu}
          columns={columns}
          rowKey="rowId"
          createRow={createFormulaRow}
          createDuplicate={duplicateFormulaRow}
          onChangesChange={handleChangesChange}
          onSelectionChange={handleSelectionChange}
          showCheckbox={!locked}
          height="100%"
          minHeight={320}
          features={SUMMARY_FEATURES}
          allowAddRootInContextMenu={false}
          deleteMenuDisabled={readOnlySelected}
          allowAddRowInContextMenu={!locked}
          allowDuplicateRowInContextMenu={!locked}
          allowDeleteRowInContextMenu={!locked}
          disableContextMenu={locked}
          canExportExcel={false}
        />
      </Box>
      {pickerTarget?.kind === 'add' ? (
        <MaterialSelectDialog
          open={!locked}
          selectionMode="multiple"
          materialTypeCodes={['RAW']}
          onClose={closeMaterialPicker}
          onApply={addMaterialRows}
        />
      ) : (
        <MaterialSelectDialog
          open={pickerTarget !== null && !locked}
          materialTypeCodes={['RAW']}
          onClose={closeMaterialPicker}
          onChange={selectMaterial}
        />
      )}
    </Box>
  );
}
