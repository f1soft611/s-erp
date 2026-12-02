import { useMemo, type RefObject } from 'react';
import {
  F1Grid,
  F1Tree,
  type F1GridChanges,
  type F1GridColumn,
  type F1GridRef,
  type F1GridRowId,
  type F1TreeRef,
} from '../../../../../shared/components/f1-grid';
import {
  type MaterialRow,
  type MaterialViewMode,
} from '../types/materialManagement.types';
import { createMaterialRow } from '../data/materialGridData';
import { ADD_CHILD_ITEM_LABEL } from '../data/materialHierarchy';

type Props = {
  rows: MaterialRow[];
  columns: F1GridColumn<MaterialRow>[];
  viewMode: MaterialViewMode;
  highlightKeyword?: string;
  canCreate: boolean;
  canUpdate: boolean;
  canExportExcel: boolean;
  loading: boolean;
  gridKey: number;
  treeRef: RefObject<F1TreeRef<MaterialRow> | null>;
  listRef: RefObject<F1GridRef<MaterialRow> | null>;
  onChangesChange: (changes: F1GridChanges<MaterialRow>) => void;
  onSelectionChange: (rowIds: F1GridRowId[]) => void;
  onAddRoot: () => void;
  onAddChild: (parentId?: F1GridRowId) => void;
  isAddChildDisabled: (parentId?: F1GridRowId) => boolean;
};

export function MaterialGrid({
  rows,
  columns,
  viewMode,
  highlightKeyword,
  canCreate,
  canUpdate,
  canExportExcel,
  loading,
  gridKey,
  treeRef,
  listRef,
  onChangesChange,
  onSelectionChange,
  onAddRoot,
  onAddChild,
  isAddChildDisabled,
}: Props) {
  const rowFormPlugin = useMemo(
    () =>
      !canCreate && !canUpdate
        ? { enabled: false }
        : {
            getTitle: ({ mode }: { mode: 'create' | 'edit' }) =>
              mode === 'create' ? '품목 등록' : '품목 수정',
            onBeforeApply: ({ mode }: { mode: 'create' | 'edit' }) =>
              mode === 'create' ? canCreate : canUpdate,
          },
    [canCreate, canUpdate],
  );
  const treeContextMenu = useMemo(
    () => ({
      onAddRoot,
      onAddChild,
      addRootLabel: '품목 추가',
      addChildLabel: ADD_CHILD_ITEM_LABEL,
      addRootDisabled: !canCreate,
      isAddChildDisabled: (parentId?: F1GridRowId) => !canCreate || isAddChildDisabled(parentId),
    }),
    [canCreate, isAddChildDisabled, onAddChild, onAddRoot],
  );
  const common = {
    ariaLabel: '품목 목록',
    rows,
    columns,
    highlightKeyword,
    rowKey: 'materialId' as const,
    rowFormPlugin,
    createRow: createMaterialRow,
    onChangesChange,
    onSelectionChange,
    loading,
    height: '100%',
    showCheckbox: false,
    canExportExcel,
    allowAddRowInContextMenu: canCreate,
    allowDuplicateRowInContextMenu: false,
    allowDeleteRowInContextMenu: false,
  };
  if (viewMode === 'LIST') {
    return <F1Grid key={`list-${gridKey}`} ref={listRef} storageKey="co-master-material-list-v1" {...common} />;
  }
  return (
    <F1Tree
      key={`tree-${gridKey}`}
      ref={treeRef}
      storageKey="co-master-material-tree-v1"
      parentKey="parentMaterialId"
      treeColumn="materialName"
      defaultExpandAll
      treeContextMenu={treeContextMenu}
      {...common}
    />
  );
}
