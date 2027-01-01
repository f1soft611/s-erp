import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import SaveOutlined from '@mui/icons-material/SaveOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import { Alert, Box, Chip, Link, Pagination, Stack, Typography, useMediaQuery, useTheme } from '@mui/material';
import { createPortal } from 'react-dom';
import type { F1GridChanges, F1GridColumn, F1GridRef } from '@f1soft/f1-grid';
import { exportGridRowsToExcel } from '@f1soft/f1-grid/export/GridExcelExport';
import type { PageSearchFieldValue } from '../../../../../shared/components/page-search/searchFields';
import type { PermissionActionGroupDefinition } from '../../../../../shared/components/PermissionGroup';
import { useNotification } from '../../../../../shared/context/notification';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import { ExcelImportDialog } from '../../works/components/ExcelImportDialog';
import { SheetCharts } from '../../works/components/SheetCharts';
import { SheetGrid } from '../../works/components/SheetGrid';
import { createdDefaults } from '../../works/data/worksSearch';
import type { WorksGridRow } from '../../works/types/works.types';
import {
  STATUS_COLUMN_ID, TITLE_COLUMN_ID, toSheetBatch, toSheetConditions, toSheetDefinition, toSheetRows, toSheetSearchFields,
  STATUS_KEY,
} from '../data/roomSheet';
import { SheetFilterMenu, type SheetFilter } from './SheetFilterMenu';
import { fetchSheet, importSheet, roomChartSource, saveSheet, SHEET_PAGE_SIZE } from '../services/workspace.service';
import type { SheetQuery, WorkspacePost, WorkspaceRoom } from '../types/workspace.types';

type Props = {
  room: WorkspaceRoom;
  userId: string;
  canWrite: boolean;
  /** 상세에서 글·댓글을 바꾸면 올라간다. 저장 전 변경이 없을 때만 다시 조회한다. */
  revision: number;
  onOpenPost: (postId: string) => void;
  /** 보기 방식 줄의 필터 자리. 필터 아이콘을 여기에 그린다. */
  filterSlot: HTMLElement | null;
  onDirtyChange: (dirty: boolean) => void;
  onTotalChange: (total: number) => void;
  /** 저장한 뒤 다른 보기의 목록도 새로 읽게 한다. */
  onSaved: () => void;
  onActionsChange: (actions: PermissionActionGroupDefinition[]) => void;
};

const MAX_DOWNLOAD_ROWS = 10000;

const NO_CHANGES: F1GridChanges<WorksGridRow> = { insertedRows: [], updatedRows: [], deletedRows: [] };
const count = (changes: F1GridChanges<WorksGridRow>) =>
  changes.insertedRows.length + changes.updatedRows.length + changes.deletedRows.length;
const messageOf = (reason: unknown, fallback: string) => (reason instanceof Error && reason.message ? reason.message : fallback);
/** 방의 글을 표로 입력·수정·삭제한다. 그리드와 편집 방식은 업무 표와 같다. */
export function RoomSheetView({
  room, userId, canWrite, revision, onOpenPost, filterSlot, onDirtyChange, onTotalChange, onSaved, onActionsChange,
}: Props) {
  const [defaults] = useState<Record<string, PageSearchFieldValue>>(() => createdDefaults());
  const [filter, setFilter] = useState<SheetFilter>(() => ({ keyword: '', values: defaults }));
  const [data, setData] = useState<{ rows: WorksGridRow[]; total: number; version: number }>({ rows: [], total: 0, version: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [changed, setChanged] = useState(0);
  const searchFields = useMemo(() => toSheetSearchFields(room), [room]);
  const [importOpen, setImportOpen] = useState(false);
  const downloading = useRef(false);
  const gridRef = useRef<F1GridRef<WorksGridRow>>(null);
  const changes = useRef(NO_CHANGES);
  const queryRef = useRef<SheetQuery>({ page: 1, keyword: '', ...toSheetConditions(room, defaults) });
  const latest = useRef(0);
  const roomRef = useRef(room);
  roomRef.current = room;
  const listeners = useRef({ onDirtyChange, onTotalChange });
  listeners.current = { onDirtyChange, onTotalChange };
  const { showSuccess } = useNotification();
  const { confirm, dialog } = useCommonConfirmDialog();
  const theme = useTheme();
  // 좁은 화면에서는 열을 고정하면 밀어 볼 자리가 없어진다.
  const wide = useMediaQuery(theme.breakpoints.up('md'));

  const markChanged = useCallback((next: number) => {
    setChanged(next);
    listeners.current.onDirtyChange(next > 0);
  }, []);

  const load = useCallback(
    async (next: SheetQuery) => {
      const call = (latest.current += 1);
      queryRef.current = next;
      setLoading(true);
      try {
        const page = await fetchSheet(roomRef.current.id, next);
        if (call !== latest.current) return;
        changes.current = NO_CHANGES;
        markChanged(0);
        setData((current) => ({ rows: toSheetRows(page.items, roomRef.current, userId), total: page.total, version: current.version + 1 }));
        listeners.current.onTotalChange(page.total);
        setLoadError(null);
      } catch (reason) {
        if (call === latest.current) setLoadError(messageOf(reason, '표를 조회하지 못했습니다.'));
      } finally {
        if (call === latest.current) setLoading(false);
      }
    },
    [markChanged, userId],
  );

  useEffect(() => {
    void load(queryRef.current);
  }, [load, room.id, room.updatedAt]);

  const seenRevision = useRef(revision);
  useEffect(() => {
    if (seenRevision.current === revision) return;
    seenRevision.current = revision;
    if (count(changes.current) === 0) void load(queryRef.current);
  }, [revision, load]);

  // 화면을 닫으면 저장 전 표시와 머리줄 버튼을 남기지 않는다.
  useEffect(() => () => listeners.current.onDirtyChange(false), []);
  useEffect(() => {
    if (changed === 0) return undefined;
    const block = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', block);
    return () => window.removeEventListener('beforeunload', block);
  }, [changed]);

  const discardOk = async () =>
    count(changes.current) === 0 ||
    confirm({
      title: '저장하지 않은 변경이 있습니다',
      description: '계속하면 변경한 내용이 사라집니다.',
      confirmLabel: '버리고 계속',
      cancelLabel: '계속 편집',
    });

  const search = async (next = filter, page = 1) => {
    if (!(await discardOk())) return;
    setSaveError(null);
    setFilter(next);
    await load({ page, keyword: next.keyword.trim(), ...toSheetConditions(roomRef.current, next.values) });
  };

  const save = async () => {
    if (saving) return;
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
      await saveSheet(room.id, toSheetBatch(current, room));
      changes.current = NO_CHANGES;
      showSuccess('저장되었습니다.');
      await load(queryRef.current);
      onSaved();
    } catch (reason) {
      // 실패하면 입력한 내용을 그대로 둔다.
      setSaveError(messageOf(reason, '저장하지 못했습니다.'));
    } finally {
      setSaving(false);
    }
  };

  const openImport = async () => {
    if (!(await discardOk())) return;
    if (count(changes.current) > 0) await load(queryRef.current);
    setImportOpen(true);
  };

  /** 현재 검색 조건의 전체 행을 내려받는다. */
  const download = async (columns: F1GridColumn<WorksGridRow>[]) => {
    if (downloading.current) return;
    downloading.current = true;
    setSaveError(null);
    try {
      const all: WorkspacePost[] = [];
      for (let page = 1; ; page += 1) {
        const next = await fetchSheet(room.id, { ...queryRef.current, page });
        if (next.total > MAX_DOWNLOAD_ROWS) throw new Error('10,000행까지 내려받을 수 있습니다. 조건을 좁혀 주세요.');
        all.push(...next.items);
        if (all.length >= next.total || next.items.length === 0) break;
      }
      await exportGridRowsToExcel(
        columns,
        toSheetRows(all, room, userId),
        room.name.replace(/[\\/:*?"<>|]/g, '_'),
      );
    } catch (reason) {
      setSaveError(messageOf(reason, '내려받지 못했습니다.'));
    } finally {
      downloading.current = false;
    }
  };

  // 머리줄 버튼은 페이지가 그리므로, 누를 때는 최신 상태를 보는 함수를 부른다.
  const handlers = useRef({ search, save, openImport });
  handlers.current = { search, save, openImport };
  useEffect(() => {
    onActionsChange([
      {
        key: 'workspace-sheet',
        actions: [
          ...(canWrite ? [{ key: 'new', label: '행 추가', icon: AddOutlined, onClick: () => gridRef.current?.addRow() }] : []),
          { key: 'search', label: '조회', icon: SearchOutlined, onClick: () => void handlers.current.search() },
          // 휴대폰에서는 파일을 올릴 일이 드물고, 저장 버튼이 아랫줄로 밀린다.
          ...(canWrite && wide
            ? [{ key: 'upload', label: '엑셀 올리기', icon: UploadFileOutlined, onClick: () => void handlers.current.openImport() }]
            : []),
          ...(canWrite
            ? [{ key: 'save', label: '저장', icon: SaveOutlined, saving, disabled: changed === 0, onClick: () => void handlers.current.save() }]
            : []),
        ],
      },
    ]);
  }, [canWrite, wide, saving, changed, onActionsChange]);
  useEffect(() => () => onActionsChange([]), [onActionsChange]);

  // 남의 글 제목은 잠근다.
  const openRef = useRef(onOpenPost);
  openRef.current = onOpenPost;
  // 색이 바뀔 때만 컬럼을 다시 만들도록 '상태 id·색' 목록을 글자 하나로 둔다.
  const statusColors = JSON.stringify(room.columns.filter((item) => item.color).map((item) => [item.id, item.color]));
  const arrangeColumns = useCallback((columns: F1GridColumn<WorksGridRow>[]): F1GridColumn<WorksGridRow>[] => {
    // 문서번호를 누르면 다른 현황처럼 오른쪽에 상세(본문·첨부·댓글)가 열린다.
    const docNoColumn: F1GridColumn<WorksGridRow> = {
      field: 'docNo',
      headerName: '문서번호',
      type: 'text',
      width: wide ? 160 : 150,
      align: 'center',
      editable: false,
      ...(wide ? { pinned: 'left' as const } : {}),
      renderCell: ({ row }) =>
        row.rowId === undefined ? null : (
          <Link component="button" type="button" underline="hover" aria-label={`${String(row.docNo || row[`c${TITLE_COLUMN_ID}`] || '')} 상세 보기`}
            onClick={() => openRef.current(String(row.rowId))}
            // 다른 현황의 번호 링크와 같은 모양.
            sx={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600, fontSize: 'inherit', verticalAlign: 'baseline' }}>
            {/* 번호를 받기 전의 옛 글도 열 수 있게 한다. */}
            {String(row.docNo || '보기')}
          </Link>
        ),
    };
    const colors = new Map<string, string>(JSON.parse(statusColors) as [string, string][]);
    const [title, ...rest] = columns.map((column) => {
      if (column.field === `c${TITLE_COLUMN_ID}`) {
        return {
          ...column,
          width: wide ? 240 : 180,
          editable: canWrite ? (row: WorksGridRow) => row.rowId === undefined || row.mine === true : false,
        };
      }
      // 진행률 막대는 간트처럼 그 글의 상태 색을 따른다.
      if (column.type === 'progress') {
        return { ...column, progressColor: (row: WorksGridRow) => colors.get(String(row[STATUS_KEY])) };
      }
      return column.field === `c${STATUS_COLUMN_ID}` ? { ...column, width: 100 } : column;
    });
    return [docNoColumn, title, ...rest];
  }, [canWrite, wide, statusColors]);

  const error = saveError ?? loadError;
  const pages = Math.max(1, Math.ceil(data.total / SHEET_PAGE_SIZE));
  const empty = !loading && !loadError && data.total === 0 && changed === 0;
  const hint = empty
    ? `이 조건에 맞는 글이 없습니다. 등록일 기간을 넓히${canWrite ? '거나 행 추가로 새 글을 넣으세요.' : '세요.'}`
    : null;

  return (
    <Box data-testid="workspace-sheet" sx={{ flex: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
      {filterSlot
        ? createPortal(
            <SheetFilterMenu fields={searchFields} applied={filter} defaults={defaults} onApply={(next) => void search(next)} />,
            filterSlot,
          )
        : null}
      {error ? <Alert severity="error" sx={{ mt: 1, whiteSpace: 'pre-line' }}>{error}</Alert> : null}
      {changed > 0 || hint ? (
        <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', minHeight: 32, mt: 0.5 }}>
          {changed > 0 ? <Chip size="small" color="warning" variant="outlined" label={`저장 전 변경 ${changed}건`} /> : null}
          {hint ? <Typography variant="caption" color="text.secondary">{hint}</Typography> : null}
        </Stack>
      ) : null}
      {data.version > 0 ? (
        <Box sx={{ mt: error || hint || changed > 0 ? 1 : 0, flexShrink: 0 }}>
          <SheetCharts
            key={`${room.id}-${room.updatedAt}`}
            source={roomChartSource(room.id)}
            title="차트"
            // 제목은 글마다 달라 묶는 기준이 되지 않는다.
            columns={toSheetDefinition(room).filter((item) => item.columnId !== TITLE_COLUMN_ID)}
            query={queryRef.current}
            version={data.version}
          />
        </Box>
      ) : null}
      <Box sx={{ flex: '1 0 auto', height: 320, minWidth: 0, mt: 0.5 }}>
        <SheetGrid
          key={`${room.id}-${data.version}-${room.updatedAt}`}
          appId={Number(room.id)}
          storageKey={`works-room-sheet-${room.id}-v2`}
          ariaLabel="방 표"
          columns={toSheetDefinition(room)}
          rows={data.rows}
          gridRef={gridRef}
          editable={canWrite}
          loading={loading}
          arrangeColumns={arrangeColumns}
          onExport={(columns) => void download(columns)}
          onChanges={(next) => {
            changes.current = next;
            markChanged(count(next));
          }}
        />
      </Box>
      {pages > 1 ? (
        <Pagination count={pages} page={queryRef.current.page} onChange={(_, page) => void search(filter, page)} sx={{ pt: 1, alignSelf: 'center' }} />
      ) : null}
      <ExcelImportDialog
        open={importOpen}
        app={{ name: room.name, columns: toSheetDefinition(room) }}
        onClose={() => setImportOpen(false)}
        onImport={async (items) => {
          const added = await importSheet(room.id, items);
          showSuccess(`${added}행을 등록했습니다.`);
          await load({ ...queryRef.current, page: 1 });
          onSaved();
        }}
      />
      {dialog}
    </Box>
  );
}
