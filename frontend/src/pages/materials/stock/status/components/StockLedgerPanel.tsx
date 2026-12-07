import {
  Alert, Box, Chip, Link, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material';
import { useMemo, type ReactNode } from 'react';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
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

/** 재고 행의 수불 이력 창(읽기 전용 조회라 댓글·변경 이력이 없다). 이력은 최신순, 누적은 과거부터 계산한 값이다. */
export function StockLedgerPanel({ row, view, asOf, result, loading, error, onClose, onNavigate }: Props) {
  const lotView = view === 'LOT';
  const rows = useMemo(() => [...(result?.rows ?? [])].reverse(), [result]);
  // 합산 보기에서는 재고 0인 LOT 이력까지 합쳐도 현재고와 같아야 한다(0인 재고 단위의 합은 0).
  const pastAsOf = asOf !== undefined && asOf < defaultStockStatusPeriod().to;
  const mismatch = !pastAsOf && result !== null && Math.abs(result.balanceQty - row.stockQty) > 1e-9;
  return (
    <CommonDialog
      open
      onClose={onClose}
      title="재고 수불 이력"
      description={`품목: ${row.materialCode ?? '-'} ${row.materialName ?? ''}`.trim()}
      size="lg"
      fullScreenOnMobile
    >
      <>
        {loading && result === null ? <Typography variant="body2" color="text.secondary">수불 이력을 불러오는 중입니다.</Typography> : null}
        {error ? <Alert severity="error">{error}</Alert> : null}
        <Stack spacing={2} sx={{ minWidth: 0 }}>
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
          <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflowX: 'auto' }}>
            <Table size="small" aria-label="수불 이력 목록" sx={{ minWidth: 480, '& .MuiTableCell-head': { whiteSpace: 'nowrap' }, '& .MuiTableCell-root': { px: { xs: 0.75, sm: 2 } } }}>
              <TableHead>
                <TableRow>
                  <TableCell align="center">일자</TableCell>
                  <TableCell>유형</TableCell>
                  {!lotView ? <TableCell>LOT번호</TableCell> : null}
                  <TableCell align="right">증감</TableCell>
                  <TableCell align="right">누적</TableCell>
                  <TableCell>근거 번호</TableCell>
                  <TableCell>비고</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.length === 0 && !loading ? (
                  <TableRow>
                    <TableCell colSpan={lotView ? 6 : 7} align="center">
                      수불 이력이 없습니다.
                    </TableCell>
                  </TableRow>
                ) : null}
                {rows.map((ledger) => {
                  const link = stockLedgerLink(ledger);
                  return (
                    <TableRow key={ledger.ledgerId}>
                      <TableCell align="center">{ledger.postingDt}</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        {ledger.ioTypeName}
                        {ledger.reverseOf != null ? (
                          <Chip size="small" label="취소" color="default" sx={{ ml: 0.75 }} title={`원 이력 #${ledger.reverseOf}`} />
                        ) : null}
                      </TableCell>
                      {!lotView ? <TableCell>{ledger.lotNo ?? '-'}</TableCell> : null}
                      <TableCell align="right" sx={{ fontWeight: 600 }}>
                        {formatSigned(ledger.signedQty)}
                      </TableCell>
                      <TableCell align="right">{formatNumber(ledger.runningQty)}</TableCell>
                      <TableCell>
                        {link && ledger.sourceNo ? (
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
                        )}
                      </TableCell>
                      <TableCell>{ledger.remark ?? '-'}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Stack>
      </>
    </CommonDialog>
  );
}
