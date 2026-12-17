import type { ReactNode } from 'react';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { alpha, Alert, Box, IconButton, Typography } from '@mui/material';
import { formatQty } from '../data/salesCalendarView';
import type { SalesCalendarEvent } from '../types/salesCalendar.types';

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

/** 남은 수량 비율 문구. 남은 게 없거나 총 수량이 0이면 출하완료로 본다(0으로 나누지 않는다). */
function waitingPill(event: SalesCalendarEvent): string {
  const total = Number(event.qty);
  const remaining = Number(event.remainingQty);
  if (!Number.isFinite(total) || !Number.isFinite(remaining) || total <= 0 || remaining <= 0) return '출하완료';
  return `출하대기 ${Math.round((remaining / total) * 100)}%`;
}

/**
 * 상세 패널 상단 요약(출하계획현황 상세와 같은 정보성 카드): 왼쪽에 기본 정보, 오른쪽에 수량 3칸과 비고 경고 박스.
 * 값은 서버가 내려준 그대로 표시한다.
 */
export function SalesCalendarDetailSummary({ selected }: { selected: SalesCalendarEvent }) {
  const unit = selected.unit ?? null;
  const copyOrderNo = () => { void navigator.clipboard?.writeText(selected.orderNo); };
  return <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, bgcolor: 'background.paper', p: 2, display: 'flex', flexWrap: 'wrap', gap: 2, minWidth: 0 }}>
    <Box data-testid="detail-summary-info" sx={{ flex: '1 1 220px', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 2, rowGap: 2, alignContent: 'start', minWidth: 0 }}>
      <Info label="출하처">{selected.customerName}</Info>
      <Info label="수주번호">
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
          {selected.orderNo}
          <IconButton size="small" aria-label="수주번호 복사" onClick={copyOrderNo} sx={{ p: 0.25 }}><ContentCopyIcon sx={{ fontSize: 14 }} /></IconButton>
        </Box>
      </Info>
      <Info label={selected.kind === 'PLAN' ? '출하계획일' : '납기일'}>{selected.eventDate}</Info>
      <Info label="품목">{`${selected.materialName} (${selected.materialCode})`}</Info>
    </Box>
    <Box sx={{ flex: '2 1 300px', display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0 }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1.5 }}>
        <QtyTile testId="qty-total" label="총 수량" value={selected.qty} unit={unit} />
        <QtyTile testId="qty-shipped" label="출하수량" value={selected.shippedQty} unit={unit} />
        <QtyTile testId="qty-remaining" label="잔량" value={selected.remainingQty} unit={unit} highlight pill={waitingPill(selected)} />
      </Box>
      {selected.remark ? <Alert severity="warning" sx={{ alignItems: 'center' }}>{selected.remark}</Alert> : null}
    </Box>
  </Box>;
}
