import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { PurchaseCalendarDetailTable } from './PurchaseCalendarDetailTable';
import { formatQty } from '../data/purchaseCalendarView';
import { fetchItemStock } from '../services/purchaseCalendar.service';
import type { PurchaseCalendarItemStock, PurchaseCalendarStockMovement } from '../types/purchaseCalendar.types';

function Movements({ label, rows, emptyText }: { label: string; rows: PurchaseCalendarStockMovement[]; emptyText: string }) {
  if (rows.length === 0) {
    return <Box sx={{ minWidth: 0 }}>
      <Typography component="h4" variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>{label}</Typography>
      <Typography variant="body2" color="text.secondary">{emptyText}</Typography>
    </Box>;
  }
  return <PurchaseCalendarDetailTable title={label} count={rows.length} label={label} minWidth={320}>
    <TableHead><TableRow><TableCell align="center">No</TableCell><TableCell>일자</TableCell><TableCell align="right">수량</TableCell><TableCell>문서번호</TableCell></TableRow></TableHead>
    <TableBody>{rows.map((row, index) => <TableRow key={`${row.sourceNo}-${index}`}>
      <TableCell align="center">{index + 1}</TableCell><TableCell>{row.postingDt}</TableCell><TableCell align="right">{formatQty(row.qty)}</TableCell><TableCell>{row.sourceNo ?? '-'}</TableCell>
    </TableRow>)}</TableBody>
  </PurchaseCalendarDetailTable>;
}

/**
 * 선택한 품목의 재고 상태(현재고·창고별 재고·최근 입고/출고·미입고 발주). 일정 상세와 따로 조회하며,
 * 실패는 이 영역 안에서만 표시하고 이 영역만 다시 시도한다. 읽기 전용(StockLedgerService 호출 없음).
 */
export function PurchaseCalendarStockSection({ materialId, unit, onSettled }: { materialId: number; unit?: string | null; onSettled?: (materialId: number) => void }) {
  const [stock, setStock] = useState<PurchaseCalendarItemStock | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    const id = ++requestId.current;
    const controller = new AbortController();
    setError('');
    fetchItemStock(materialId, controller.signal)
      .then((result) => { if (id === requestId.current) { setStock(result); onSettled?.(materialId); } })
      .catch((cause: unknown) => {
        if (id !== requestId.current || controller.signal.aborted) return;
        setError(cause instanceof Error && cause.message ? cause.message : '재고 상태를 불러오지 못했습니다.');
        onSettled?.(materialId);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 재조회 트리거는 materialId·attempt뿐이고 onSettled는 부모 setter라 제외한다
  }, [materialId, attempt]);

  if (!stock && !error && attempt === 0) return null;

  return <Box component="section" aria-label="재고 현황" sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, bgcolor: 'background.paper', minWidth: 0 }}>
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1.5 }}>
      <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>재고 현황</Typography>
      <Typography variant="caption" color="text.secondary">창고별 재고</Typography>
    </Box>
    {error ? <Box sx={{ px: 2, pb: 1.5 }}><Alert severity="error" action={<Button color="inherit" size="small" onClick={() => setAttempt((value) => value + 1)}>다시 시도</Button>}>{error}</Alert></Box> : null}
    {stock ? <>
      <Box sx={{ borderTop: '1px solid', borderColor: 'divider', px: 2, py: 1.5 }}>
        <Typography variant="caption" color="text.secondary" component="div">현재고 합계</Typography>
        <Typography component="div" sx={{ display: 'flex', alignItems: 'baseline', gap: 0.5 }}>
          <Typography component="span" sx={{ fontSize: 22, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{formatQty(stock.onhandQty)}</Typography>
          {unit ? <Typography component="span" variant="body2" color="text.secondary">{unit}</Typography> : null}
        </Typography>
      </Box>
      <Box sx={{ borderTop: '1px solid', borderColor: 'divider', px: 2, py: 1 }}>
        {stock.warehouses.length === 0 ? <Typography variant="body2" color="text.secondary" sx={{ py: 0.5 }}>보유 재고가 없습니다.</Typography>
          : <Box component="ul" aria-label="창고별 현재고" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {stock.warehouses.map((warehouse, index) => <Box component="li" key={`${warehouse.warehouseName}-${index}`}
              sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, py: 0.75 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                <Box component="span" aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'primary.main', flexShrink: 0 }} />
                <Typography component="span" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{warehouse.warehouseName}</Typography>
              </Box>
              <Typography component="span" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{formatQty(warehouse.stockQty)}</Typography>
            </Box>)}
          </Box>}
      </Box>
      <Box sx={{ borderTop: '1px solid', borderColor: 'divider', p: 2, display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0 }}>
      <Movements label="최근 입고" rows={stock.recentReceipts} emptyText="입고 내역이 없습니다." />
      <Movements label="최근 출고" rows={stock.recentOutbound} emptyText="출고 내역이 없습니다." />
      <Box sx={{ minWidth: 0 }}>
        {stock.incoming.length === 0 ? <><Typography component="h4" variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>미입고 발주</Typography><Typography variant="body2" color="text.secondary">미입고 발주가 없습니다.</Typography></>
          : <PurchaseCalendarDetailTable title="미입고 발주" count={stock.incoming.length} label="미입고 발주" minWidth={420}>
            <TableHead><TableRow><TableCell>발주번호</TableCell><TableCell>납기</TableCell><TableCell align="right">발주</TableCell><TableCell align="right">입고</TableCell><TableCell align="right">잔량</TableCell></TableRow></TableHead>
            <TableBody>{stock.incoming.map((order, index) => <TableRow key={`${order.orderNo}-${index}`}>
              <TableCell>{order.orderNo}</TableCell><TableCell>{order.deliveryDt}</TableCell>
              <TableCell align="right">{formatQty(order.orderQty)}</TableCell><TableCell align="right">{formatQty(order.receivedQty)}</TableCell>
              <TableCell align="right">{formatQty(order.remainingQty)}</TableCell>
            </TableRow>)}</TableBody>
          </PurchaseCalendarDetailTable>}
      </Box>
      </Box>
    </> : null}
  </Box>;
}
