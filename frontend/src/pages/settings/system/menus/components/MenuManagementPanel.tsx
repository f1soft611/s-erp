import { Box, Card, CardContent } from '@mui/material';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  F1Tree,
  type F1GridChanges,
  type F1GridColumn,
  type F1TreeRef,
} from '@f1soft/f1-grid';
import {
  DEFAULT_PERMISSION_GROUPS,
  hasPermissionGroup,
  togglePermissionGroup,
} from '../../../../../shared/components/permissionGroupData';
import {
  createMenuSaveCheckpoint,
  replaceMenuPermissions,
  saveMenuChanges,
  saveRoleMenuPermissions,
  type MenuSaveCheckpoint,
} from '../services/menuManagement.service';
import { decimalColumnOptions, getDecimalColumnContract } from '../../../../../shared/services/decimalColumnContract';
import type { MenuManagementRow } from '../types/menuManagement.types';
import type {
  MenuModuleOption,
  MenuPermissionDefinition,
} from '../types/menuManagement.types';

type MenuManagementPanelProps = {
  menus: MenuManagementRow[];
  selectedModule?: MenuModuleOption;
  selectedRoleId?: string;
  permissions: MenuPermissionDefinition[];
  canExportExcel?: boolean;
  /**
   * 비플랫폼 사용자는 메뉴 구조(생성·삭제·이름·경로·정렬·사용 여부 등)를 변경할 수 없다. 단, 역할을 선택한 상태에서는
   * 역할별 메뉴 권한 체크박스만 편집·저장할 수 있다(저장은 PUT /roles/{id}/menu-permissions 만 사용).
   */
  readOnly?: boolean;
  menuGridLoading?: boolean;
  onRefresh?: (
    moduleId: number,
    bypassDirtyConfirmation?: boolean,
    showSkeleton?: boolean,
  ) => Promise<void | boolean>;
  onDirtyChange?: (dirty: boolean) => void;
  onSavingChange?: (saving: boolean) => void;
  onSaveSuccess?: (message: string) => void;
  onError?: (message: string) => void;
};

export type MenuManagementPanelHandle = {
  saveCurrentChanges: () => Promise<void>;
  deleteSelectedRows: () => void;
  exportCurrentRows: () => void;
};

export const MenuManagementPanel = forwardRef<
  MenuManagementPanelHandle,
  MenuManagementPanelProps
>(function MenuManagementPanel(
  {
    menus,
    selectedModule,
    selectedRoleId,
    canExportExcel = false,
    readOnly = false,
    menuGridLoading = false,
    onRefresh,
    onDirtyChange,
    onSavingChange,
    onSaveSuccess,
    onError,
  },
  ref,
) {
  const treeRef = useRef<F1TreeRef<MenuManagementRow>>(null);
  const saveCheckpointRef = useRef<MenuSaveCheckpoint | undefined>(undefined);
  const completedPermissionRowIdsRef = useRef(new Set<string>());
  const [changes, setChanges] = useState<F1GridChanges<MenuManagementRow>>({
    insertedRows: [],
    updatedRows: [],
    deletedRows: [],
  });
  const [newMenuSequence, setNewMenuSequence] = useState(1);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [treeKey, setTreeKey] = useState(0);
  const roleSelected = Boolean(selectedRoleId && selectedRoleId.trim());
  // 읽기 전용(비플랫폼)이어도 역할 선택 모드에서는 권한 체크박스만 편집할 수 있다.
  const grantOnly = readOnly && roleSelected;
  const structureLocked = readOnly;

  function notifyError(nextMessage: string) {
    if (onError) {
      onError(nextMessage);
      return;
    }
    setMessage(nextMessage);
  }

  function notifySaveSuccess(nextMessage: string) {
    if (onSaveSuccess) {
      onSaveSuccess(nextMessage);
      return;
    }
    setMessage(nextMessage);
  }

  const permissionColumns = DEFAULT_PERMISSION_GROUPS.map(
    ({ key, label, codes }) => ({
      field: `${key}Permission` as keyof MenuManagementRow,
      headerName: label,
      headerGroup: '기본기능',
      width: 100,
      type: 'checkbox' as const,
      editable: (row: MenuManagementRow) =>
        !saving && (!readOnly || grantOnly) && !row.hasChildren,
      getValue: (row: MenuManagementRow) =>
        hasPermissionGroup(row.permissionCodes, codes),
      onValueChange: (row: MenuManagementRow, checked: unknown) =>
        saving
          ? {}
          : {
              permissionCodes: togglePermissionGroup(
                row.permissionCodes,
                codes,
                Boolean(checked),
              ),
            },
      headerAlign: 'center' as const,
      align: 'center' as const,
    }),
  ) as F1GridColumn<MenuManagementRow>[];

  // 기본기능 4종 밖의 부가기능. 전사일정은 '나의 담당업무' 메뉴에서만 부여한다.
  permissionColumns.push({
    field: 'companySchedulePermission' as keyof MenuManagementRow,
    headerName: '전사일정 등록',
    headerGroup: '부가기능',
    width: 120,
    type: 'checkbox',
    // 메뉴명 옆 트리 체크박스(일괄 선택)로는 부여·회수하지 않는다.
    syncWithTreeCheckbox: false,
    editable: (row: MenuManagementRow) =>
      !saving && (!readOnly || grantOnly) && row.code === 'GW_OVERVIEW',
    getValue: (row: MenuManagementRow) => row.permissionCodes.includes('SCHEDULE_COMPANY'),
    onValueChange: (row: MenuManagementRow, checked: unknown) =>
      saving ? {} : {
        permissionCodes: togglePermissionGroup(row.permissionCodes, ['SCHEDULE_COMPANY'], Boolean(checked)),
      },
    headerAlign: 'center',
    align: 'center',
  });

  const isNewMenuRow = (rowId: string | number) =>
    String(rowId).startsWith('new-menu-');

  const menuEditorPlugin = {
    id: 'menu-editor-plugin',
    enabled: true,
    canEdit: ({
      row,
      field,
    }: {
      row: MenuManagementRow;
      field: keyof MenuManagementRow;
    }) => {
      if (saving || structureLocked) return false;
      if (field === 'code') {
        return isNewMenuRow(row.id);
      }
      return ['name', 'path', 'description', 'order'].includes(String(field));
    },
  };

  const columns: F1GridColumn<MenuManagementRow>[] = [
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
      field: 'name',
      headerName: '메뉴명',
      width: 220,
      editable: true,
      required: true,
      pinned: 'left',
    },
    {
      field: 'code',
      headerName: '메뉴코드',
      width: 140,
      editable: (row: MenuManagementRow) => isNewMenuRow(row.id),
      required: true,
      mergeRows: true,
      form: {
        targetField: 'code',
        targetLabel: '메뉴코드',
      },
    },
    {
      field: 'path',
      headerName: '경로',
      width: 220,
      form: {
        span: 2,
      },
      editable: true,
      required: true,
    },
    {
      field: 'description',
      headerName: '메뉴설명',
      width: 260,
      form: {
        span: 3,
      },
      editable: true,
      wrapText: true,
    },
    {
      field: 'order',
      headerName: '정렬',
      width: 80,
      editable: true,
      required: true,
      ...decimalColumnOptions(getDecimalColumnContract('settings.menu'), 'order'),
      align: 'center',
      headerAlign: 'center',
    },
    {
      field: 'enabled',
      headerName: '사용 여부',
      width: 120,
      editable: true,
      type: 'checkbox',
      headerCheckbox: true,
      syncWithTreeCheckbox: false,
      headerAlign: 'center',
      align: 'center',
    },
    ...permissionColumns,
  ];

  // 플랫폼 전용 여부는 플랫폼 관리자만 보고 바꾼다(비플랫폼 사용자는 readOnly).
  if (!readOnly) {
    columns.push({
      field: 'platformOnly',
      headerName: '플랫폼 전용',
      width: 120,
      editable: true,
      type: 'checkbox',
      headerAlign: 'center',
      align: 'center',
      form: { label: '플랫폼 전용 화면' },
    });
  }

  const permissionFields = new Set<string>(
    permissionColumns.map((column) => String(column.field)),
  );
  const gridColumns = readOnly
    ? columns.map((column) =>
        grantOnly && permissionFields.has(String(column.field))
          ? column
          : { ...column, editable: false },
      )
    : columns;

  function createMenuRow(): MenuManagementRow {
    const sequence = newMenuSequence;
    setNewMenuSequence((current) => current + 1);
    return {
      id: `new-menu-${sequence}`,
      moduleId: selectedModule?.moduleId ?? 0,
      moduleName: selectedModule?.moduleName ?? '',
      parentMenuId: null,
      hasChildren: false,
      code: `NEW${sequence}`,
      name: '새 메뉴',
      path: '',
      iconName: null,
      parent: '루트',
      order: 0,
      enabled: true,
      status: 'draft',
      description: '',
      permissionGroup: '관리',
      permissionCodes: [],
      platformOnly: false,
    };
  }

  async function saveGrantsOnly() {
    if (!selectedModule || !treeRef.current?.validate() || saving) return;
    setSaving(true);
    onSavingChange?.(true);
    notifyError('');
    try {
      // 비플랫폼 사용자는 메뉴 구조를 보낼 수 없으므로 권한 체크박스가 바뀐 리프 메뉴만 역할 권한으로 저장한다.
      const currentChanges = treeRef.current.getChanges();
      const targets = currentChanges.updatedRows.filter((row) => !row.hasChildren);
      if (targets.length > 0) {
        await saveRoleMenuPermissions(
          selectedRoleId as string,
          targets.map((row) => ({
            menuId: row.id,
            permissionCodes: row.permissionCodes ?? [],
          })),
        );
      }
      const refreshed = await onRefresh?.(selectedModule.moduleId, true);
      if (refreshed === false) return;
      setChanges({ insertedRows: [], updatedRows: [], deletedRows: [] });
      setTreeKey((current) => current + 1);
      notifySaveSuccess('메뉴 변경사항을 저장했습니다.');
    } catch (error) {
      notifyError(
        error instanceof Error ? error.message : '메뉴 저장에 실패했습니다.',
      );
    } finally {
      setSaving(false);
      onSavingChange?.(false);
    }
  }

  async function handleSave() {
    if (readOnly) {
      if (grantOnly) await saveGrantsOnly();
      return;
    }
    if (!selectedModule || !treeRef.current?.validate() || saving) return;
    setSaving(true);
    onSavingChange?.(true);
    notifyError('');
    try {
      const currentChanges = treeRef.current.getChanges();
      const currentRows = treeRef.current.getActiveRows();
      const saveCheckpoint =
        saveCheckpointRef.current ?? createMenuSaveCheckpoint();
      saveCheckpointRef.current = saveCheckpoint;
      const savedMenus = await saveMenuChanges(currentChanges, saveCheckpoint);
      const changedRowIds = new Set([
        ...currentChanges.insertedRows.map((row) => row.id),
        ...currentChanges.updatedRows.map((row) => row.id),
      ]);
      const structuralParentIds = new Set(
        currentRows
          .filter(
            (row) =>
              row.hasChildren ||
              currentRows.some((child) => child.parentMenuId === row.id),
          )
          .map((row) => row.id),
      );

      const permissionTargets = currentRows.filter(
        (row) =>
          changedRowIds.has(row.id) &&
          !structuralParentIds.has(row.id) &&
          !completedPermissionRowIdsRef.current.has(row.id),
      );

      if (permissionTargets.length > 0) {
        const permissionPayload = permissionTargets.map((row) => ({
          menuId: savedMenus.insertedMenuIds[row.id] ?? row.id,
          permissionCodes: row.permissionCodes ?? [],
        }));

        if (selectedRoleId && selectedRoleId.trim()) {
          await saveRoleMenuPermissions(selectedRoleId, permissionPayload);
        } else {
          for (const row of permissionTargets) {
            const menuId = savedMenus.insertedMenuIds[row.id] ?? row.id;
            await replaceMenuPermissions(menuId, row.permissionCodes);
          }
        }

        for (const row of permissionTargets) {
          completedPermissionRowIdsRef.current.add(row.id);
        }
      }

      const refreshed = await onRefresh?.(selectedModule.moduleId, true);
      if (refreshed === false) return;
      saveCheckpointRef.current = undefined;
      completedPermissionRowIdsRef.current.clear();
      setChanges({ insertedRows: [], updatedRows: [], deletedRows: [] });
      setTreeKey((current) => current + 1);
      notifySaveSuccess('메뉴 변경사항을 저장했습니다.');
    } catch (error) {
      notifyError(
        error instanceof Error ? error.message : '메뉴 저장에 실패했습니다.',
      );
    } finally {
      setSaving(false);
      onSavingChange?.(false);
    }
  }

  useImperativeHandle(ref, () => ({
    saveCurrentChanges: handleSave,
    deleteSelectedRows: () => {
      if (!saving && !readOnly) treeRef.current?.deleteSelectedRows();
    },
    exportCurrentRows: () => {
      const rows = treeRef.current?.getActiveRows() ?? [];
      if (rows.length === 0) return;
      const headers = columns.map((column) => column.headerName);
      const csvRows = rows.map((row) =>
        columns
          .map((column) => {
            const value = row[column.field as keyof MenuManagementRow];
            const stringValue = Array.isArray(value)
              ? value.join(';')
              : value == null
                ? ''
                : String(value);
            return `"${stringValue.replace(/"/g, '""')}"`;
          })
          .join(','),
      );
      const content = [headers.join(','), ...csvRows].join('\n');
      const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${selectedModule?.moduleName ?? 'menu'}-export.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    },
  }));

  useEffect(() => {
    onDirtyChange?.(
      changes.insertedRows.length > 0 ||
        changes.updatedRows.length > 0 ||
        changes.deletedRows.length > 0,
    );
  }, [changes, onDirtyChange]);

  return (
    <Box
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
      <Card
        sx={{
          boxShadow: 'none',
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minHeight: 0,
          height: '100%',
          overflow: 'hidden',
          bgcolor: 'transparent',
        }}
      >
        <CardContent
          sx={{
            p: 0,
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            minHeight: 0,
            height: '100%',
            overflow: 'hidden',
            '&:last-child': {
              pb: 0,
            },
          }}
        >
          {message ? (
            <Box
              sx={{
                mb: 1.5,
                px: 1.5,
                py: 1,
                borderRadius: 1,
                bgcolor: 'error.light',
                color: 'error.contrastText',
                fontSize: '0.875rem',
                fontWeight: 500,
              }}
              role="status"
            >
              {message}
            </Box>
          ) : null}
          <Box
            sx={{
              flex: 1,
              height: '100%',
              overflow: 'hidden',
            }}
            onContextMenuCapture={(event) => {
              if (saving || structureLocked) {
                event.preventDefault();
                event.stopPropagation();
              }
            }}
            onKeyDownCapture={(event) => {
              if ((saving || structureLocked) && event.key === 'Delete') {
                event.preventDefault();
                event.stopPropagation();
              }
            }}
          >
            <F1Tree
              key={treeKey}
              ref={treeRef}
              rows={menus}
              columns={gridColumns}
              rowKey="id"
              parentKey="parentMenuId"
              treeColumn="name"
              // 저장된 컬럼 숨김 상태가 코드의 기본값보다 우선하므로, 기본 표시 컬럼을 바꾸면 버전을 올린다.
              storageKey="menu-management-tree-v2"
              defaultExpandAll
              showCheckbox={false}
              treeCheckbox
              height={'100%'}
              getRowOrder={(row) => row.order}
              rowFormPlugin={structureLocked ? undefined : {}}
              columnLine={true}
              // 컬럼 12개부터 자동으로 켜지는 가상화를 끈다. 컬럼이 적어 화면 밖 컬럼도 그대로 렌더링한다.
              virtualizeColumns={false}
              ariaLabel="F1-TREE 메뉴 관리"
              canExportExcel={canExportExcel}
              excelFileName={`${selectedModule?.moduleName ?? 'menu'}-export`}
              createRow={saving || readOnly ? undefined : createMenuRow}
              allowAddRowInContextMenu={!saving && !readOnly}
              allowDeleteRowInContextMenu={!saving && !readOnly}
              editorPlugins={[menuEditorPlugin]}
              loading={menuGridLoading}
              beforeEdit={({ row, field }) => {
                if (saving) return false;
                if (readOnly) {
                  return grantOnly && permissionFields.has(String(field));
                }
                if (field === 'code' && !isNewMenuRow(row.id)) {
                  return false;
                }
                return true;
              }}
              onChangesChange={setChanges}
              onDeleteBlocked={() =>
                notifyError('하위 메뉴가 존재하는 메뉴는 삭제할 수 없습니다.')
              }
            />
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
});
