import { Box, Typography } from '@mui/material';
import type { PurchaseCalendarSummary } from '../types/purchaseCalendar.types';

type CardDef = { key: string; label: string; value: number; note?: string; danger?: boolean };

/** 요약 카드. 숫자는 서버 집계 그대로 표시한다(프론트는 계산하지 않는다). */
export function PurchaseCalendarSummaryCards({ summary }: { summary: PurchaseCalendarSummary }) {
  const cards: CardDef[] = [
    { key: 'total', label: '총 발주', value: summary.totalOrders },
    { key: 'received', label: '입고완료', value: summary.receivedCount },
    { key: 'inspect-waiting', label: '검사대기', value: summary.inspectWaitingCount, note: '가입고됐지만 검사 미완료' },
    { key: 'late', label: '지연발주', value: summary.lateCount, note: '납기일 기준 · 입고 미완료', danger: true },
    { key: 'closing-waiting', label: '마감대기', value: summary.closingWaitingCount, note: '입고완료 · 매입마감 미완료' },
  ];
  return <Box role="group" aria-label="구매 종합캘린더 요약" sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 1, minWidth: 0 }}>
    {cards.map((card) => <Box key={card.key} data-testid={`purchase-calendar-card-${card.key}`}
      sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper', px: 1.5, py: 1, minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" component="div">{card.label}</Typography>
      <Typography component="div" sx={{ fontSize: 22, fontWeight: 700, lineHeight: 1.3, color: card.danger && card.value > 0 ? 'error.main' : 'text.primary' }}>{card.value}</Typography>
      {card.note ? <Typography variant="caption" color="text.disabled" component="div">{card.note}</Typography> : null}
    </Box>)}
  </Box>;
}
