import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ClearIcon from '@mui/icons-material/Clear';
import { Alert, Box, IconButton, Pagination, TextField } from '@mui/material';
import { F1Grid, type F1GridColumn } from '../../../../../shared/components/f1-grid';
import { normalizeDateInput } from '../../../../../shared/components/f1-grid/editing/dateInput';
import { PageLoadBoundary } from '../../../../../shared/components/PageLoadBoundary';
import { PageMessageArea } from '../../../../../shared/components/PageMessageArea';
import { PageMessageSlot } from '../../../../../shared/components/PageMessageSlot';
import { PageSearchArea } from '../../../../../shared/components/PageSearchArea';
import type { PageSearchField, PageSearchFieldValue } from '../../../../../shared/components/page-search/searchFields';
import { SearchResultMessage } from '../../../../../shared/components/SearchResultMessage';
import { useInitialLoadState } from '../../../../../shared/hooks/useInitialLoadState';
import { usePagination } from '../../../../../shared/hooks/usePagination';
import { defaultAccessPeriod, formatOccurredAt, localDate } from '../data/accessHistoryFormat';
import { getAccessHistory } from '../services/accessHistory.service';
import {
  ACCESS_EVENT_LABELS,
  ACCESS_FAIL_REASON_LABELS,
  ACCESS_HISTORY_PAGE_SIZE,
  type AccessEventCd,
  type AccessFailReason,
  type AccessHistoryQuery,
  type AccessLogRow,
} from '../types/accessHistory.types';

export type AccessSearchAction = { run: () => void; disabled: boolean };
type Props = {
  isPlatformAdmin: boolean;
  canExportExcel: boolean;
  /** 헤더의 조회 버튼이 이 탭의 검색 상태로 조회하도록 실행 함수와 비활성 여부를 알린다. */
  onSearchAction?: (action: AccessSearchAction) => void;
};
type SearchValues = Record<string, PageSearchFieldValue>;
type AppliedFilter = Omit<AccessHistoryQuery, 'page' | 'size'>;

const MAX_RANGE_DAYS = 31;
const DAY_MS = 24 * 60 * 60 * 1000;
const EVENT_CODES = Object.keys(ACCESS_EVENT_LABELS) as AccessEventCd[];

/** 8자리 붙여쓰기(yyyyMMdd)는 상세 검색 패널과 같게 yyyy-MM-dd 로 바꾼다. 실제 없는 날짜는 원문을 유지해 검증에서 걸러진다. */
const normalizeCompactDate = (raw: string) => {
  const text = raw.trim();
  return /^[0-9]{8}$/.test(text) ? normalizeDateInput(text) || text : text;
};

const periodOf = (value: PageSearchFieldValue | undefined) => ({
  from: value && typeof value === 'object' ? normalizeCompactDate(value.from ?? '') : '',
  to: value && typeof value === 'object' ? normalizeCompactDate(value.to ?? '') : '',
});

/** yyyy-MM-dd 형식이며 실제로 존재하는 날짜인지 확인한다. */
function isIsoDate(value: string): boolean {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  return !Number.isNaN(date.getTime()) && localDate(date) === value;
}

/** 검증 실패 문구 목록을 돌려 준다. 비어 있으면 통과다. */
function validate(values: SearchValues, isPlatformAdmin: boolean): string[] {
  const errors: string[] = [];
  const { from, to } = periodOf(values.period);
  if (!from || !to) {
    errors.push('조회 기간의 시작일과 종료일을 모두 입력해 주세요.');
  } else if (!isIsoDate(from) || !isIsoDate(to)) {
    errors.push('조회 기간은 yyyy-MM-dd 형식의 올바른 날짜로 입력해 주세요.');
  } else {
    const days = (Date.parse(`${to}T00:00:00`) - Date.parse(`${from}T00:00:00`)) / DAY_MS;
    if (days < 0) errors.push('조회 기간의 시작일은 종료일보다 늦을 수 없습니다.');
    else if (days + 1 > MAX_RANGE_DAYS) errors.push(`조회 기간은 최대 ${MAX_RANGE_DAYS}일까지 선택할 수 있습니다.`);
  }
  const tenant = String(values.tenantId ?? '').trim();
  if (isPlatformAdmin && tenant && !/^[1-9]\d*$/.test(tenant)) errors.push('테넌트 ID는 1 이상의 숫자로 입력해 주세요.');
  return errors;
}

function toFilter(values: SearchValues, keyword: string, isPlatformAdmin: boolean): AppliedFilter {
  const { from, to } = periodOf(values.period);
  const eventCd = EVENT_CODES.find((code) => code === values.eventCd);
  const tenant = String(values.tenantId ?? '').trim();
  return {
    from,
    to,
    ...(eventCd ? { eventCd } : {}),
    ...(keyword.trim() ? { keyword: keyword.trim() } : {}),
    ...(isPlatformAdmin && tenant ? { tenantId: Number(tenant) } : {}),
  };
}

function createColumns(isPlatformAdmin: boolean): F1GridColumn<AccessLogRow>[] {
  const text = (
    field: keyof AccessLogRow, headerName: string, width: number, extra: Partial<F1GridColumn<AccessLogRow>> = {},
  ): F1GridColumn<AccessLogRow> => ({ field, headerName, width, editable: false, search: { hidden: true }, ...extra });
  return [
    text('occurredAt', '발생시각', 160, { align: 'center', getValue: (row) => formatOccurredAt(row.occurredAt) }),
    text('eventCd', '구분', 100, { align: 'center', getValue: (row) => ACCESS_EVENT_LABELS[row.eventCd] ?? row.eventCd }),
    ...(isPlatformAdmin ? [text('tenantId', '테넌트', 80, { align: 'center' })] : []),
    text('loginCode', '사용자', 200, {
      getValue: (row) => [row.userNm, row.loginCode ? `(${row.loginCode})` : ''].filter(Boolean).join(' '),
    }),
    text('menuNm', '메뉴', 160, { getValue: (row) => (row.eventCd === 'MENU_OPEN' ? row.menuNm ?? '' : '') }),
    text('failReason', '사유', 100, {
      align: 'center',
      getValue: (row) => (row.eventCd === 'LOGIN_FAIL' && row.failReason
        ? ACCESS_FAIL_REASON_LABELS[row.failReason as AccessFailReason] ?? row.failReason : ''),
    }),
    text('ip', 'IP', 130),
    text('userAgent', '브라우저', 320),
  ];
}

const fieldsFor = (isPlatformAdmin: boolean): PageSearchField[] => [
  { field: 'period', label: '조회 기간', type: 'date', required: true, searchSpan: 2 },
  {
    field: 'eventCd', label: '구분', type: 'select', searchSpan: 1,
    options: EVENT_CODES.map((code) => ({ value: code, label: ACCESS_EVENT_LABELS[code] })),
  },
  ...(isPlatformAdmin ? [{ field: 'tenantId', label: '테넌트 ID', type: 'number', searchSpan: 1 } as PageSearchField] : []),
];

const errorMessage = (cause: unknown) => (cause instanceof Error && cause.message ? cause.message : '접속 이력을 조회하지 못했습니다.');

/** 접속 이력 탭: 기간 필수 검색 + 20건 단위 서버 페이징 목록. 기준 화면은 계정관리(검색 영역 + 목록)다. */
export function AccessHistoryTab({ isPlatformAdmin, canExportExcel, onSearchAction }: Props) {
  const defaults = useMemo<SearchValues>(() => ({ period: defaultAccessPeriod(), eventCd: '' }), []);
  const [draft, setDraft] = useState<SearchValues>(defaults);
  const [applied, setApplied] = useState<SearchValues>(defaults);
  const [keyword, setKeyword] = useState('');
  const [rows, setRows] = useState<AccessLogRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [validation, setValidation] = useState<string[]>([]);
  const [searchSeq, setSearchSeq] = useState(0);
  const { page, setPage } = usePagination({ initialPageSize: ACCESS_HISTORY_PAGE_SIZE });
  const { start, succeed, fail, ...initialLoad } = useInitialLoadState({ networkOnly: true });
  const loadId = useRef(0);
  const lastFilter = useRef<AppliedFilter>(toFilter(defaults, '', isPlatformAdmin));
  const lastPage = useRef(1);
  const fieldsDef = useMemo(() => fieldsFor(isPlatformAdmin), [isPlatformAdmin]);
  const columns = useMemo(() => createColumns(isPlatformAdmin), [isPlatformAdmin]);

  const load = useCallback(async (filter: AppliedFilter, nextPage: number) => {
    const id = ++loadId.current;
    lastFilter.current = filter;
    lastPage.current = nextPage;
    setLoading(true);
    setError('');
    start();
    try {
      const result = await getAccessHistory({ ...filter, page: nextPage, size: ACCESS_HISTORY_PAGE_SIZE });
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
    const errors = validate(values, isPlatformAdmin);
    setValidation(errors);
    if (errors.length) return;
    setApplied(values);
    void load(toFilter(values, text, isPlatformAdmin), 1);
  };

  const runRef = useRef<() => void>(() => undefined);
  useEffect(() => { runRef.current = () => runSearch(draft, keyword); });
  const runStable = useCallback(() => runRef.current(), []);
  useEffect(() => { onSearchAction?.({ run: runStable, disabled: loading }); }, [onSearchAction, runStable, loading]);

  const pageCount = Math.max(1, Math.ceil(total / ACCESS_HISTORY_PAGE_SIZE));
  return (
    <PageLoadBoundary {...initialLoad} label="접속 이력" onRetry={() => void load(lastFilter.current, lastPage.current)}>
      <PageSearchArea
        searchField={(
          <TextField
            size="small"
            margin="none"
            placeholder="로그인 코드·이름 검색"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            slotProps={{
              htmlInput: { 'aria-label': '접속 이력 검색', maxLength: 50 },
              input: {
                endAdornment: keyword ? (
                  <IconButton size="small" edge="end" aria-label="접속 이력 검색어 초기화" onClick={() => setKeyword('')} sx={{ p: 0.25 }}>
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
          void load(toFilter(values, '', isPlatformAdmin), 1);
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
            ariaLabel="접속 이력 목록"
            storageKey="settings-access-history-v1"
            rows={rows}
            columns={columns}
            rowKey="accessLogId"
            height="100%"
            minHeight={320}
            loading={loading}
            showCheckbox={false}
            selectionMode="row"
            multiSelect={false}
            canExportExcel={canExportExcel}
            excelFileName="접속이력"
            rowFormPlugin={{ enabled: false }}
            allowAddRowInContextMenu={false}
            allowDuplicateRowInContextMenu={false}
            allowDeleteRowInContextMenu={false}
          />
        </Box>
        {total > ACCESS_HISTORY_PAGE_SIZE ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', pt: 2 }}>
            <Pagination
              count={pageCount}
              page={page}
              disabled={loading}
              onChange={(_event, next) => void load(lastFilter.current, next)}
              siblingCount={0}
              aria-label="접속 이력 페이지"
            />
          </Box>
        ) : null}
      </Box>
    </PageLoadBoundary>
  );
}
