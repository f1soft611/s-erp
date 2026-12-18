import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import {
  canReadCommentTarget, resolveDefaultCommentTarget, type PurchaseCalendarCommentTarget, type PurchaseCalendarDocType,
} from '../data/purchaseCalendarComments';
import { formatQty } from '../data/purchaseCalendarView';
import { progress, stageView, type StageDisplay } from '../data/purchaseCalendarStages';
import { fetchOrderLineDetail } from '../services/purchaseCalendar.service';
import { PurchaseCalendarDetailSummary } from './PurchaseCalendarDetailSummary';
import { PurchaseCalendarDetailTable } from './PurchaseCalendarDetailTable';
import { PurchaseCalendarStockSection } from './PurchaseCalendarStockSection';
import type { MenuTreeNode } from '../../../../shared/types/dashboard';
import type { PurchaseCalendarAuthor, PurchaseCalendarEvent, PurchaseCalendarOrderLineDetail } from '../types/purchaseCalendar.types';

const DISPLAY_WORD: Record<StageDisplay, string> = { done: '완료', active: '진행 중', wait: '대기' };

function Stages({ event }: { event: PurchaseCalendarEvent }) {
  const steps = progress(event);
  const { current, display, doneCount } = stageView(steps);
  return <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, bgcolor: 'background.paper', px: 2, py: 1.5 }}>
    <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', mb: 1.5 }}>
      <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>발주 ~ 마감 진행 현황</Typography>
      <Typography variant="caption" color="text.secondary" data-testid="stage-count">{`STEP ${doneCount} / ${steps.length}`}</Typography>
    </Box>
    <Box component="ol" role="list" aria-label="진행 단계" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', alignItems: 'flex-start' }}>
      {steps.map((step, index) => {
        const state = display[index];
        const label = step.displayOverride ?? DISPLAY_WORD[state];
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
                color: state === 'done' ? 'success.dark' : state === 'active' ? 'primary.dark' : 'text.disabled' }}>{label}</Typography>
          </Box>
          {index < steps.length - 1
            ? <Box data-testid="stage-arrow" sx={{ flex: 1, minWidth: 8, height: 2, mt: '15px', bgcolor: state === 'done' ? 'primary.main' : 'divider' }} />
            : null}
        </Box>;
      })}
    </Box>
  </Box>;
}

type Loaded = { key: number; detail: PurchaseCalendarOrderLineDetail; author: PurchaseCalendarAuthor | null };

function targetEquals(a: PurchaseCalendarCommentTarget | null, b: PurchaseCalendarCommentTarget | null) {
  return a?.docType === b?.docType && a?.docId === b?.docId;
}

/** 선택한 발주 라인의 상세(조회 전용). 연결된 가입고·검사·입고를 표로 보여주고, 행을 고르면 댓글·이력 대상이 바뀐다. */
export function PurchaseCalendarDetailPanel({ selected, tree, onDetailSettled, onStockSettled, onCommentTargetChange }: {
  selected: PurchaseCalendarEvent;
  tree: MenuTreeNode[];
  onDetailSettled?: (key: number, author: PurchaseCalendarAuthor | null) => void;
  onStockSettled?: (materialId: number) => void;
  onCommentTargetChange?: (target: PurchaseCalendarCommentTarget | null) => void;
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [manualTarget, setManualTarget] = useState<PurchaseCalendarCommentTarget | null>(null);
  const requestId = useRef(0);
  const key = selected.purchaseOrderDetailId;
  const reportedTarget = useRef<PurchaseCalendarCommentTarget | null>(null);

  useEffect(() => {
    const id = ++requestId.current;
    const controller = new AbortController();
    setError('');
    setManualTarget(null);
    fetchOrderLineDetail(selected.purchaseOrderDetailId, controller.signal)
      .then((detail) => { if (id === requestId.current) { setLoaded({ key, detail, author: detail.author ?? null }); onDetailSettled?.(key, detail.author ?? null); } })
      .catch((cause: unknown) => {
        if (id !== requestId.current || controller.signal.aborted) return;
        setError(cause instanceof Error && cause.message ? cause.message : '상세 정보를 불러오지 못했습니다.');
        onDetailSettled?.(key, null);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- selected 객체가 아니라 식별자(key)·attempt만 기준으로 재조회한다
  }, [key, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const ready = loaded && loaded.key === key ? loaded : null;

  const defaultTarget = ready ? resolveDefaultCommentTarget(ready.detail, tree) : null;
  const effectiveTarget = manualTarget ?? defaultTarget;

  useEffect(() => {
    if (!targetEquals(reportedTarget.current, effectiveTarget)) {
      reportedTarget.current = effectiveTarget;
      onCommentTargetChange?.(effectiveTarget);
    }
  }, [effectiveTarget, onCommentTargetChange]);

  const isSelected = (docType: PurchaseCalendarDocType, docId: number) => effectiveTarget?.docType === docType && effectiveTarget?.docId === docId;
  const radio = (docType: PurchaseCalendarDocType, docId: number, label: string) => {
    const permitted = canReadCommentTarget(docType, tree);
    return <input type="radio" name="purchase-calendar-comment-target" aria-label={`${label} 대상으로 보기`} checked={isSelected(docType, docId)} disabled={!permitted}
      onChange={() => setManualTarget({ docType, docId })} />;
  };

  return <Box data-testid="purchase-calendar-detail" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0 }}>
    <PurchaseCalendarDetailSummary selected={selected} />

    <Stages event={selected} />

    {error ? <Alert severity="error" action={<Button color="inherit" size="small" onClick={retry}>다시 시도</Button>}>{error}</Alert> : null}

    {ready ? (ready.detail.linkedArrivals.length === 0
      ? <Alert severity="warning" icon={false}>연결된 가입고가 없습니다.</Alert>
      : <PurchaseCalendarDetailTable title="연결된 가입고" count={ready.detail.linkedArrivals.length} label="연결된 가입고" minWidth={420}>
        <TableHead><TableRow><TableCell align="center">선택</TableCell><TableCell align="center">No</TableCell><TableCell>가입고번호</TableCell><TableCell>가입고일</TableCell><TableCell align="right">가입고수량</TableCell></TableRow></TableHead>
        <TableBody>{ready.detail.linkedArrivals.map((row, index) => <TableRow key={row.purchaseArrivalDetailId}>
          <TableCell align="center">{radio('PURCHASE_ARRIVAL', row.purchaseArrivalId, row.arrivalNo)}</TableCell>
          <TableCell align="center">{index + 1}</TableCell><TableCell>{row.arrivalNo}</TableCell><TableCell>{row.arrivalDt}</TableCell>
          <TableCell align="right">{formatQty(row.arrivalQty)}</TableCell>
        </TableRow>)}</TableBody>
      </PurchaseCalendarDetailTable>) : null}

    {ready ? (ready.detail.linkedInspections.length === 0
      ? <Alert severity="warning" icon={false}>연결된 수입검사가 없습니다.</Alert>
      : <PurchaseCalendarDetailTable title="연결된 수입검사" count={ready.detail.linkedInspections.length} label="연결된 수입검사" minWidth={460}>
        <TableHead><TableRow><TableCell align="center">선택</TableCell><TableCell align="center">No</TableCell><TableCell>검사번호</TableCell><TableCell>검사일</TableCell><TableCell align="right">합격</TableCell><TableCell align="right">불합격</TableCell></TableRow></TableHead>
        <TableBody>{ready.detail.linkedInspections.map((row, index) => <TableRow key={row.qualityInspectionDetailId}>
          <TableCell align="center">{radio('QUALITY_INSPECTION', row.qualityInspectionId, row.inspectionNo)}</TableCell>
          <TableCell align="center">{index + 1}</TableCell><TableCell>{row.inspectionNo}</TableCell><TableCell>{row.inspectionDt}</TableCell>
          <TableCell align="right">{formatQty(row.passQty)}</TableCell><TableCell align="right">{formatQty(row.failQty)}</TableCell>
        </TableRow>)}</TableBody>
      </PurchaseCalendarDetailTable>) : null}

    {ready ? (ready.detail.linkedReceipts.length === 0
      ? <Alert severity="warning" icon={false}>연결된 입고가 없습니다.</Alert>
      : <PurchaseCalendarDetailTable title="연결된 입고" count={ready.detail.linkedReceipts.length} label="연결된 입고" minWidth={460}>
        <TableHead><TableRow><TableCell align="center">선택</TableCell><TableCell align="center">No</TableCell><TableCell>입고번호</TableCell><TableCell>입고일</TableCell><TableCell align="right">입고수량</TableCell><TableCell>마감</TableCell></TableRow></TableHead>
        <TableBody>{ready.detail.linkedReceipts.map((row, index) => <TableRow key={row.purchaseReceiptDetailId}>
          <TableCell align="center">{radio('PURCHASE_RECEIPT', row.purchaseReceiptId, row.receiptNo)}</TableCell>
          <TableCell align="center">{index + 1}</TableCell><TableCell>{row.receiptNo}</TableCell><TableCell>{row.receiptDt}</TableCell>
          <TableCell align="right">{formatQty(row.receiptQty)}</TableCell><TableCell>{row.closingMonth ?? '-'}</TableCell>
        </TableRow>)}</TableBody>
      </PurchaseCalendarDetailTable>) : null}

    <PurchaseCalendarStockSection key={selected.materialId} materialId={selected.materialId} unit={selected.unit} onSettled={onStockSettled} />
  </Box>;
}
