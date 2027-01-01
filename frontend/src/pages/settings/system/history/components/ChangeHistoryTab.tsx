import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ClearIcon from '@mui/icons-material/Clear';
import { Alert, Button, Box, FormControlLabel, IconButton, Link, Switch, TextField } from '@mui/material';
import { ChangeDiffView } from '../../../../../shared/components/change-history/ChangeDiffView';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { F1Grid, type F1GridColumn } from '@f1soft/f1-grid';
import { PageLoadBoundary } from '../../../../../shared/components/PageLoadBoundary';
import { PageMessageArea } from '../../../../../shared/components/PageMessageArea';
import { PageMessageSlot } from '../../../../../shared/components/PageMessageSlot';
import { PageSearchArea } from '../../../../../shared/components/PageSearchArea';
import type { PageSearchField, PageSearchFieldValue } from '../../../../../shared/components/page-search/searchFields';
import { SearchResultMessage } from '../../../../../shared/components/SearchResultMessage';
import { useInitialLoadState } from '../../../../../shared/hooks/useInitialLoadState';
import { defaultAccessPeriod, formatOccurredAt } from '../data/accessHistoryFormat';
import { periodOf, validatePeriod } from '../data/historyPeriod';
import { getChangeHistory } from '../services/changeHistory.service';
import {
  HISTORY_CODE_GROUPS,
  labelOf,
  useHistoryCodeOptions,
  type HistoryCodeOption,
} from '../hooks/useHistoryCodeOptions';
import {
  CHANGE_ACTION_LABELS,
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
type AppliedFilter = ChangeHistoryQuery;

const ACTION_CODES = Object.keys(CHANGE_ACTION_LABELS) as ChangeActionCd[];

/** 선택지는 모듈관리(모듈)와 공통코드(구분·문서 종류)에서 읽는다. */
type ChangeCodeOptions = {
  modules: HistoryCodeOption[];
  docTypes: HistoryCodeOption[];
  actions: HistoryCodeOption[];
};

const textOf = (value: PageSearchFieldValue | undefined) => (typeof value === 'string' ? value : '');

function toFilter(values: SearchValues, keyword: string, recentOnly: boolean): AppliedFilter {
  const { from, to } = periodOf(values.period);
  const actionCd = ACTION_CODES.find((code) => code === values.actionCd);
  const moduleCd = textOf(values.moduleCd);
  const docType = textOf(values.docType);
  return {
    from,
    to,
    unpaged: true,
    recentOnly,
    ...(moduleCd ? { moduleCd } : {}),
    ...(docType ? { docType } : {}),
    ...(actionCd ? { actionCd } : {}),
    ...(keyword.trim() ? { keyword: keyword.trim() } : {}),
  };
}

const whoOf = (row: ChangeHistoryRow) => {
  const name = row.changedByNm?.trim();
  const loginId = row.changedByLoginId?.trim();
  if (name) return loginId ? `${name}(${loginId})` : name;
  return row.changedBy ? `(${row.changedBy})` : '';
};
const moduleLabel = (row: ChangeHistoryRow, codes: ChangeCodeOptions) => labelOf(codes.modules, row.moduleCd);
const actionLabelOf = (row: ChangeHistoryRow, codes: ChangeCodeOptions) =>
  labelOf(codes.actions, row.actionCd) !== row.actionCd
    ? labelOf(codes.actions, row.actionCd)
    : CHANGE_ACTION_LABELS[row.actionCd as ChangeActionCd] ?? row.actionCd;
/** 공통코드에 없는 문서 종류는 서버가 내려준 표시명, 그것도 없으면 코드 원문을 보여 준다. */
const docTypeLabelOf = (row: ChangeHistoryRow, codes: ChangeCodeOptions) => {
  const label = labelOf(codes.docTypes, row.docType);
  return label !== row.docType ? label : row.docTypeNm ?? row.docType;
};

function createColumns(onOpen: (row: ChangeHistoryRow) => void, codes: ChangeCodeOptions): F1GridColumn<ChangeHistoryRow>[] {
  const text = (
    field: keyof ChangeHistoryRow, headerName: string, width: number, extra: Partial<F1GridColumn<ChangeHistoryRow>> = {},
  ): F1GridColumn<ChangeHistoryRow> => ({ field, headerName, width, editable: false, search: { hidden: true }, ...extra });
  return [
    { field: 'changeHistoryId', headerName: 'No', type: 'rownumber', width: 56, align: 'center', search: { hidden: true } },
    text('changedAt', '변경시각', 160, { align: 'center', getValue: (row) => formatOccurredAt(row.changedAt) }),
    text('actionCd', '구분', 80, { align: 'center', getValue: (row) => actionLabelOf(row, codes) }),
    text('moduleCd', '모듈', 100, { align: 'center', getValue: (row) => moduleLabel(row, codes) }),
    text('docType', '문서 종류', 110, { align: 'center', getValue: (row) => docTypeLabelOf(row, codes) }),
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

const fieldsFor = (codes: ChangeCodeOptions): PageSearchField[] => [
  { field: 'period', label: '조회 기간', type: 'date', required: true, searchSpan: 2 },
  { field: 'moduleCd', label: '모듈', type: 'select', searchSpan: 1, options: codes.modules },
  { field: 'docType', label: '문서 종류', type: 'select', searchSpan: 1, options: codes.docTypes },
  { field: 'actionCd', label: '구분', type: 'select', searchSpan: 1, options: codes.actions },
];

const errorMessage = (cause: unknown) => (cause instanceof Error && cause.message ? cause.message : '업무 변경 이력을 조회하지 못했습니다.');

/** 업무 변경 이력 탭: 기간 필수 검색과 업무·문서·변경자별 최신 이력 필터. */
export function ChangeHistoryTab({ canExportExcel, onSearchAction }: Props) {
  const defaults = useMemo<SearchValues>(() => ({ period: defaultAccessPeriod(), moduleCd: '', docType: '', actionCd: '' }), []);
  const [draft, setDraft] = useState<SearchValues>(defaults);
  const [applied, setApplied] = useState<SearchValues>(defaults);
  const [keyword, setKeyword] = useState('');
  const [recentOnly, setRecentOnly] = useState(true);
  const [rows, setRows] = useState<ChangeHistoryRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [validation, setValidation] = useState<string[]>([]);
  const [searchSeq, setSearchSeq] = useState(0);
  const [selected, setSelected] = useState<ChangeHistoryRow | null>(null);
  const { start, succeed, fail, ...initialLoad } = useInitialLoadState({ networkOnly: true });
  const loadId = useRef(0);
  const lastFilter = useRef<AppliedFilter>(toFilter(defaults, '', true));
  const { options: codeGroups, modules } = useHistoryCodeOptions(
    [HISTORY_CODE_GROUPS.changeAction, HISTORY_CODE_GROUPS.changeModule, HISTORY_CODE_GROUPS.changeDocType], true,
  );
  const codes = useMemo<ChangeCodeOptions>(() => ({
    modules,
    docTypes: codeGroups[HISTORY_CODE_GROUPS.changeDocType] ?? [],
    // 구분 공통코드가 아직 없으면 기존 고정 문구로 선택지를 채운다.
    actions: codeGroups[HISTORY_CODE_GROUPS.changeAction]?.length
      ? codeGroups[HISTORY_CODE_GROUPS.changeAction]
      : ACTION_CODES.map((code) => ({ value: code, label: CHANGE_ACTION_LABELS[code] })),
  }), [modules, codeGroups]);
  const fieldsDef = useMemo(() => {
    const moduleCd = textOf(draft.moduleCd);
    const moduleItem = codeGroups[HISTORY_CODE_GROUPS.changeModule]?.find((item) => item.value === moduleCd);
    const docTypes = moduleCd
      ? codes.docTypes.filter((item) => moduleItem?.id && item.parentId === moduleItem.id)
      : codes.docTypes;
    return fieldsFor({ ...codes, docTypes });
  }, [codes, codeGroups, draft.moduleCd]);
  const columns = useMemo(() => createColumns(setSelected, codes), [codes]);

  const load = useCallback(async (filter: AppliedFilter) => {
    const id = ++loadId.current;
    lastFilter.current = filter;
    setLoading(true);
    setError('');
    start();
    try {
      const result = await getChangeHistory(filter);
      if (id !== loadId.current) return;
      setRows(result.items);
      setTotal(result.total);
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
  }, [start, succeed, fail]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void load(lastFilter.current); });
    return () => { active = false; };
  }, [load]);

  const runSearch = (values: SearchValues, text: string) => {
    const errors = validatePeriod(values.period);
    setValidation(errors);
    if (errors.length) return;
    setApplied(values);
    void load(toFilter(values, text, recentOnly));
  };

  const runRef = useRef<() => void>(() => undefined);
  useEffect(() => { runRef.current = () => runSearch(draft, keyword); });
  const runStable = useCallback(() => runRef.current(), []);
  useEffect(() => { onSearchAction?.({ run: runStable, disabled: loading }); }, [onSearchAction, runStable, loading]);

  return (
    <PageLoadBoundary {...initialLoad} label="업무 변경 이력" onRetry={() => void load(lastFilter.current)}>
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
        detailExtraContent={(
          <FormControlLabel
            control={<Switch checked={recentOnly} onChange={(event) => setRecentOnly(event.target.checked)} size="small" />}
            label="최근 이력만 보기"
            sx={{ m: 0, whiteSpace: 'nowrap' }}
          />
        )}
        detailExtraActiveFilterCount={recentOnly ? 0 : 1}
        onDetailValuesChange={(values) => setDraft((current) => (
          textOf(current.moduleCd) !== textOf(values.moduleCd) ? { ...values, docType: '' } : values
        ))}
        onDetailSearch={(values) => runSearch(values, keyword)}
        onDetailReset={(values) => {
          setValidation([]);
          setDraft(values);
          setApplied(values);
          setKeyword('');
          setRecentOnly(true);
          void load(toFilter(values, '', true));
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
            storageKey="settings-change-history-v2"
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
      </Box>
      <CommonDialog
        open={selected !== null}
        onClose={() => setSelected(null)}
        title="변경 내용 비교"
        actions={<Button onClick={() => setSelected(null)}>닫기</Button>}
        size="lg"
        description={selected
          ? `${docTypeLabelOf(selected, codes)} ${selected.docNo ?? selected.docId} · ${actionLabelOf(selected, codes)} · ${formatOccurredAt(selected.changedAt)} · ${whoOf(selected)}`
          : undefined}
      >
        {selected ? <ChangeDiffView before={selected.beforeSnapshot} after={selected.afterSnapshot} docType={selected.docType} /> : null}
      </CommonDialog>
    </PageLoadBoundary>
  );
}
