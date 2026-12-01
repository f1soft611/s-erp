import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ClearIcon from '@mui/icons-material/Clear';
import { Alert, Box, IconButton, Pagination, TextField } from '@mui/material';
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
import { periodOf } from '../data/historyPeriod';
import { getMailHistory } from '../services/mailHistory.service';
import {
  MAIL_HISTORY_PAGE_SIZE,
  MAIL_HISTORY_RECEIPT_LABELS,
  MAIL_HISTORY_STATUS_LABELS,
  MAIL_HISTORY_STATUS_OPTIONS,
  MAIL_HISTORY_TYPE_OPTIONS,
  type MailHistoryQuery,
  type MailHistoryRow,
} from '../types/mailHistory.types';
import type { AccessSearchAction } from './AccessHistoryTab';

type Props = {
  canExportExcel: boolean;
  onSearchAction?: (action: AccessSearchAction) => void;
};
type SearchValues = Record<string, PageSearchFieldValue>;
type AppliedFilter = Omit<MailHistoryQuery, 'pageIndex' | 'pageUnit'>;

function toFilter(values: SearchValues, recipient: string): AppliedFilter {
  const { from, to } = periodOf(values.period);
  const statusCd = MAIL_HISTORY_STATUS_OPTIONS.find((option) => option.value === values.statusCd)?.value;
  const mailTypeCd = MAIL_HISTORY_TYPE_OPTIONS.find((option) => option.value === values.mailTypeCd)?.value;
  return {
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(statusCd ? { statusCd } : {}),
    ...(recipient.trim() ? { recipient: recipient.trim() } : {}),
    ...(mailTypeCd ? { mailTypeCd } : {}),
  };
}

function createColumns(): F1GridColumn<MailHistoryRow>[] {
  const text = (
    field: keyof MailHistoryRow,
    headerName: string,
    width: number,
    extra: Partial<F1GridColumn<MailHistoryRow>> = {},
  ): F1GridColumn<MailHistoryRow> => ({ field, headerName, width, editable: false, search: { hidden: true }, ...extra });
  return [
    text('sentAt', '발송시각', 160, { align: 'center', getValue: (row) => formatOccurredAt(row.sentAt ?? row.createdAt) }),
    text('recipientEmail', '수신자', 230, {
      getValue: (row) => [row.recipientName, row.recipientEmail].filter(Boolean).join(' · '),
    }),
    text('subject', '제목', 260),
    text('mailTypeCd', '메일 종류', 120, {
      align: 'center',
      getValue: (row) => MAIL_HISTORY_TYPE_OPTIONS.find((option) => option.value === row.mailTypeCd)?.label ?? row.mailTypeCd,
    }),
    text('statusCd', '발송 상태', 110, {
      align: 'center',
      getValue: (row) => MAIL_HISTORY_STATUS_LABELS[row.statusCd] ?? row.statusCd,
    }),
    text('receiptStatus', '수신 확인', 130, {
      align: 'center',
      getValue: (row) => (row.receiptStatus ? MAIL_HISTORY_RECEIPT_LABELS[row.receiptStatus] ?? row.receiptStatus : ''),
    }),
    text('failReason', '실패 사유', 200),
  ];
}

const fieldsFor = (): PageSearchField[] => [
  { field: 'period', label: '조회 기간', type: 'date', required: true, searchSpan: 2 },
  {
    field: 'statusCd', label: '발송 상태', type: 'select', searchSpan: 1,
    options: MAIL_HISTORY_STATUS_OPTIONS.map((option) => ({ value: option.value, label: option.label })),
  },
  {
    field: 'mailTypeCd', label: '메일 종류', type: 'select', searchSpan: 1,
    options: MAIL_HISTORY_TYPE_OPTIONS.map((option) => ({ value: option.value, label: option.label })),
  },
];

const errorMessage = (cause: unknown) =>
  cause instanceof Error && cause.message ? cause.message : '메일 발송 이력을 조회하지 못했습니다.';

/** 메일 발송 이력 탭: 기존 API의 선택 조건과 20건 단위 페이징을 사용한다. */
export function MailHistoryTab({ canExportExcel, onSearchAction }: Props) {
  const defaults = useMemo<SearchValues>(() => ({
    period: defaultAccessPeriod(),
    statusCd: '',
    mailTypeCd: '',
  }), []);
  const [draft, setDraft] = useState<SearchValues>(defaults);
  const [applied, setApplied] = useState<SearchValues>(defaults);
  const [recipient, setRecipient] = useState('');
  const [rows, setRows] = useState<MailHistoryRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [validation, setValidation] = useState('');
  const [searchSeq, setSearchSeq] = useState(0);
  const { page, setPage } = usePagination({ initialPageSize: MAIL_HISTORY_PAGE_SIZE });
  const { start, succeed, fail, ...initialLoad } = useInitialLoadState({ networkOnly: true });
  const loadId = useRef(0);
  const lastFilter = useRef<AppliedFilter>(toFilter(defaults, ''));
  const lastPage = useRef(1);
  const fieldsDef = useMemo(() => fieldsFor(), []);
  const columns = useMemo(() => createColumns(), []);

  const load = useCallback(async (filter: AppliedFilter, nextPage: number) => {
    const id = ++loadId.current;
    lastFilter.current = filter;
    lastPage.current = nextPage;
    setLoading(true);
    setError('');
    start();
    try {
      const result = await getMailHistory({ ...filter, pageIndex: nextPage, pageUnit: MAIL_HISTORY_PAGE_SIZE });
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

  const runSearch = (values: SearchValues, searchRecipient: string) => {
    const { from, to } = periodOf(values.period);
    if (!from || !to) {
      setValidation('조회 기간의 시작일과 종료일을 모두 입력해 주세요.');
      return;
    }
    setValidation('');
    setApplied(values);
    void load(toFilter(values, searchRecipient), 1);
  };

  const runRef = useRef<() => void>(() => undefined);
  useEffect(() => { runRef.current = () => runSearch(draft, recipient); });
  const runStable = useCallback(() => runRef.current(), []);
  useEffect(() => { onSearchAction?.({ run: runStable, disabled: loading }); }, [onSearchAction, runStable, loading]);

  const pageCount = Math.max(1, Math.ceil(total / MAIL_HISTORY_PAGE_SIZE));
  return (
    <PageLoadBoundary {...initialLoad} label="메일 발송 이력" onRetry={() => void load(lastFilter.current, lastPage.current)}>
      <PageSearchArea
        searchField={(
          <TextField
            size="small"
            margin="none"
            placeholder="수신자 검색"
            value={recipient}
            onChange={(event) => setRecipient(event.target.value)}
            slotProps={{
              htmlInput: { 'aria-label': '메일 발송 이력 검색', maxLength: 100 },
              input: {
                endAdornment: recipient ? (
                  <IconButton size="small" edge="end" aria-label="메일 발송 이력 검색어 초기화" onClick={() => setRecipient('')} sx={{ p: 0.25 }}>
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
        onDefaultSearch={() => runSearch(draft, recipient)}
        detailFields={fieldsDef}
        detailValues={draft}
        appliedDetailValues={applied}
        defaultValues={defaults}
        onDetailValuesChange={setDraft}
        onDetailSearch={(values) => runSearch(values, recipient)}
        onDetailReset={(values) => {
          setValidation('');
          setDraft(values);
          setApplied(values);
          setRecipient('');
          void load(toFilter(values, ''), 1);
        }}
        detailLoading={loading}
      />
      <Box sx={{ px: 2, pt: 2, pb: 2, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, flex: 1 }}>
        <PageMessageSlot>
          {error ? <PageMessageArea message={error} onClose={() => setError('')} horizontalPadding="none" pageSpacing="contained" /> : null}
          {validation ? (
            <Alert severity="error" onClose={() => setValidation('')} role="alert" sx={{ mb: 2, overflowWrap: 'anywhere' }}>
              {validation}
            </Alert>
          ) : null}
          {loaded ? <SearchResultMessage key={searchSeq} resultCount={total} horizontalPadding="none" pageSpacing="contained" /> : null}
        </PageMessageSlot>
        <Box sx={{ flex: 1, minHeight: 320, minWidth: 0, overflow: 'hidden' }}>
          <F1Grid
            ariaLabel="메일 발송 이력 목록"
            storageKey="settings-mail-history-v1"
            rows={rows}
            columns={columns}
            rowKey="mailId"
            height="100%"
            minHeight={320}
            loading={loading}
            showCheckbox={false}
            selectionMode="row"
            multiSelect={false}
            canExportExcel={canExportExcel}
            excelFileName="메일발송이력"
            rowFormPlugin={{ enabled: false }}
            allowAddRowInContextMenu={false}
          />
        </Box>
        {pageCount > 1 ? (
          <Pagination
            count={pageCount}
            page={page}
            onChange={(_event, nextPage) => void load(lastFilter.current, nextPage)}
            disabled={loading}
            aria-label="메일 발송 이력 페이지"
            sx={{ alignSelf: 'center', pt: 1 }}
          />
        ) : null}
      </Box>
    </PageLoadBoundary>
  );
}
