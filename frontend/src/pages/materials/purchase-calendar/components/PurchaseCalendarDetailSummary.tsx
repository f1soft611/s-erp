import type { ReactNode } from 'react';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { alpha, Box, IconButton, Typography } from '@mui/material';
import { formatQty } from '../data/purchaseCalendarView';
import type { PurchaseCalendarEvent } from '../types/purchaseCalendar.types';

function Info({ label, children }: { label: string; children: ReactNode }) {
  return <Box sx={{ minWidth: 0 }}>
    <Typography variant="caption" color="text.secondary" component="div">{label}</Typography>
    <Typography variant="body2" component="div" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{children}</Typography>
  </Box>;
}

function QtyTile({ testId, label, value, unit, highlight, pill }: {
  testId: string; label: string; value: string | number; unit: string | null; highlight?: boolean; pill?: string;
}) {
  return <Box data-testid={testId} sx={{
    borderRadius: 1.5, px: 1.5, py: 1.25, minWidth: 0, border: '1px solid',
    borderColor: highlight ? 'primary.light' : 'transparent', bgcolor: highlight ? (theme) => alpha(theme.palette.primary.main, 0.08) : 'action.hover',
  }}>
    <Typography variant="caption" color="text.secondary" component="div">{label}</Typography>
    <Box sx={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: 0.5 }}>
      <Typography component="span" sx={{ fontSize: 20, fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: highlight ? 'primary.dark' : 'text.primary' }}>{formatQty(value)}</Typography>
      {unit ? <Typography component="span" variant="body2" color="text.secondary">{unit}</Typography> : null}
      {pill ? <Typography component="span" variant="caption" sx={{ px: 1, borderRadius: 10, fontWeight: 700, bgcolor: (theme) => alpha(theme.palette.primary.main, 0.14), color: 'primary.dark' }}>{pill}</Typography> : null}
    </Box>
  </Box>;
}

/** 남은 수량 비율 문구. 발주수량이 0 이하거나 잔량이 0 이하면 입고대기 비율을 보여주지 않는다. */
function waitingPill(event: PurchaseCalendarEvent): string {
  const total = Number(event.orderQty);
  const remaining = Number(event.remainQty);
  if (!Number.isFinite(total) || !Number.isFinite(remaining) || total <= 0 || remaining <= 0) return '가입고완료';
  return `가입고대기 ${Math.round((remaining / total) * 100)}%`;
}

/** 상세 패널 상단 요약: 왼쪽에 기본 정보, 오른쪽에 발주/가입고/잔량 수량 3칸. 값은 서버가 내려준 그대로 표시한다. */
export function PurchaseCalendarDetailSummary({ selected }: { selected: PurchaseCalendarEvent }) {
  const unit = selected.unit ?? null;
  const copyOrderNo = () => { void navigator.clipboard?.writeText(selected.orderNo); };
  return <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, bgcolor: 'background.paper', p: 2, display: 'flex', flexWrap: 'wrap', gap: 2, minWidth: 0 }}>
    <Box data-testid="detail-summary-info" sx={{ flex: '1 1 220px', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 2, rowGap: 2, alignContent: 'start', minWidth: 0 }}>
      <Info label="구매처">{selected.supplierName}</Info>
      <Info label="발주번호">
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
          {selected.orderNo}
          <IconButton size="small" aria-label="발주번호 복사" onClick={copyOrderNo} sx={{ p: 0.25 }}><ContentCopyIcon sx={{ fontSize: 14 }} /></IconButton>
        </Box>
      </Info>
      <Info label="납기일">{selected.eventDate}</Info>
      <Info label="품목">{`${selected.materialName} (${selected.materialCode})`}</Info>
    </Box>
    <Box sx={{ flex: '2 1 300px', display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0 }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1.5 }}>
        <QtyTile testId="qty-order" label="발주수량" value={selected.orderQty} unit={unit} />
        <QtyTile testId="qty-arrived" label="가입고수량" value={selected.arrivedQty} unit={unit} />
        <QtyTile testId="qty-remain" label="잔량" value={selected.remainQty} unit={unit} highlight pill={waitingPill(selected)} />
      </Box>
      {selected.remark ? <Box sx={{ borderRadius: 1.5, bgcolor: 'action.hover', px: 1.5, py: 1 }}>
        <Typography variant="caption" color="text.secondary" component="div">비고</Typography>
        <Typography variant="body2" component="div" sx={{ overflowWrap: 'anywhere' }}>{selected.remark}</Typography>
      </Box> : null}
    </Box>
  </Box>;
}
