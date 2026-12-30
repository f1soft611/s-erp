import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Chip,
  LinearProgress,
  Pagination,
  Stack,
  Typography,
} from '@mui/material';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getDocumentChangeHistory } from '../../services/changeHistory.service';
import {
  CHANGE_ACTION_COLORS,
  CHANGE_ACTION_LABELS,
  CHANGE_HISTORY_PAGE_SIZE,
  type ChangeActionCd,
  type ChangeHistoryResult,
  type ChangeHistoryRow,
} from '../../types/changeHistory';
import { ChangeDiffView } from './ChangeDiffView';

type Props = {
  /** 서버 `ChangeDoc` 이름(예: SALES_ORDER) */
  docType: string;
  docId: number;
  /** 자체 권한을 확인하는 API 로 읽어야 하는 문서(Works 업무 행)만 지정한다. */
  fetchPage?: (page: number, size: number) => Promise<ChangeHistoryResult>;
};

const pad = (value: number) => String(value).padStart(2, '0');
const changedByLabel = (row: ChangeHistoryRow) => {
  const name = row.changedByNm?.trim();
  const loginId = row.changedByLoginId?.trim();
  if (name) return loginId ? `${name}(${loginId})` : name;
  return row.changedBy ? `(${row.changedBy})` : '';
};

/** changedAt은 ISO 문자열이나 epoch 숫자로 올 수 있어 yyyy-MM-dd HH:mm:ss로 보여 준다. */
function formatChangedAt(value: string | number | null): string {
  if (value === null || value === '') return '';
  const asDate = typeof value === 'number' || /^\d{10,}$/.test(value) || /(?:Z|[+-]\d{2}:?\d{2})$/.test(value)
    ? new Date(Number.isNaN(Number(value)) ? value : Number(value))
    : null;
  if (asDate && !Number.isNaN(asDate.getTime())) {
    return `${asDate.getFullYear()}-${pad(asDate.getMonth() + 1)}-${pad(asDate.getDate())} `
      + `${pad(asDate.getHours())}:${pad(asDate.getMinutes())}:${pad(asDate.getSeconds())}`;
  }
  return String(value).replace('T', ' ').slice(0, 19);
}

const errorMessage = (cause: unknown) => (cause instanceof Error && cause.message
  ? cause.message : '변경 이력을 조회하지 못했습니다.');

/**
 * 문서 하나의 업무 변경 이력 목록. 각 이력을 펼치면 변경 전/후를 비교해 보여 준다.
 * 로딩·오류·빈 목록은 이 패널 안에서만 표시한다(대화상자 안 사용 기준).
 */
export function ChangeHistoryPanel({ docType, docId, fetchPage }: Props) {
  // 화면이 다시 그려질 때마다 새 함수가 와도 다시 조회하지 않는다.
  const fetcher = useRef(fetchPage);
  fetcher.current = fetchPage;
  const [rows, setRows] = useState<ChangeHistoryRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const loadId = useRef(0);

  const load = useCallback(async (nextPage: number) => {
    const id = ++loadId.current;
    setLoading(true);
    setError('');
    try {
      const result = fetcher.current
        ? await fetcher.current(nextPage, CHANGE_HISTORY_PAGE_SIZE)
        : await getDocumentChangeHistory(docType, docId, nextPage, CHANGE_HISTORY_PAGE_SIZE);
      if (id !== loadId.current) return;
      setRows(result.items);
      setTotal(result.total);
      setPage(nextPage);
    } catch (cause) {
      if (id !== loadId.current) return;
      setError(errorMessage(cause));
    } finally {
      if (id === loadId.current) setLoading(false);
    }
  }, [docType, docId]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void load(1); });
    return () => { active = false; };
  }, [load]);

  const pageCount = Math.max(1, Math.ceil(total / CHANGE_HISTORY_PAGE_SIZE));
  return (
    <Stack spacing={2} sx={{ minWidth: 0 }}>
      {error ? <Alert severity="error" onClose={() => setError('')}>{error}</Alert> : null}
      {loading ? <LinearProgress aria-label="변경 이력을 불러오는 중입니다." /> : null}
      {!loading && !error && rows.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
          변경 이력이 없습니다.
        </Typography>
      ) : null}
      {rows.map((row) => {
        const action = row.actionCd as ChangeActionCd;
        const who = changedByLabel(row);
        return (
          <Accordion key={row.changeHistoryId} disableGutters variant="outlined" slotProps={{ transition: { unmountOnExit: true } }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />} aria-label={`${formatChangedAt(row.changedAt)} ${CHANGE_ACTION_LABELS[action] ?? row.actionCd} 이력`}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', minWidth: 0 }}>
                <Chip
                  size="small"
                  color={CHANGE_ACTION_COLORS[action] ?? 'default'}
                  label={CHANGE_ACTION_LABELS[action] ?? row.actionCd}
                />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatChangedAt(row.changedAt)}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{who}</Typography>
              </Box>
            </AccordionSummary>
            <AccordionDetails>
              <ChangeDiffView before={row.beforeSnapshot} after={row.afterSnapshot} docType={row.docType} />
            </AccordionDetails>
          </Accordion>
        );
      })}
      {total > CHANGE_HISTORY_PAGE_SIZE ? (
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <Pagination
            count={pageCount}
            page={page}
            disabled={loading}
            onChange={(_event, next) => void load(next)}
            siblingCount={0}
            aria-label="변경 이력 페이지"
          />
        </Box>
      ) : null}
    </Stack>
  );
}
