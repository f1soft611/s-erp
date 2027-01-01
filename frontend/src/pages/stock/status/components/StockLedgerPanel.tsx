import {
  Button,
  Alert, Box, Chip, Link, Stack, Typography,
} from '@mui/material';
import { useMemo, type ReactNode } from 'react';
import { CommonDialog } from '../../../../shared/components/CommonDialog';
import { F1Grid, type F1GridColumn } from '@f1soft/f1-grid';
import { defaultStockStatusPeriod, stockLedgerLink, type StockLedgerLink } from '../services/stockStatus.service';
import type { StockLedgerResult, StockStatusRow, StockStatusView } from '../types/stockStatus.types';

type Props = {
  row: StockStatusRow;
  view: StockStatusView;
  /** 조회 종료일. 오늘보다 이전이면 행의 재고수량이 과거 시점 값이라 이력 합계(전체)와 비교하지 않는다. */
  asOf?: string;
  result: StockLedgerResult | null;
  loading: boolean;
  error: string;
  onClose: () => void;
  onNavigate: (link: StockLedgerLink) => void;
};

function formatNumber(value: number | null | undefined) {
  return value == null ? '-' : Number(value).toLocaleString('ko-KR', { maximumFractionDigits: 6 });
}

function formatSigned(value: number) {
  return `${value > 0 ? '+' : ''}${formatNumber(value)}`;
}

function InfoItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" component="div">
        {label}
      </Typography>
      <Typography variant="body2" component="div" sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>
        {children}
      </Typography>
    </Box>
  );
}

type StockLedgerRow = NonNullable<StockLedgerResult['rows']>[number];

/** 재고 행의 수불 이력 창(읽기 전용 조회라 댓글·변경 이력이 없다). 이력은 최신순, 누적은 과거부터 계산한 값이다. */
export function StockLedgerPanel({ row, view, asOf, result, loading, error, onClose, onNavigate }: Props) {
  const lotView = view === 'LOT';
  const rows = useMemo(() => [...(result?.rows ?? [])].reverse(), [result]);
  const columns = useMemo<F1GridColumn<StockLedgerRow>[]>(() => {
    const definitions: F1GridColumn<StockLedgerRow>[] = [
      { field: 'postingDt', headerName: '일자', editable: false, flex: 1, align: 'center', headerAlign: 'center' },
      {
        field: 'ioTypeName',
        headerName: '유형',
        editable: false,
        flex: 1.3,
        align: 'center',
        headerAlign: 'center',
        renderCell: ({ row: ledger }) => (
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', whiteSpace: 'nowrap' }}>
            <span>{ledger.ioTypeName}</span>
            {ledger.reverseOf != null ? (
              <Chip size="small" label="취소" color="default" title={`원 이력 #${ledger.reverseOf}`} />
            ) : null}
          </Stack>
        ),
      },
    ];
    if (!lotView) {
      definitions.push({ field: 'lotNo', headerName: 'LOT번호', editable: false, flex: 1.3, headerAlign: 'center' });
    }
    definitions.push(
      {
        field: 'signedQty',
        headerName: '증감',
        type: 'number',
        editable: false,
        flex: 0.9,
        align: 'right',
        headerAlign: 'center',
        renderCell: ({ row: ledger }) => (
          <Typography
            variant="body2"
            sx={{
              fontWeight: 700,
              color: ledger.signedQty > 0
                ? 'success.main'
                : ledger.signedQty < 0
                  ? 'error.main'
                  : 'text.secondary',
            }}
          >
            {formatSigned(ledger.signedQty)}
          </Typography>
        ),
      },
      {
        field: 'runningQty',
        headerName: '누적',
        type: 'number',
        editable: false,
        flex: 0.9,
        align: 'right',
        headerAlign: 'center',
        renderCell: ({ row: ledger }) => formatNumber(ledger.runningQty),
      },
      {
        field: 'sourceNo',
        headerName: '근거 번호',
        editable: false,
        flex: 1.4,
        align: 'center',
        headerAlign: 'center',
        renderCell: ({ row: ledger }) => {
          const link = stockLedgerLink(ledger);
          return link && ledger.sourceNo ? (
            <Link
              component="button"
              type="button"
              underline="hover"
              aria-label={`${ledger.sourceNo} 문서 보기`}
              onClick={() => onNavigate(link)}
            >
              {ledger.sourceNo}
            </Link>
          ) : (
            (ledger.sourceNo ?? '-')
          );
        },
      },
      { field: 'remark', headerName: '비고', editable: false, flex: 1.4, headerAlign: 'center' },
    );
    return definitions;
  }, [lotView, onNavigate]);
  // 합산 보기에서는 재고 0인 LOT 이력까지 합쳐도 현재고와 같아야 한다(0인 재고 단위의 합은 0).
  const pastAsOf = asOf !== undefined && asOf < defaultStockStatusPeriod().to;
  const mismatch = !pastAsOf && result !== null && Math.abs(result.balanceQty - row.stockQty) > 1e-9;
  return (
    <CommonDialog
      open
      onClose={onClose}
      title="재고 수불 이력"
      actions={<Button onClick={onClose}>닫기</Button>}
      description={`품목: ${row.materialCode ?? '-'} ${row.materialName ?? ''}`.trim()}
      size="xl"
      bodyMode="fill"
      paperHeight="90vh"
      fullScreenOnMobile
    >
      <>
        {loading && result === null ? <Typography variant="body2" color="text.secondary">수불 이력을 불러오는 중입니다.</Typography> : null}
        {error ? <Alert severity="error">{error}</Alert> : null}
        <Stack spacing={2} sx={{ height: '100%', minHeight: 0, minWidth: 0 }}>
          <Box
            aria-label="재고 요약"
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' },
              gap: 1.5,
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 1,
              p: 2,
              bgcolor: 'action.hover',
            }}
          >
            <InfoItem label="창고">{row.warehouseName ?? '전체'}</InfoItem>
            <InfoItem label="Location">{lotView ? row.locationLabel : '-'}</InfoItem>
            <InfoItem label="LOT번호">{lotView ? (row.lotNo ?? '-') : `${row.lotCount}개 LOT`}</InfoItem>
            <InfoItem label="재고수량">{`${formatNumber(row.stockQty)} ${row.unit ?? ''}`.trim()}</InfoItem>
            <InfoItem label="이력 합계">{result ? formatNumber(result.balanceQty) : '-'}</InfoItem>
            <InfoItem label="이력 건수">{result ? `${result.rows.length}건` : '-'}</InfoItem>
          </Box>
          {mismatch ? (
            <Alert severity="warning">
              이력 합계({formatNumber(result?.balanceQty)})가 재고수량({formatNumber(row.stockQty)})와 다릅니다.
              재고 데이터를 확인해 주세요.
            </Alert>
          ) : null}
          {result?.truncated ? (
            <Alert severity="info">이력이 많아 최신 1000건만 보여 줍니다. 누적 수량은 전체 합계 기준입니다.</Alert>
          ) : null}
          {rows.length === 0 && !loading ? (
            <Typography variant="body2" color="text.secondary" align="center">
              수불 이력이 없습니다.
            </Typography>
          ) : (
            <Box sx={{ flex: '1 1 0%', height: '100%', minHeight: 240, minWidth: 0, overflow: 'hidden' }}>
              <F1Grid
                rows={rows}
                columns={columns}
                storageKey="stock-ledger-history-grid-v1"
                rowKey="ledgerId"
                ariaLabel="수불 이력 목록"
                height="100%"
                minHeight={240}
                showCheckbox={false}
                rowFormPlugin={{ enabled: false }}
                disableContextMenu
                disableSorting
                disableFiltering
                allowAddRootInContextMenu={false}
                allowAddRowInContextMenu={false}
                allowDuplicateRowInContextMenu={false}
                allowDeleteRowInContextMenu={false}
              />
            </Box>
          )}
        </Stack>
      </>
    </CommonDialog>
  );
}
