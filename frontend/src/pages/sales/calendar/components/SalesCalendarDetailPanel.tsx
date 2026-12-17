import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { formatQty } from '../data/salesCalendarView';
import { progress, stageView, type StageDisplay } from '../data/salesCalendarStages';
import { fetchOrderLineDetail, fetchPlanDetail } from '../services/salesCalendar.service';
import { SalesCalendarDetailTable } from './SalesCalendarDetailTable';
import { SalesCalendarStockSection } from './SalesCalendarStockSection';
import type { SalesCalendarEvent, SalesCalendarLinkedDelivery } from '../types/salesCalendar.types';

type Loaded = { key: string; deliveries: SalesCalendarLinkedDelivery[]; plans: SalesCalendarEvent[] };

const SHIPMENT_LABEL: Record<string, string> = { PLANNED: '계획', PARTIAL: '부분출하', DONE: '출하완료' };

const DISPLAY_WORD: Record<StageDisplay, string> = { done: '완료', active: '진행 중', wait: '대기' };

function Stages({ event }: { event: SalesCalendarEvent }) {
  const steps = progress(event);
  const { current, display, doneCount } = stageView(steps);
  return <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, bgcolor: 'background.paper', px: 2, py: 1.5 }}>
    <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', mb: 1.5 }}>
      <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>수주 ~ 마감 진행 현황</Typography>
      <Typography variant="caption" color="text.secondary" data-testid="stage-count">{`STEP ${doneCount} / ${steps.length}`}</Typography>
    </Box>
    <Box component="ol" role="list" aria-label="진행 단계" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', alignItems: 'flex-start' }}>
      {steps.map((step, index) => {
        const state = display[index];
        const color = state === 'wait' ? 'text.disabled' : 'primary.main';
        return <Box component="li" key={step.label} data-state={step.state} data-display={state} aria-current={index === current ? 'step' : undefined}
          sx={{ display: 'flex', alignItems: 'flex-start', flex: index === steps.length - 1 ? '0 0 auto' : '1 1 0', minWidth: 0 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5, width: 64, flexShrink: 0 }}>
            <Box sx={{ width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700,
              bgcolor: state === 'done' ? 'primary.main' : state === 'active' ? 'background.paper' : 'action.hover',
              color: state === 'done' ? 'primary.contrastText' : color,
              border: '2px solid', borderColor: state === 'wait' ? 'transparent' : 'primary.main' }}>
              {state === 'done' ? '✓' : index + 1}
            </Box>
            <Typography component="span" variant="body2" sx={{ fontWeight: state === 'wait' ? 500 : 700, color: state === 'wait' ? 'text.disabled' : 'text.primary', textAlign: 'center', whiteSpace: 'nowrap' }}>{step.label}</Typography>
            <Typography component="span" variant="caption" data-testid="stage-status"
              sx={{ px: 1, borderRadius: 10, fontWeight: 600, lineHeight: '18px',
                bgcolor: state === 'done' ? 'rgba(46,125,50,0.14)' : state === 'active' ? 'rgba(25,118,210,0.14)' : 'transparent',
                color: state === 'done' ? 'success.dark' : state === 'active' ? 'primary.dark' : 'text.disabled' }}>{DISPLAY_WORD[state]}</Typography>
          </Box>
          {index < steps.length - 1
            ? <Box data-testid="stage-arrow" sx={{ flex: 1, minWidth: 8, height: 2, mt: '15px', bgcolor: state === 'done' ? 'primary.main' : 'divider' }} />
            : null}
        </Box>;
      })}
    </Box>
  </Box>;
}

const eventKey = (event: SalesCalendarEvent) => `${event.kind}-${event.eventId}`;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <Box sx={{ display: 'flex', gap: 1, minWidth: 0 }}>
    <Typography variant="body2" color="text.secondary" sx={{ width: 72, flexShrink: 0 }}>{label}</Typography>
    <Typography variant="body2" component="div" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{children}</Typography>
  </Box>;
}

/**
 * 선택한 일정의 상세(조회 전용). 요약은 선택 즉시 목록 데이터로 보여주고, 연결된 출하등록·출하계획만 별도 조회한다.
 * 조회 실패는 이 패널 안에서만 표시하며 페이지 전체 메시지로 올리지 않는다.
 */
export function SalesCalendarDetailPanel({ selected }: { selected: SalesCalendarEvent }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const requestId = useRef(0);
  const key = eventKey(selected);

  useEffect(() => {
    const id = ++requestId.current;
    const controller = new AbortController();
    setError('');
    const request = selected.kind === 'PLAN'
      ? fetchPlanDetail(selected.eventId, controller.signal).then((item): Loaded => ({ key, deliveries: item.deliveries, plans: [] }))
      : fetchOrderLineDetail(selected.eventId, controller.signal).then((item): Loaded => ({ key, deliveries: [], plans: item.plans }));
    request.then((result) => { if (id === requestId.current) setLoaded(result); })
      .catch((cause: unknown) => {
        if (id !== requestId.current || controller.signal.aborted) return;
        setError(cause instanceof Error && cause.message ? cause.message : '상세 정보를 불러오지 못했습니다.');
      });
    return () => controller.abort();
    // selected 객체가 아니라 식별자만 기준으로 다시 조회한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  const ready = loaded && loaded.key === key ? loaded : null;
  const isPlan = selected.kind === 'PLAN';

  return <Box data-testid="sales-calendar-detail" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0 }}>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
      {isPlan ? <Chip size="small" label={SHIPMENT_LABEL[selected.shipmentStatus] ?? selected.shipmentStatus} /> : <Chip size="small" color="warning" label="계획 미등록" />}
      {selected.late ? <Chip size="small" color="error" label="지연" /> : null}
      {!selected.late && selected.orderLate ? <Chip size="small" color="error" label="납기 지연" /> : null}
    </Box>

    <Box sx={{ display: 'grid', gap: 0.5 }}>
      {isPlan ? <Row label="계획번호">{selected.planNo}</Row> : null}
      <Row label="출하처">{selected.customerName}</Row>
      <Row label="품목">{`${selected.materialName} (${selected.materialCode})`}</Row>
      {isPlan ? <Row label="수주번호">{selected.orderNo}</Row> : null}
      <Row label={isPlan ? '출하계획일' : '납기일'}>{selected.eventDate}</Row>
      <Row label="수량">{`${formatQty(selected.qty)} ${selected.unit ?? ''}`.trim()}</Row>
      <Row label="출하수량">{`${formatQty(selected.shippedQty)} ${selected.unit ?? ''}`.trim()}</Row>
      <Row label="잔량">{`${formatQty(selected.remainingQty)} ${selected.unit ?? ''}`.trim()}</Row>
      {selected.remark ? <Row label="비고">{selected.remark}</Row> : null}
    </Box>

    <Stages event={selected} />

    {error ? <Alert severity="error" action={<Button color="inherit" size="small" onClick={retry}>다시 시도</Button>}>{error}</Alert> : null}

    {!isPlan && !selected.hasPlan ? <Alert severity="warning" icon={false}>출하계획 미등록</Alert> : null}

    {isPlan && ready ? (ready.deliveries.length === 0
      ? <Typography variant="body2" color="text.secondary">연결된 출하등록이 없습니다.</Typography>
      : <SalesCalendarDetailTable title="연결된 출하등록" count={ready.deliveries.length} label="연결된 출하등록" minWidth={480}>
        <TableHead><TableRow><TableCell align="center">No</TableCell><TableCell>출하번호</TableCell><TableCell>출하일</TableCell><TableCell align="right">출하수량</TableCell><TableCell>명세서</TableCell><TableCell>마감</TableCell></TableRow></TableHead>
        <TableBody>{ready.deliveries.map((delivery, index) => <TableRow key={delivery.salesDeliveryDetailId}>
          <TableCell align="center">{index + 1}</TableCell><TableCell>{delivery.deliveryNo}</TableCell><TableCell>{delivery.deliveryDt}</TableCell>
          <TableCell align="right">{formatQty(delivery.deliveryQty)}</TableCell>
          <TableCell>{delivery.statementNo ?? '-'}</TableCell><TableCell>{delivery.closed ? '마감' : '-'}</TableCell>
        </TableRow>)}</TableBody>
      </SalesCalendarDetailTable>) : null}

    {!isPlan && ready && ready.plans.length > 0
      ? <SalesCalendarDetailTable title="연결된 출하계획" count={ready.plans.length} label="연결된 출하계획" minWidth={420}>
        <TableHead><TableRow><TableCell align="center">No</TableCell><TableCell>계획번호</TableCell><TableCell>계획일</TableCell><TableCell align="right">계획수량</TableCell><TableCell>상태</TableCell></TableRow></TableHead>
        <TableBody>{ready.plans.map((plan, index) => <TableRow key={plan.eventId}>
          <TableCell align="center">{index + 1}</TableCell><TableCell>{plan.planNo}</TableCell><TableCell>{plan.eventDate}</TableCell>
          <TableCell align="right">{formatQty(plan.qty)}</TableCell><TableCell>{SHIPMENT_LABEL[plan.shipmentStatus] ?? plan.shipmentStatus}</TableCell>
        </TableRow>)}</TableBody>
      </SalesCalendarDetailTable> : null}

    {selected.materialId ? <SalesCalendarStockSection key={selected.materialId} materialId={selected.materialId} unit={selected.unit} /> : null}
  </Box>;
}
