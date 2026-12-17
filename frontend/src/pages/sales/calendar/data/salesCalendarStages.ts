import type { SalesCalendarEvent } from '../types/salesCalendar.types';

export type StepState = 'done' | 'partial' | 'none';
export type StageDisplay = 'done' | 'active' | 'wait';

function triToStep(value: string | null): StepState {
  return value === 'ALL' ? 'done' : value === 'PARTIAL' ? 'partial' : 'none';
}

/** 수주 → 출하계획 → 출하등록 → 거래명세서 → 매출마감. 수주는 일정이 있으면 항상 등록된 상태다. */
export function progress(event: SalesCalendarEvent): Array<{ label: string; state: StepState }> {
  const shipment: StepState = event.shipmentStatus === 'DONE' ? 'done' : event.shipmentStatus === 'PARTIAL' ? 'partial' : 'none';
  return [
    { label: '수주', state: 'done' },
    { label: '출하계획', state: event.kind === 'PLAN' || event.hasPlan ? 'done' : 'none' },
    { label: '출하등록', state: shipment },
    { label: '거래명세서', state: triToStep(event.statementStatus) },
    { label: '매출마감', state: triToStep(event.closingStatus) },
  ];
}

/** 단계별 표시 상태와 현재 위치. 일부 진행 중인 마지막 단계가 현재이고, 없으면 완료 다음 단계(= 지금 할 일)가 현재다. */
export function stageView(steps: Array<{ state: StepState }>) {
  let current = -1;
  steps.forEach((step, index) => { if (step.state === 'partial') current = index; });
  if (current < 0) current = steps.findIndex((step) => step.state === 'none');
  const display: StageDisplay[] = steps.map((step, index) => (step.state === 'done' ? 'done' : index === current || step.state === 'partial' ? 'active' : 'wait'));
  return { current: current < 0 ? steps.length - 1 : current, display, doneCount: steps.filter((step) => step.state === 'done').length };
}

