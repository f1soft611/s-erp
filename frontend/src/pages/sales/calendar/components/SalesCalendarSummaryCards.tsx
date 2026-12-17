import { Box, Typography } from '@mui/material';
import type { SalesCalendarSummary } from '../types/salesCalendar.types';

type CardDef = { key: string; label: string; value: number; note?: string; danger?: boolean };

/** 요약 카드. 숫자는 서버 집계 그대로 표시한다(프론트는 계산하지 않는다). */
export function SalesCalendarSummaryCards({ summary }: { summary: SalesCalendarSummary }) {
  const cards: CardDef[] = [
    { key: 'total', label: '전체 출하계획', value: summary.totalPlans },
    { key: 'scheduled', label: '출하 예정', value: summary.scheduledPlans, note: '지연 포함' },
    { key: 'completed', label: '출하 완료', value: summary.completedPlans },
    { key: 'late', label: '출하 지연', value: summary.latePlans, note: '계획일 기준 · 예정의 일부', danger: true },
  ];
  cards.push({ key: 'order-late', label: '납기 지연', value: summary.lateOrderLines, note: '수주 납기일 기준 · 출하 지연과 겹칠 수 있음', danger: true });
  return <Box role="group" aria-label="출하계획 요약" sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 1, minWidth: 0 }}>
    {cards.map((card) => <Box key={card.key} data-testid={`sales-calendar-card-${card.key}`}
      sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper', px: 1.5, py: 1, minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" component="div">{card.label}</Typography>
      <Typography component="div" sx={{ fontSize: 22, fontWeight: 700, lineHeight: 1.3, color: card.danger && card.value > 0 ? 'error.main' : 'text.primary' }}>{card.value}</Typography>
      {card.note ? <Typography variant="caption" color="text.disabled" component="div">{card.note}</Typography> : null}
    </Box>)}
  </Box>;
}
