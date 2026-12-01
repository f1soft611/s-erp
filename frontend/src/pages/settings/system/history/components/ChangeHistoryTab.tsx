import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ClearIcon from '@mui/icons-material/Clear';
import { Alert, Box, IconButton, Link, Pagination, TextField } from '@mui/material';
import { ChangeDiffView } from '../../../../../shared/components/change-history/ChangeDiffView';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { F1Grid, type F1GridColumn } from '../../../../../shared/components/f1-grid';
import { PageLoadBoundary } from '../../../../../shared/components/PageLoadBoundary';
import { PageMessageArea } from '../../../../../shared/components/PageMessageArea';
import { PageMessageSlot } from '../../../../../shared/components/PageMessageSlot';
import { PageSearchArea } from '../../../../../shared/components/PageSearchArea';
import type { PageSearchField, PageSearchFieldValue } from '../../../../../shared/components/page-search/searchFields';
import { SearchResultMessage } from '../../../../../shared/components/SearchResultMessage';
import { useInitialLoadState } from '../../../../../shared/hooks/useInitialLoadState';
import { usePagination } from '../../../../../shared/hooks/usePagination';
import { defaultAccessPeriod, formatOccurredAt } from '../data/accessHistoryFormat';
import { periodOf, validatePeriod } from '../data/historyPeriod';
import { getChangeHistory } from '../services/changeHistory.service';
import {
  CHANGE_ACTION_LABELS,
  CHANGE_DOC_OPTIONS,
  CHANGE_HISTORY_PAGE_SIZE,
  CHANGE_MODULE_OPTIONS,
  type ChangeActionCd,
  type ChangeHistoryQuery,
  type ChangeHistoryRow,
} from '../types/changeHistory.types';

export type ChangeSearchAction = { run: () => void; disabled: boolean };
type Props = {
  canExportExcel: boolean;
  /** 헤더의 조회 버튼이 이 탭의 검색 상태로 조회하도록 실행 함수와 비활성 여부를 알린다. */
  onSearchAction?: (action: ChangeSearchAction) => void;
};
type SearchValues = Record<string, PageSearchFieldValue>;
type AppliedFilter = Omit<ChangeHistoryQuery, 'page' | 'size'>;

const ACTION_CODES = Object.keys(CHANGE_ACTION_LABELS) as ChangeActionCd[];

function toFilter(values: SearchValues, keyword: string): AppliedFilter {
  const { from, to } = periodOf(values.period);
  const actionCd = ACTION_CODES.find((code) => code === values.actionCd);
  const moduleCd = CHANGE_MODULE_OPTIONS.find((option) => option.value === values.moduleCd)?.value;
  const docType = CHANGE_DOC_OPTIONS.find((option) => option.value === values.docType)?.value;
  return {
    from,
    to,
    ...(moduleCd ? { moduleCd } : {}),
    ...(docType ? { docType } : {}),
    ...(actionCd ? { actionCd } : {}),
    ...(keyword.trim() ? { keyword: keyword.trim() } : {}),
  };
}

const whoOf = (row: ChangeHistoryRow) => [row.changedByNm, row.changedBy ? `(${row.changedBy})` : ''].filter(Boolean).join(' ');
const moduleLabel = (row: ChangeHistoryRow) =>
  CHANGE_MODULE_OPTIONS.find((option) => option.value === row.moduleCd)?.label ?? row.moduleCd;
const actionLabel = (row: ChangeHistoryRow) => CHANGE_ACTION_LABELS[row.actionCd as ChangeActionCd] ?? row.actionCd;

function createColumns(onOpen: (row: ChangeHistoryRow) => void): F1GridColumn<ChangeHistoryRow>[] {
  const text = (
    field: keyof ChangeHistoryRow, headerName: string, width: number, extra: Partial<F1GridColumn<ChangeHistoryRow>> = {},
  ): F1GridColumn<ChangeHistoryRow> => ({ field, headerName, width, editable: false, search: { hidden: true }, ...extra });
  return [
    text('changedAt', '변경시각', 160, { align: 'center', getValue: (row) => formatOccurredAt(row.changedAt) }),
    text('actionCd', '구분', 80, { align: 'center', getValue: (row) => actionLabel(row) }),
    text('moduleCd', '모듈', 100, { align: 'center', getValue: (row) => moduleLabel(row) }),
    text('docType', '문서 종류', 110, { align: 'center', getValue: (row) => row.docTypeNm ?? row.docType }),
    text('docNo', '문서번호', 170, {
      type: 'text',
      align: 'center',
      renderCell: ({ row }) => (
        <Link
          component="button"
          type="button"
          underline="hover"
          aria-label={`${row.docNo ?? row.docId} 변경 내용 비교`}
          onClick={(event) => { event.stopPropagation(); onOpen(row); }}
          // 수주현황의 수주번호 링크와 같은 글꼴·굵기·색(Link 기본 색)을 쓴다.
          sx={{
            maxWidth: '100%',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            fontWeight: 600,
            fontSize: 'inherit',
            verticalAlign: 'baseline',
          }}
        >
          {row.docNo ?? String(row.docId)}
        </Link>
      ),
    }),
    text('changedBy', '변경자', 220, { getValue: (row) => whoOf(row) }),
  ];
}

const fieldsFor = (): PageSearchField[] => [
  { field: 'period', label: '조회 기간', type: 'date', required: true, searchSpan: 2 },
  {
    field: 'moduleCd', label: '모듈', type: 'select', searchSpan: 1,
    options: CHANGE_MODULE_OPTIONS.map((option) => ({ value: option.value, label: option.label })),
  },
  {
    field: 'docType', label: '문서 종류', type: 'select', searchSpan: 1,
    options: CHANGE_DOC_OPTIONS.map((option) => ({ value: option.value, label: option.label })),
  },
  {
    field: 'actionCd', label: '구분', type: 'select', searchSpan: 1,
    options: ACTION_CODES.map((code) => ({ value: code, label: CHANGE_ACTION_LABELS[code] })),
  },
];

const errorMessage = (cause: unknown) => (cause instanceof Error && cause.message ? cause.message : '업무 변경 이력을 조회하지 못했습니다.');

/** 업무 변경 이력 탭: 기간 필수 검색 + 20건 단위 서버 페이징 목록. 기준 화면은 접속 이력 탭이다. */
export function ChangeHistoryTab({ canExportExcel, onSearchAction }: Props) {
  const defaults = useMemo<SearchValues>(() => ({ period: defaultAccessPeriod(), moduleCd: '', docType: '', actionCd: '' }), []);
  const [draft, setDraft] = useState<SearchValues>(defaults);
  const [applied, setApplied] = useState<SearchValues>(defaults);
  const [keyword, setKeyword] = useState('');
  const [rows, setRows] = useState<ChangeHistoryRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [validation, setValidation] = useState<string[]>([]);
  const [searchSeq, setSearchSeq] = useState(0);
  const [selected, setSelected] = useState<ChangeHistoryRow | null>(null);
  const { page, setPage } = usePagination({ initialPageSize: CHANGE_HISTORY_PAGE_SIZE });
  const { start, succeed, fail, ...initialLoad } = useInitialLoadState({ networkOnly: true });
  const loadId = useRef(0);
  const lastFilter = useRef<AppliedFilter>(toFilter(defaults, ''));
  const lastPage = useRef(1);
  const fieldsDef = useMemo(() => fieldsFor(), []);
  const columns = useMemo(() => createColumns(setSelected), []);

  const load = useCallback(async (filter: AppliedFilter, nextPage: number) => {
    const id = ++loadId.current;
    lastFilter.current = filter;
    lastPage.current = nextPage;
    setLoading(true);
    setError('');
    start();
    try {
      const result = await getChangeHistory({ ...filter, page: nextPage, size: CHANGE_HISTORY_PAGE_SIZE });
      if (id !== loadId.current) return;
      setRows(result.items);
      setTotal(result.total);
      setPage(nextPage);
      setLoaded(true);
      setSearchSeq((value) => value + 1);
      succeed();
    } catch (cause) {
      if (id !== loadId.current) return;
      fail(cause);
      setError(errorMessage(cause));
    } finally {
      if (id === loadId.current) setLoading(false);
    }
  }, [start, succeed, fail, setPage]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void load(lastFilter.current, 1); });
    return () => { active = false; };
  }, [load]);

  const runSearch = (values: SearchValues, text: string) => {
    const errors = validatePeriod(values.period);
    setValidation(errors);
    if (errors.length) return;
    setApplied(values);
    void load(toFilter(values, text), 1);
  };

  const runRef = useRef<() => void>(() => undefined);
  useEffect(() => { runRef.current = () => runSearch(draft, keyword); });
  const runStable = useCallback(() => runRef.current(), []);
  useEffect(() => { onSearchAction?.({ run: runStable, disabled: loading }); }, [onSearchAction, runStable, loading]);

  const pageCount = Math.max(1, Math.ceil(total / CHANGE_HISTORY_PAGE_SIZE));
  return (
    <PageLoadBoundary {...initialLoad} label="업무 변경 이력" onRetry={() => void load(lastFilter.current, lastPage.current)}>
      <PageSearchArea
        searchField={(
          <TextField
            size="small"
            margin="none"
            placeholder="문서번호·변경자 검색"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            slotProps={{
              htmlInput: { 'aria-label': '업무 변경 이력 검색', maxLength: 50 },
              input: {
                endAdornment: keyword ? (
                  <IconButton size="small" edge="end" aria-label="업무 변경 이력 검색어 초기화" onClick={() => setKeyword('')} sx={{ p: 0.25 }}>
                    <ClearIcon fontSize="small" />
                  </IconButton>
                ) : null,
              },
            }}
            sx={(theme) => ({
              width: '100%', height: 40,
              '& .MuiOutlinedInput-root': { height: '100%', borderRadius: '0 4px 4px 0', backgroundColor: theme.palette.background.paper },
            })}
          />
        )}
        onDefaultSearch={() => runSearch(draft, keyword)}
        detailFields={fieldsDef}
        detailValues={draft}
        appliedDetailValues={applied}
        defaultValues={defaults}
        onDetailValuesChange={setDraft}
        onDetailSearch={(values) => runSearch(values, keyword)}
        onDetailReset={(values) => {
          setValidation([]);
          setDraft(values);
          setApplied(values);
          setKeyword('');
          void load(toFilter(values, ''), 1);
        }}
        detailLoading={loading}
      />
      <Box sx={{ px: 2, pt: 2, pb: 2, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, flex: 1 }}>
        <PageMessageSlot>
          {error ? <PageMessageArea message={error} onClose={() => setError('')} horizontalPadding="none" pageSpacing="contained" /> : null}
          {validation.length ? (
            <Alert severity="error" onClose={() => setValidation([])} role="alert" sx={{ mb: 2, overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>
              {validation.join('\n')}
            </Alert>
          ) : null}
          {loaded ? <SearchResultMessage key={searchSeq} resultCount={total} horizontalPadding="none" pageSpacing="contained" /> : null}
        </PageMessageSlot>
        <Box sx={{ flex: 1, minHeight: 320, minWidth: 0, overflow: 'hidden' }}>
          <F1Grid
            ariaLabel="업무 변경 이력 목록"
            storageKey="settings-change-history-v1"
            rows={rows}
            columns={columns}
            rowKey="changeHistoryId"
            height="100%"
            minHeight={320}
            loading={loading}
            showCheckbox={false}
            selectionMode="row"
            multiSelect={false}
            canExportExcel={canExportExcel}
            excelFileName="업무변경이력"
            rowFormPlugin={{ enabled: false }}
            allowAddRowInContextMenu={false}
            allowDuplicateRowInContextMenu={false}
            allowDeleteRowInContextMenu={false}
          />
        </Box>
        {total > CHANGE_HISTORY_PAGE_SIZE ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', pt: 2 }}>
            <Pagination
              count={pageCount}
              page={page}
              disabled={loading}
              onChange={(_event, next) => void load(lastFilter.current, next)}
              siblingCount={0}
              aria-label="업무 변경 이력 페이지"
            />
          </Box>
        ) : null}
      </Box>
      <CommonDialog
        open={selected !== null}
        onClose={() => setSelected(null)}
        title="변경 내용 비교"
        size="lg"
        description={selected
          ? `${selected.docTypeNm ?? selected.docType} ${selected.docNo ?? selected.docId} · ${actionLabel(selected)} · ${formatOccurredAt(selected.changedAt)} · ${whoOf(selected)}`
          : undefined}
      >
        {selected ? <ChangeDiffView before={selected.beforeSnapshot} after={selected.afterSnapshot} docType={selected.docType} /> : null}
      </CommonDialog>
    </PageLoadBoundary>
  );
}
