import type { F1GridColumn } from '@f1soft/f1-grid';
import { exportGridRowsToExcel } from '@f1soft/f1-grid/export/GridExcelExport';
import { useCallback, useEffect, useRef, useState } from 'react';
import ClearIcon from '@mui/icons-material/Clear';
import { Alert, Box, IconButton, Pagination, TextField } from '@mui/material';
import type { F1GridChanges, F1GridRef } from '@f1soft/f1-grid';
import AddOutlined from '@mui/icons-material/AddOutlined';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import SaveOutlined from '@mui/icons-material/SaveOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import { ChangeHistoryDialog } from '../../../../../shared/components/change-history/ChangeHistoryDialog';
import { PageSearchArea } from '../../../../../shared/components/PageSearchArea';
import type { PageSearchFieldValue } from '../../../../../shared/components/page-search/searchFields';
import { PageMessageSlot } from '../../../../../shared/components/PageMessageSlot';
import { SearchResultMessage } from '../../../../../shared/components/SearchResultMessage';
import type { PermissionActionGroupDefinition } from '../../../../../shared/components/PermissionGroup';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import { useNotification } from '../../../../../shared/context/notification';
import type { WorkspaceMember } from '../../workspace/types/workspace.types';
import { toBatch, toGridRows } from '../data/worksRows';
import { createdDefaults, toFilters, toSearchFields } from '../data/worksSearch';
import { useSheetRows } from '../hooks/useSheetRows';
import { deleteApp, fetchApp, fetchRows, getWorksRowHistory, importRows, saveApp, saveRows, WORKS_PAGE_SIZE } from '../services/works.service';
import type { WorksApp, WorksGridRow, WorksRow } from '../types/works.types';
import { AppSettingsDialog } from './AppSettingsDialog';
import { ExcelImportDialog } from './ExcelImportDialog';
import { SheetCharts } from './SheetCharts';
import { SheetGrid } from './SheetGrid';

type Props = {
  appId: number;
  defaultMember: WorkspaceMember | null;
  onDirtyChange: (dirty: boolean) => void;
  /** 표 이름이 바뀌었거나 삭제됐을 때 목록을 다시 읽는다. */
  onAppsChanged: (deletedAppId?: number) => void;
  /** 페이지 머리줄(우측 상단)에 놓을 버튼. 화면을 닫으면 빈 목록을 준다. */
  onActionsChange: (actions: PermissionActionGroupDefinition[]) => void;
};

const DOWNLOAD_PAGE_SIZE = 500;
const MAX_DOWNLOAD_ROWS = 10_000;
const NO_CHANGES: F1GridChanges<WorksGridRow> = { insertedRows: [], updatedRows: [], deletedRows: [] };
const count = (changes: F1GridChanges<WorksGridRow>) =>
  changes.insertedRows.length + changes.updatedRows.length + changes.deletedRows.length;
const createdRange = (values: Record<string, PageSearchFieldValue>) => {
  const range = values.created && typeof values.created === 'object' ? values.created : {};
  return { createdFrom: range.from ?? '', createdTo: range.to ?? '' };
};
const messageOf = (reason: unknown, fallback: string) => (reason instanceof Error ? reason.message : fallback);

export function SheetView({ appId, defaultMember, onDirtyChange, onAppsChanged, onActionsChange }: Props) {
  const [app, setApp] = useState<WorksApp | null>(null);
  const [appError, setAppError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const downloading = useRef(false);
  const [historyRowId, setHistoryRowId] = useState<number | null>(null);
  const [keyword, setKeyword] = useState('');
  const [defaults] = useState<Record<string, PageSearchFieldValue>>(() => createdDefaults());
  const [detail, setDetail] = useState(defaults);
  const [appliedDetail, setAppliedDetail] = useState(defaults);
  const gridRef = useRef<F1GridRef<WorksGridRow>>(null);
  const changes = useRef(NO_CHANGES);
  const { showSuccess } = useNotification();
  const { confirm, dialog } = useCommonConfirmDialog();
  const { rows, total, version, query, loading, error, load, clear } = useSheetRows(appId, { page: 1, ...createdRange(defaults) });

  const loadApp = useCallback(async () => {
    try {
      const next = await fetchApp(appId);
      setApp(next);
      setAppError(null);
      return next;
    } catch (reason) {
      setAppError(messageOf(reason, '업무 표를 조회하지 못했습니다.'));
      return null;
    }
  }, [appId]);

  useEffect(() => {
    void loadApp();
  }, [loadApp]);

  // 부모가 콜백을 새로 만들어도 편집 상태를 다시 비우지 않게 참조로 둔다.
  const dirtyListener = useRef(onDirtyChange);
  dirtyListener.current = onDirtyChange;
  const markDirty = useCallback((next: boolean) => {
    setDirty(next);
    dirtyListener.current(next);
  }, []);

  useEffect(() => {
    changes.current = NO_CHANGES;
    markDirty(false);
  }, [version, markDirty]);

  useEffect(() => {
    if (!dirty) return undefined;
    const block = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', block);
    return () => window.removeEventListener('beforeunload', block);
  }, [dirty]);

  const discardOk = async () =>
    !dirty ||
    confirm({
      title: '저장하지 않은 변경이 있습니다',
      description: '계속하면 변경한 내용이 사라집니다.',
      confirmLabel: '버리고 계속',
      cancelLabel: '계속 편집',
    });

  const reload = async (next: Parameters<typeof load>[0]) => {
    if (!(await discardOk())) return;
    setSaveError(null);
    await load(next);
  };

  const search = async (values = appliedDetail) => {
    if (!(await discardOk())) return;
    setSaveError(null);
    setDetail(values);
    setAppliedDetail(values);
    await load({ page: 1, keyword: keyword.trim(), ...createdRange(values), filters: toFilters(app?.columns ?? [], values) });
  };

  const save = async () => {
    if (!app || saving) return;
    gridRef.current?.stopEdit();
    const current = gridRef.current?.getChanges() ?? changes.current;
    if (count(current) === 0) return;
    if (gridRef.current && !gridRef.current.validate({ changedOnly: true })) {
      setSaveError('입력값을 확인해 주세요.');
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await saveRows(appId, toBatch(current, app.columns));
      showSuccess('저장되었습니다.');
      // 다시 조회하지 못하면 저장한 행을 화면에서 비운다. 남겨 두면 같은 행이 또 저장된다.
      if (!(await load(query))) clear();
    } catch (reason) {
      setSaveError(messageOf(reason, '저장하지 못했습니다.'));
    } finally {
      setSaving(false);
    }
  };

  /** 현재 검색 조건의 전체 행을 내려받는다. */
  const download = async (columns: F1GridColumn<WorksGridRow>[]) => {
    if (!app || downloading.current) return;
    downloading.current = true;
    setSaveError(null);
    try {
      const all: WorksRow[] = [];
      for (let page = 1; ; page += 1) {
        const next = await fetchRows(appId, { ...query, page }, DOWNLOAD_PAGE_SIZE);
        if (next.total > MAX_DOWNLOAD_ROWS) throw new Error('10,000행까지 내려받을 수 있습니다. 조건을 좁혀 주세요.');
        all.push(...next.items);
        if (all.length >= next.total || next.items.length === 0) break;
      }
      await exportGridRowsToExcel(columns, toGridRows(all), app.name.replace(/[\\/:*?"<>|]/g, '_'));
    } catch (reason) {
      setSaveError(messageOf(reason, '내려받지 못했습니다.'));
    } finally {
      downloading.current = false;
    }
  };

  const openImport = async () => {
    if (!(await discardOk())) return;
    if (dirty) await load(query);
    setImportOpen(true);
  };

  const openSettings = async () => {
    if (!(await discardOk())) return;
    if (dirty) await load(query);
    // 다른 사람이 바꾼 설정 위에 덮어쓰지 않도록 최신 정의로 연다.
    await loadApp();
    setSettingsOpen(true);
  };

  const editable = app !== null && app.myLevel !== 'read';
  const isAdmin = app?.myLevel === 'admin';

  // 버튼은 페이지가 그리므로, 누를 때는 최신 상태를 보는 함수를 부른다.
  const handlers = useRef({ search, save, openSettings, openImport });
  handlers.current = { search, save, openSettings, openImport };

  useEffect(() => {
    onActionsChange([
      {
        key: 'works-sheet',
        actions: [
          ...(editable
            ? [{ key: 'new', label: '신규', icon: AddOutlined, onClick: () => gridRef.current?.addRow() }]
            : []),
          { key: 'search', label: '조회', icon: SearchOutlined, onClick: () => void handlers.current.search() },
          ...(editable
            ? [{ key: 'save', label: '저장', icon: SaveOutlined, saving, disabled: !dirty, onClick: () => void handlers.current.save() }]
            : []),
          ...(editable
            ? [{ key: 'upload', label: '엑셀 올리기', icon: UploadFileOutlined, onClick: () => void handlers.current.openImport() }]
            : []),
          ...(isAdmin
            ? [{ key: 'columns', label: '컬럼 설정', icon: SettingsOutlined, onClick: () => void handlers.current.openSettings() }]
            : []),
        ],
      },
    ]);
  }, [editable, isAdmin, saving, dirty, onActionsChange]);

  useEffect(() => () => onActionsChange([]), [onActionsChange]);
  const message = appError ?? saveError ?? error;
  const pages = Math.max(1, Math.ceil(total / WORKS_PAGE_SIZE));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, minWidth: 0, boxSizing: 'border-box', pb: 2 }}>
      <PageSearchArea
        searchField={
          <TextField
            size="small"
            margin="none"
            placeholder="검색어"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            slotProps={{
              htmlInput: { 'aria-label': '업무 표 빠른 검색' },
              input: {
                endAdornment: keyword ? (
                  <IconButton type="button" size="small" edge="end" aria-label="검색어 초기화" onClick={() => setKeyword('')} sx={{ p: 0.25 }}>
                    <ClearIcon fontSize="small" />
                  </IconButton>
                ) : null,
              },
            }}
            sx={(theme) => ({
              width: '100%',
              height: 40,
              '& .MuiOutlinedInput-root': { height: '100%', borderRadius: '0 4px 4px 0', backgroundColor: theme.palette.background.paper },
            })}
          />
        }
        onDefaultSearch={() => void search()}
        detailFields={toSearchFields(app?.columns ?? [])}
        defaultValues={defaults}
        detailValues={detail}
        appliedDetailValues={appliedDetail}
        onDetailValuesChange={setDetail}
        onDetailSearch={(values) => void search(values)}
        onDetailReset={(values) => void search(values)}
      />
      <PageMessageSlot>
        {message ? <Alert severity="error" sx={{ mx: 2, mt: 1 }}>{message}</Alert> : null}
        {version > 0 ? <SearchResultMessage key={version} resultCount={total} pageSpacing="outer" /> : null}
      </PageMessageSlot>
      {app && version > 0 ? <SheetCharts appId={appId} title={app.name} columns={app.columns} query={query} version={version} /> : null}
      <Box sx={{ flex: 1, minHeight: 320, minWidth: 0, px: 2, pt: 1 }}>
        {app ? (
          <SheetGrid
            key={`${appId}-${version}-${app.updatedAt}`}
            appId={appId}
            columns={app.columns}
            rows={rows}
            gridRef={gridRef}
            editable={editable}
            loading={loading}
            onHistory={setHistoryRowId}
            onExport={(columns) => void download(columns)}
            onChanges={(next) => {
              changes.current = next;
              markDirty(count(next) > 0);
            }}
          />
        ) : null}
      </Box>
      {pages > 1 ? (
        <Pagination count={pages} page={query.page} onChange={(_, page) => void reload({ ...query, page })} />
      ) : null}
      <ChangeHistoryDialog
        open={historyRowId !== null}
        onClose={() => setHistoryRowId(null)}
        docType="WORKS_ROW"
        docId={historyRowId}
        fetchPage={(page, size) => getWorksRowHistory(appId, historyRowId as number, page, size)}
      />
      <ExcelImportDialog
        open={importOpen}
        app={app}
        onClose={() => setImportOpen(false)}
        onImport={async (items) => {
          const count = await importRows(appId, items);
          showSuccess(`${count}행을 등록했습니다.`);
          await load({ ...query, page: 1 });
        }}
      />
      <AppSettingsDialog
        open={settingsOpen}
        app={app}
        defaultMember={defaultMember}
        onClose={() => setSettingsOpen(false)}
        onSave={async (request) => {
          await saveApp(request, appId);
          showSuccess('표 설정을 저장했습니다.');
          // 지운 컬럼의 조건이 남아 있으면 서버가 거절하므로 새 정의로 다시 만든다.
          const next = await loadApp();
          await load(next ? { ...query, filters: toFilters(next.columns, appliedDetail) } : query);
          onAppsChanged();
        }}
        onDelete={async () => {
          await deleteApp(appId);
          showSuccess('업무 표를 삭제했습니다.');
          onAppsChanged(appId);
        }}
      />
      {dialog}
    </Box>
  );
}
