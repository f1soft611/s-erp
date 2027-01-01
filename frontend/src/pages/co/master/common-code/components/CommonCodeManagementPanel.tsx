import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type SyntheticEvent,
} from 'react';
import {
  Button,
  Box,
  Card,
  CardContent,
  List,
  ListItemButton,
  ListItemText,
  Typography,
} from '@mui/material';
import {
  buildCommonCodeBatchPayload,
  fetchCommonCodeItems,
  normalizeBatchSaveResponse,
  saveCommonCodeBatch,
} from '../services/commonCodeManagement.service';
import { decimalColumnOptions, getDecimalColumnContract } from '../../../../../shared/services/decimalColumnContract';
import Splitter from '../../../../../shared/components/Splitter';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { UnsavedChangesConfirmDialog } from '../../../../../shared/components/UnsavedChangesConfirmDialog';
import {
  F1Grid,
  F1Tree,
  type F1GridChanges,
  type F1GridColumn,
  type F1GridRef,
  type F1TreeRef,
} from '@f1soft/f1-grid';
import type {
  CommonCodeGroupRow,
  CommonCodeItemRow,
} from '../types/commonCodeManagement.types';
import type { CommonCodeModuleOption } from '../types/commonCodeManagement.types';
import {
  applyItemGridLock,
  buildGroupRowOrder,
  buildGroupColumns,
  getGroupDeleteBlockedMessage,
  getItemCodeValidationMessage,
  isCommonCodeGroupLocked,
  LOCKED_GROUP_NOTICE,
  normalizeRowId,
  resolveCreatedGroupIdMap,
} from '../data/commonCodeManagementGrid';

type CommonCodeManagementPanelProps = {
  groups: CommonCodeGroupRow[];
  moduleOptions?: CommonCodeModuleOption[];
  searchQuery?: string;
  highlightKeyword?: string;
  canExportExcel?: boolean;
  isPlatformAdmin?: boolean;
  onGroupsSaved?: (options?: { silent?: boolean }) => Promise<void> | void;
  onSaveSuccess?: (message: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onError?: (message: string) => void;
  commonCodeGridKey?: number;
  groupsLoading?: boolean;
  saving?: boolean;
  initialSelectedGroupId?: string;
  onSelectedGroupChange?: (groupId: string) => void;
  initialSelectedGroupRowIds?: string[];
  initialSelectedItemRowIds?: string[];
  onGroupRowSelectionChange?: (rowIds: Array<string | number>) => void;
  onItemRowSelectionChange?: (rowIds: Array<string | number>) => void;
  initialSplitterSize?: number;
  onSplitterSizeChange?: (size: number) => void;
};

export type CommonCodeManagementPanelHandle = {
  saveCurrentChanges: () => Promise<void>;
  deleteSelectedRows?: () => void;
  exportCurrentRows: () => void;
  getDirtyState?: () => boolean;
};

const emptyChanges = <T extends object>(): F1GridChanges<T> => ({
  insertedRows: [],
  updatedRows: [],
  deletedRows: [],
});

function reconcileSavedRows<T extends { id: string }>(
  rows: T[],
  changes: F1GridChanges<T>,
  savedRows: T[],
): T[] {
  const insertedIds = new Map(
    changes.insertedRows.map((row, index) => [row.id, index]),
  );
  return rows.map((row) => {
    const insertedIndex = insertedIds.get(row.id);
    const savedRow =
      insertedIndex === undefined
        ? savedRows.find((saved) => saved.id === row.id)
        : savedRows[insertedIndex];
    return savedRow ? { ...row, ...savedRow } : row;
  });
}

const createGroupRow = (): CommonCodeGroupRow => ({
  id: `new-common-group-${Date.now()}-${Math.random().toString(16).slice(2)}`,
  groupCode: '',
  groupNm: '',
  moduleCd: '',
  parentGroupId: null,
  groupDc: '',
  sortOrder: 0,
  useAt: 'Y',
  codeLockYn: 'N',
});

const createItemRow = (groupId: string): CommonCodeItemRow => ({
  id: `new-common-item-${Date.now()}-${Math.random().toString(16).slice(2)}`,
  groupId,
  itemCode: '',
  itemNm: '',
  parentItemId: null,
  parentItemNm: '',
  sortOrder: 0,
  itemNmAbbr: '',
  useAt: 'Y',
  itemDc: '',
});

const EMPTY_MODULE_OPTIONS: CommonCodeModuleOption[] = [];

const itemColumns = (
  parentPickerEnabled: boolean,
): F1GridColumn<CommonCodeItemRow>[] => [
  {
    field: 'id',
    type: 'rownumber',
    width: 60,
    headerName: '순번',
    headerAlign: 'center',
    align: 'center',
    pinned: 'left',
  },
  {
    field: 'itemCode',
    headerName: '상세코드',
    editable: true,
    required: false,
    width: 140,
  },
  {
    field: 'itemNm',
    headerName: '상세코드명',
    editable: true,
    required: true,
    flex: 1,
    width: 220,
  },
  {
    field: 'parentItemNm',
    headerName: '상위코드명',
    editable: () => parentPickerEnabled,
    width: 150,
    type: 'code',
    onOpenCodePicker: undefined,
  },
  {
    field: 'useAt',
    headerName: '사용여부',
    width: 100,
    type: 'checkbox',
    headerCheckbox: true,
    align: 'center',
    headerAlign: 'center',
    onValueChange: (_row, value) => ({
      useAt: value ? 'Y' : 'N',
    }),
  },
  {
    field: 'sortOrder',
    headerName: '정렬순서',
    editable: true,
    width: 100,
    ...decimalColumnOptions(getDecimalColumnContract('co.commonCode'), 'sortOrder'),
    align: 'right',
    headerAlign: 'center',
    min: 0,
    onValueChange: (_row, value) => ({
      sortOrder: Number(value ?? 0),
    }),
  },
  {
    field: 'itemNmAbbr',
    headerName: '약어',
    editable: true,
    width: 120,
  },
  {
    field: 'itemDc',
    headerName: '비고',
    editable: true,
    flex: 1,
    width: 220,
  },
];

export const CommonCodeManagementPanel = forwardRef<
  CommonCodeManagementPanelHandle,
  CommonCodeManagementPanelProps
>(function CommonCodeManagementPanel(
  {
    groups,
    moduleOptions = EMPTY_MODULE_OPTIONS,
    highlightKeyword,
    canExportExcel = false,
    isPlatformAdmin = false,
    onGroupsSaved,
    onSaveSuccess,
    onDirtyChange,
    onError,
    commonCodeGridKey = 0,
    groupsLoading = false,
    saving = false,
    initialSelectedGroupId = '',
    onSelectedGroupChange,
    initialSelectedGroupRowIds = [],
    initialSelectedItemRowIds = [],
    onGroupRowSelectionChange,
    onItemRowSelectionChange,
    initialSplitterSize = 600,
    onSplitterSizeChange,
  },
  ref,
) {
  const [selectedGroupId, setSelectedGroupId] = useState(
    initialSelectedGroupId,
  );
  const [itemRows, setItemRows] = useState<CommonCodeItemRow[]>([]);
  const [itemLoading, setItemLoading] = useState(false);
  const [itemError, setItemError] = useState('');
  const [itemGridKey, setItemGridKey] = useState(0);
  const [savedGroupBaseline, setSavedGroupBaseline] = useState<{
    source: CommonCodeGroupRow[];
    rows: CommonCodeGroupRow[];
  }>();
  const [groupBaselineKey, setGroupBaselineKey] = useState(0);
  const [parentPickerOpen, setParentPickerOpen] = useState(false);
  const [parentPickerOptions, setParentPickerOptions] = useState<
    CommonCodeItemRow[]
  >([]);
  const [groupGridDirty, setGroupGridDirty] = useState(false);
  const [itemGridDirty, setItemGridDirty] = useState(false);
  const [deletedGroupIds, setDeletedGroupIds] = useState<string[]>([]);
  const [deletedItemIds, setDeletedItemIds] = useState<string[]>([]);
  const [pendingGroupId, setPendingGroupId] = useState<string>();
  const [groupSwitchDialogOpen, setGroupSwitchDialogOpen] = useState(false);

  const treeRef = useRef<F1TreeRef<CommonCodeGroupRow>>(null);
  const gridRef = useRef<F1GridRef<CommonCodeItemRow>>(null);
  const parentPickerApplyRef = useRef<
    ((changes: Partial<CommonCodeItemRow>) => void) | null
  >(null);
  const itemRequestIdRef = useRef(0);
  const selectedGroupIdRef = useRef(selectedGroupId);
  const itemGridDirtyRef = useRef(false);
  const saveInFlightRef = useRef<Promise<void> | undefined>(undefined);
  const groupSelectionRestoredRef = useRef(false);
  const itemSelectionRestoredRef = useRef(false);

  useEffect(() => {
    itemSelectionRestoredRef.current = false;
  }, [selectedGroupId]);

  useEffect(() => {
    groupSelectionRestoredRef.current = false;
  }, [commonCodeGridKey, groupBaselineKey]);

  useEffect(() => {
    selectedGroupIdRef.current = selectedGroupId;
    onSelectedGroupChange?.(selectedGroupId);
  }, [onSelectedGroupChange, selectedGroupId]);

  const filteredGroups = useMemo(() => {
    return savedGroupBaseline?.source === groups
      ? savedGroupBaseline.rows
      : groups;
  }, [groups, savedGroupBaseline]);
  const groupRowOrder = useMemo(
    () => buildGroupRowOrder(moduleOptions),
    [moduleOptions],
  );

  useEffect(() => {
    if (!groupSelectionRestoredRef.current) {
      const selectedIds =
        initialSelectedGroupRowIds.length > 0
          ? initialSelectedGroupRowIds
          : initialSelectedGroupId
            ? [initialSelectedGroupId]
            : [];
      if (selectedIds.length === 0) {
        groupSelectionRestoredRef.current = true;
        return undefined;
      }
      const timerId = window.setTimeout(() => {
        treeRef.current?.setSelectedRowIds(selectedIds);
        groupSelectionRestoredRef.current = true;
      }, 50);
      return () => window.clearTimeout(timerId);
    }
    return undefined;
  }, [filteredGroups, initialSelectedGroupId, initialSelectedGroupRowIds]);

  useEffect(() => {
    if (
      !itemSelectionRestoredRef.current &&
      !itemLoading &&
      initialSelectedItemRowIds.length > 0
    ) {
      const timerId = window.setTimeout(() => {
        gridRef.current?.setSelectedRowIds(initialSelectedItemRowIds);
        itemSelectionRestoredRef.current = true;
      }, 50);
      return () => window.clearTimeout(timerId);
    }
    return undefined;
  }, [initialSelectedItemRowIds, itemLoading, itemRows]);

  const loadItemRows = useCallback(
    async (groupId: string, options: { silent?: boolean } = {}) => {
      const requestId = ++itemRequestIdRef.current;
      if (!groupId || groupId.startsWith('new-common-group-')) {
        setItemRows([]);
        setItemError('');
        itemGridDirtyRef.current = false;
        setItemGridDirty(false);
        setItemGridKey((current) => current + 1);
        if (!options.silent) {
          setItemLoading(false);
        }
        return;
      }

      if (!options.silent) {
        setItemLoading(true);
      }
      setItemError('');
      try {
        const result = await fetchCommonCodeItems(groupId);
        if (
          requestId !== itemRequestIdRef.current ||
          selectedGroupIdRef.current !== groupId
        ) {
          return;
        }
        setItemRows(result);
        itemGridDirtyRef.current = false;
        setItemGridDirty(false);
        setItemGridKey((current) => current + 1);
      } catch (error) {
        if (requestId !== itemRequestIdRef.current) return;
        const message =
          error instanceof Error
            ? error.message
            : '공통코드 상세 목록을 불러오지 못했습니다.';
        if (!options.silent) {
          setItemRows([]);
          setItemError(message);
        }
        onError?.(message);
        if (options.silent) throw error;
      } finally {
        if (requestId === itemRequestIdRef.current && !options.silent) {
          setItemLoading(false);
        }
      }
    },
    [onError],
  );

  if (!groupsLoading) {
    if (!filteredGroups.length) {
      if (selectedGroupId !== '') setSelectedGroupId('');
    } else if (
      !selectedGroupId.startsWith('new-common-group-') &&
      !filteredGroups.some(
        (group) => normalizeRowId(group.id) === normalizeRowId(selectedGroupId),
      )
    ) {
      setSelectedGroupId(String(filteredGroups[0].id));
    }
  }

  const selectedGroup = filteredGroups.find(
    (group) => normalizeRowId(group.id) === normalizeRowId(selectedGroupId),
  );
  const selectedGroupLocked = isCommonCodeGroupLocked(selectedGroup);

  useEffect(() => {
    void loadItemRows(selectedGroupId, {
      silent: Boolean(saveInFlightRef.current),
    }).catch(() => undefined);
  }, [loadItemRows, selectedGroupId]);

  const handleGroupSelection = useCallback((rowIds: Array<string | number>) => {
    if (saving || saveInFlightRef.current) return;
    const nextGroupId = rowIds[0] == null ? '' : String(rowIds[0]);
    if (!nextGroupId || nextGroupId === selectedGroupIdRef.current) return;
    if (itemGridDirtyRef.current) {
      setPendingGroupId(nextGroupId);
      setGroupSwitchDialogOpen(true);
      return;
    }
    setSelectedGroupId(nextGroupId);
  }, [saving]);

  const handleGroupGridChanges = useCallback(
    (changes: F1GridChanges<CommonCodeGroupRow>) => {
      setGroupGridDirty(
        changes.insertedRows.length > 0 ||
          changes.updatedRows.length > 0 ||
          changes.deletedRows.length > 0,
      );
      const deletedIds = changes.deletedRows.map((row) => normalizeRowId(row.id));
      setDeletedGroupIds((current) =>
        current.length === deletedIds.length &&
        current.every((id, index) => id === deletedIds[index])
          ? current
          : deletedIds,
      );
    },
    [],
  );

  const handleItemGridChanges = useCallback(
    (changes: F1GridChanges<CommonCodeItemRow>) => {
      const dirty =
        changes.insertedRows.length > 0 ||
        changes.updatedRows.length > 0 ||
        changes.deletedRows.length > 0;
      itemGridDirtyRef.current = dirty;
      setItemGridDirty(dirty);
      const deletedIds = changes.deletedRows.map((row) => normalizeRowId(row.id));
      setDeletedItemIds((current) =>
        current.length === deletedIds.length &&
        current.every((id, index) => id === deletedIds[index])
          ? current
          : deletedIds,
      );
    },
    [],
  );

  useEffect(() => {
    onDirtyChange?.(groupGridDirty || itemGridDirty);
  }, [groupGridDirty, itemGridDirty, onDirtyChange]);

  const parentGroup =
    selectedGroup && selectedGroup.parentGroupId
      ? (filteredGroups.find(
          (group) =>
            normalizeRowId(group.id) ===
            normalizeRowId(selectedGroup.parentGroupId),
        ) ?? null)
      : null;

  const parentGroupId = parentGroup ? String(parentGroup.id) : null;

  const openParentPicker = useCallback(
    async (
      row: CommonCodeItemRow,
      applyPatch: (changes: Partial<CommonCodeItemRow>) => void,
    ) => {
      if (saving || saveInFlightRef.current) return;
      if (parentGroupId === null) {
        setParentPickerOpen(false);
        return;
      }

      parentPickerApplyRef.current = applyPatch;
      try {
        const parentItems = await fetchCommonCodeItems(parentGroupId);
        if (saveInFlightRef.current) return;
        setParentPickerOptions(
          parentItems.filter(
            (item) => normalizeRowId(item.id) !== normalizeRowId(row.id),
          ),
        );
        setParentPickerOpen(true);
      } catch {
        onError?.('상위 그룹의 상세코드를 불러오지 못했습니다.');
      }
    },
    [onError, parentGroupId, saving],
  );

  const parentPickerEnabled = Boolean(parentGroup && !saving);
  const itemGridColumns = applyItemGridLock(
    itemColumns(parentPickerEnabled),
    selectedGroupLocked,
  ).map((column) => {
    const boundColumn: F1GridColumn<CommonCodeItemRow> = column.field === 'parentItemNm'
      ? {
          ...column,
          onOpenCodePicker: parentPickerEnabled
            ? (row, applyPatch) => {
                void openParentPicker(row, applyPatch);
              }
            : undefined,
        }
      : column;
    return saving ? { ...boundColumn, editable: false } : boundColumn;
  });
  const groupGridColumns = useMemo(
    () =>
      buildGroupColumns(moduleOptions, { canEditLock: isPlatformAdmin }).map(
        (column) => (saving ? { ...column, editable: false } : column),
      ),
    [moduleOptions, saving, isPlatformAdmin],
  );

  const checkGroupDeleteBlockedMessage = useCallback(
    (blockedGroupIds: Array<string | number>) => {
      const currentTreeChanges =
        treeRef.current?.getChanges() ?? emptyChanges<CommonCodeGroupRow>();
      const currentItemChanges =
        gridRef.current?.getChanges() ?? emptyChanges<CommonCodeItemRow>();

      return getGroupDeleteBlockedMessage({
        blockedGroupIds,
        groups: filteredGroups,
        itemRows,
        deletedGroupIds: currentTreeChanges.deletedRows.map((row) => row.id),
        deletedItemIds: currentItemChanges.deletedRows.map((row) => row.id),
      });
    },
    [filteredGroups, itemRows],
  );

  const isGroupDeleteDisabled = useCallback(
    (group: CommonCodeGroupRow) => {
      const groupId = normalizeRowId(group.id);
      if (!groupId) return false;
      if (isCommonCodeGroupLocked(group)) return true;

      const currentTreeChanges =
        treeRef.current?.getChanges() ?? emptyChanges<CommonCodeGroupRow>();
      const currentItemChanges =
        gridRef.current?.getChanges() ?? emptyChanges<CommonCodeItemRow>();
      const deletedGroupIds = new Set(
        currentTreeChanges.deletedRows.map((row) => normalizeRowId(row.id)),
      );
      const deletedItemIds = new Set(
        currentItemChanges.deletedRows.map((row) => normalizeRowId(row.id)),
      );

      const hasChildGroup = filteredGroups.some(
        (candidate) =>
          normalizeRowId(candidate.parentGroupId) === groupId &&
          !deletedGroupIds.has(normalizeRowId(candidate.id)),
      );
      const hasDetailItems = itemRows.some(
        (item) =>
          normalizeRowId(item.groupId) === groupId &&
          !deletedItemIds.has(normalizeRowId(item.id)),
      );

      return hasChildGroup || hasDetailItems;
    },
    [filteredGroups, itemRows],
  );

  const saveCurrentChanges = useCallback(() => {
    if (saveInFlightRef.current) return saveInFlightRef.current;

    const savePromise = (async () => {
      const groupChanges =
        treeRef.current?.getChanges() ?? emptyChanges<CommonCodeGroupRow>();
      const groupId = selectedGroupIdRef.current;
      const itemChanges =
        gridRef.current?.getChanges() ?? emptyChanges<CommonCodeItemRow>();

      const hasGroupChanges =
        groupChanges.insertedRows.length > 0 ||
        groupChanges.updatedRows.length > 0 ||
        groupChanges.deletedRows.length > 0;
      const hasItemChanges =
        itemChanges.insertedRows.length > 0 ||
        itemChanges.updatedRows.length > 0 ||
        itemChanges.deletedRows.length > 0;

      if (!hasGroupChanges && !hasItemChanges) {
        return;
      }

      try {
        const rowsToValidate = [
          ...groupChanges.insertedRows,
          ...groupChanges.updatedRows,
          ...itemChanges.insertedRows,
          ...itemChanges.updatedRows,
        ];

        const deletedGroupIds = groupChanges.deletedRows
          .map((row) => normalizeRowId(row.id))
          .filter(Boolean);
        const deletedItemIds = itemChanges.deletedRows
          .map((row) => normalizeRowId(row.id))
          .filter(Boolean);
        const autoGeneratedItemIds = new Set(
          itemChanges.insertedRows.map((row) => normalizeRowId(row.id)),
        );

        if (deletedGroupIds.length > 0) {
          const blockedMessage = getGroupDeleteBlockedMessage({
            blockedGroupIds: deletedGroupIds,
            groups: filteredGroups,
            itemRows,
            deletedGroupIds,
            deletedItemIds,
          });

          if (blockedMessage) {
            throw new Error(blockedMessage);
          }
        }

        for (const row of rowsToValidate) {
          if ('groupCode' in row) {
            if (!String(row.groupCode ?? '').trim()) {
              throw new Error('그룹 코드는 필수입니다.');
            }
            if (!String(row.groupNm ?? '').trim()) {
              throw new Error('그룹명은 필수입니다.');
            }
          }
          if ('itemCode' in row) {
            const itemCodeError = getItemCodeValidationMessage(
              row.itemCode,
              autoGeneratedItemIds.has(normalizeRowId(row.id)),
            );
            if (itemCodeError) {
              throw new Error(itemCodeError);
            }
            if (!String(row.itemNm ?? '').trim()) {
              throw new Error('상세코드명은 필수입니다.');
            }
          }
        }

        const batchPayload = buildCommonCodeBatchPayload(
          { groups: groupChanges, items: itemChanges },
          { includeCodeLock: isPlatformAdmin },
        );

        const response = await saveCommonCodeBatch(batchPayload);
        const savedRows = normalizeBatchSaveResponse(response);
        const createdGroupIdMap = resolveCreatedGroupIdMap(
          response,
          groupChanges.insertedRows.map((row) => row.id),
        );
        const persistedGroupId =
          (groupId && createdGroupIdMap.get(String(groupId))) ?? groupId;

        // The write is committed even if the following reads fail. Remount
        // against the saved rows so the grids cannot submit that write again.
        setSavedGroupBaseline({
          source: groups,
          rows: reconcileSavedRows(
            treeRef.current?.getActiveRows() ?? filteredGroups,
            groupChanges,
            savedRows.groups,
          ).map((row) => ({
            ...row,
            parentGroupId: row.parentGroupId
              ? createdGroupIdMap.get(row.parentGroupId) ?? row.parentGroupId
              : null,
          })),
        });
        setGroupBaselineKey((current) => current + 1);
        setItemRows(
          reconcileSavedRows(
            gridRef.current?.getActiveRows() ?? itemRows,
            itemChanges,
            savedRows.items,
          ).map((row) => ({
            ...row,
            groupId: createdGroupIdMap.get(row.groupId) ?? row.groupId,
          })),
        );
        setItemGridKey((current) => current + 1);

        // Clear dirty state before switching the selected group ID so that
        // the group-refresh side effects below can't be misread as an
        // in-progress (unsaved) group switch and pop the confirm dialog.
        setGroupGridDirty(false);
        setItemGridDirty(false);
        itemGridDirtyRef.current = false;

        if (
          persistedGroupId &&
          persistedGroupId !== selectedGroupIdRef.current
        ) {
          selectedGroupIdRef.current = persistedGroupId;
          setSelectedGroupId(persistedGroupId);
        }

        await onGroupsSaved?.();

        if (
          persistedGroupId &&
          !persistedGroupId.startsWith('new-common-group-')
        ) {
          await loadItemRows(persistedGroupId, { silent: true });
        }

        onSaveSuccess?.('공통코드를 저장했습니다.');
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : '공통코드 저장에 실패했습니다.';
        onError?.(message);
        throw error;
      }
    })();

    saveInFlightRef.current = savePromise;
    void savePromise.then(
      () => {
        if (saveInFlightRef.current === savePromise) {
          saveInFlightRef.current = undefined;
        }
      },
      () => {
        if (saveInFlightRef.current === savePromise) {
          saveInFlightRef.current = undefined;
        }
      },
    );
    return savePromise;
  }, [
    filteredGroups,
    groups,
    itemRows,
    loadItemRows,
    onError,
    onGroupsSaved,
    onSaveSuccess,
  ]);

  const closeGroupSwitchDialog = useCallback(() => {
    setGroupSwitchDialogOpen(false);
    setPendingGroupId(undefined);
    treeRef.current?.clearSelection();
  }, []);

  const discardItemsAndMove = useCallback(() => {
    if (saving || saveInFlightRef.current) return;
    if (!pendingGroupId) return;
    ++itemRequestIdRef.current;
    itemGridDirtyRef.current = false;
    setGroupGridDirty(false);
    setItemGridDirty(false);
    setItemGridKey((current) => current + 1);
    const nextGroupId = pendingGroupId;
    closeGroupSwitchDialog();
    selectedGroupIdRef.current = nextGroupId;
    setSelectedGroupId(nextGroupId);
  }, [closeGroupSwitchDialog, pendingGroupId, saving]);

  const exportCurrentRows = useCallback(() => {
    const rows = gridRef.current?.getActiveRows() ?? [];
    if (!rows.length) return;

    const csv = [
      itemGridColumns.map((column) => column.headerName).join(','),
      ...rows.map((row) =>
        itemGridColumns
          .map((column) => {
            const value = row[column.field as keyof CommonCodeItemRow];
            const stringValue = value == null ? '' : String(value);
            return `"${stringValue.replace(/"/g, '""')}"`;
          })
          .join(','),
      ),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'common-code-export.csv';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }, [itemGridColumns]);

  useImperativeHandle(
    ref,
    () => ({
      saveCurrentChanges,
      deleteSelectedRows: () => {
        if (saving || saveInFlightRef.current) return;
        gridRef.current?.deleteSelectedRows();
      },
      exportCurrentRows,
      getDirtyState: () => groupGridDirty || itemGridDirty,
    }),
    [exportCurrentRows, groupGridDirty, itemGridDirty, saveCurrentChanges, saving],
  );

  const blockWhileSaving = (event: SyntheticEvent) => {
    if (!saving && !saveInFlightRef.current) return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <Box
      onClickCapture={blockWhileSaving}
      onDoubleClickCapture={blockWhileSaving}
      onMouseDownCapture={blockWhileSaving}
      onPointerDownCapture={blockWhileSaving}
      onFocusCapture={blockWhileSaving}
      onContextMenuCapture={blockWhileSaving}
      onKeyDownCapture={blockWhileSaving}
      sx={{
        minWidth: 0,
        minHeight: 0,
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
        p: 2,
      }}
    >
      <Splitter
        direction="horizontal"
        mobileMode="stacked"
        mobileBreakpoint={768}
        minSize={400}
        maxSize={1000}
        initialSize={initialSplitterSize}
        onSizeChange={onSplitterSizeChange}
        ariaLabel="공통코드 트리와 상세영역 분리기"
      >
        <Card
          sx={{
            boxShadow: 'none',
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            minHeight: 0,
            height: '100%',
            overflow: 'hidden',
          }}
        >
          <CardContent
            sx={{
              pt: 1,
              px: 2,
              pb: 2,
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              minHeight: 0,
              height: '100%',
              overflow: 'hidden',
              '&:last-child': { pb: 2 },
            }}
          >
            <Box
              sx={{
                py: 1.2,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: { xs: 'flex-start', sm: 'center' },
                flexWrap: 'wrap',
                gap: 1,
              }}
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                공통코드 그룹 관리
              </Typography>
            </Box>
            <Box sx={{ flex: 1, height: '100%', overflow: 'hidden' }}>
              <F1Tree
                key={`${commonCodeGridKey}-${groupBaselineKey}`}
                ref={treeRef}
                rows={filteredGroups}
                columns={groupGridColumns}
                getRowOrder={groupRowOrder}
                highlightKeyword={highlightKeyword}
                rowKey="id"
                parentKey="parentGroupId"
                treeColumn="groupNm"
                height="100%"
                storageKey="menu-com-common-code-tree"
                defaultExpandAll
                showCheckbox={false}
                createRow={saving ? undefined : createGroupRow}
                onBeforeEdit={() => !saving && !saveInFlightRef.current}
                loading={groupsLoading}
                allowAddRootInContextMenu={!saving}
                allowAddRowInContextMenu={!saving}
                allowDuplicateRowInContextMenu={false}
                allowDeleteRowInContextMenu={!saving}
                disableContextMenu={saving}
                deleteMenuDisabled={
                  saving ||
                  selectedGroupLocked ||
                  Boolean(
                    selectedGroup &&
                      normalizeRowId(selectedGroup.id) &&
                      getGroupDeleteBlockedMessage({
                        blockedGroupIds: [selectedGroup.id],
                        groups: filteredGroups,
                        itemRows,
                        deletedGroupIds,
                        deletedItemIds,
                      }),
                  )
                }
                ariaLabel="공통코드 그룹 트리"
                initialSelectedRowIds={
                  initialSelectedGroupRowIds.length > 0
                    ? initialSelectedGroupRowIds
                    : initialSelectedGroupId
                      ? [initialSelectedGroupId]
                      : []
                }
                onSelectionChange={(rowIds) => {
                  if (saving || saveInFlightRef.current) return;
                  handleGroupSelection(rowIds);
                  if (groupSelectionRestoredRef.current && rowIds.length > 0) {
                    onGroupRowSelectionChange?.(rowIds);
                  }
                }}
                onChangesChange={handleGroupGridChanges}
                isDeleteDisabled={isGroupDeleteDisabled}
                onDeleteBlocked={(blockedIds) => {
                  const message = checkGroupDeleteBlockedMessage(blockedIds);
                  if (message) {
                    onError?.(message);
                  }
                }}
              />
            </Box>
          </CardContent>
        </Card>
        <Card
          sx={{
            boxShadow: 'none',
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            minHeight: 0,
            height: '100%',
            overflow: 'hidden',
          }}
        >
          <CardContent
            sx={{
              pt: 1,
              px: 2,
              pb: 2,
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              minHeight: 0,
              height: '100%',
              overflow: 'hidden',
              '&:last-child': { pb: 2 },
            }}
          >
            <Box
              sx={{
                py: 1.2,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: { xs: 'flex-start', sm: 'center' },
                flexWrap: 'wrap',
                gap: 1,
              }}
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                공통코드 상세 관리
              </Typography>
              {selectedGroup ? (
                <Typography
                  variant="subtitle2"
                  color="text.secondary"
                  sx={{
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: '60%',
                    textAlign: 'right',
                  }}
                >
                  선택 그룹: {selectedGroup.groupNm}
                </Typography>
              ) : (
                <Typography variant="subtitle2" color="text.secondary">
                  선택 그룹이 없습니다
                </Typography>
              )}
            </Box>
            {selectedGroupLocked ? (
              <Box
                role="note"
                sx={{ pb: 1, display: 'flex', alignItems: 'center', gap: 0.5 }}
              >
                <Box component="span" aria-hidden="true">
                  🔒
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {LOCKED_GROUP_NOTICE}
                </Typography>
              </Box>
            ) : null}
            <Box sx={{ flex: 1, height: '100%', overflow: 'hidden' }}>
              {itemError ? (
                <Typography variant="body2" color="error.main">
                  {itemError}
                </Typography>
              ) : (
                <F1Grid
                  key={itemGridKey}
                  ref={gridRef}
                  rows={itemRows}
                  columns={itemGridColumns}
                  rowKey="id"
                  ariaLabel="공통코드 상세코드"
                  height="100%"
                  storageKey="menu-com-common-code-grid"
                  canExportExcel={canExportExcel}
                  showCheckbox={false}
                  createRow={
                    saving || selectedGroupLocked
                      ? undefined
                      : () => createItemRow(selectedGroupId)
                  }
                  onBeforeEdit={() => !saving && !saveInFlightRef.current}
                  initialSelectedRowIds={initialSelectedItemRowIds}
                  loading={itemLoading}
                  allowAddRowInContextMenu={!saving && !selectedGroupLocked}
                  allowDeleteRowInContextMenu={!saving && !selectedGroupLocked}
                  allowDuplicateRowInContextMenu={false}
                  disableContextMenu={saving}
                  onChangesChange={handleItemGridChanges}
                  onSelectionChange={(rowIds) => {
                    if (saving || saveInFlightRef.current) return;
                    if (itemSelectionRestoredRef.current) {
                      onItemRowSelectionChange?.(rowIds);
                    }
                  }}
                />
              )}
            </Box>
            <CommonDialog
              open={parentPickerOpen}
              onClose={() => setParentPickerOpen(false)}
              title="상위코드 선택"
              actions={<Button onClick={() => setParentPickerOpen(false)}>취소</Button>}
              size="sm"
            >
              <Box sx={{ mx: { xs: -2, sm: -3 }, my: -2 }}>
                <List disablePadding>
                  {parentPickerOptions.length > 0 ? (
                    parentPickerOptions.map((item) => (
                      <ListItemButton
                        key={item.id}
                        disabled={saving}
                        onClick={() => {
                          if (saving || saveInFlightRef.current) return;
                          parentPickerApplyRef.current?.({
                            parentItemId: item.id,
                            parentItemNm: item.itemNm,
                          });
                          setParentPickerOpen(false);
                        }}
                      >
                        <ListItemText
                          primary={item.itemNm}
                          secondary={item.itemCode}
                        />
                      </ListItemButton>
                    ))
                  ) : (
                    <ListItemText
                      primary="선택 가능한 상위코드가 없습니다."
                      sx={{ px: 2, py: 2 }}
                    />
                  )}
                </List>
              </Box>
            </CommonDialog>
          </CardContent>
        </Card>
      </Splitter>
      <UnsavedChangesConfirmDialog
        open={Boolean(groupSwitchDialogOpen && pendingGroupId)}
        title="저장하지 않은 변경사항"
        description="현재 그룹의 변경사항을 유지하지 않고 다른 그룹으로 이동하시겠습니까?"
        cancelLabel="취소"
        continueLabel="계속"
        onCancel={closeGroupSwitchDialog}
        onContinue={discardItemsAndMove}
      />
    </Box>
  );
});
