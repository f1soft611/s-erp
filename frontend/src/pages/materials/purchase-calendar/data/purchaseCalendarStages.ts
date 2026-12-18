import type { PurchaseCalendarEvent, ProgressStep } from '../types/purchaseCalendar.types';

export type StepState = 'done' | 'partial' | 'none';
export type StageDisplay = 'done' | 'active' | 'wait';

function toStep(value: ProgressStep): StepState {
  return value === 'DONE' ? 'done' : value === 'PARTIAL' ? 'partial' : 'none';
}

/** 발주 → 가입고 → 검사 → 입고 → 마감. 발주는 일정이 있으면 항상 완료다. */
export function progress(event: PurchaseCalendarEvent): Array<{ label: string; state: StepState; displayOverride?: string }> {
  const arrival = toStep(event.arrivalStatus);
  const inspection = toStep(event.inspectionStatus);
  // 무검사 라인은 검사 자체가 없다. 가입고 상태를 그대로 따르되(서버가 이미 그렇게 내려줌),
  // 칩에 "완료" 대신 "무검사"를 보여줄 수 있도록 표시만 오버라이드한다.
  const inspectDisplayOverride = event.inspectAt === 'N' && inspection === 'done' ? '무검사' : undefined;
  return [
    { label: '발주', state: 'done' },
    { label: '가입고', state: arrival },
    { label: '검사', state: inspection, displayOverride: inspectDisplayOverride },
    { label: '입고', state: toStep(event.receiptStatus) },
    { label: '마감', state: toStep(event.closingStatus) },
  ];
}

/** 단계별 표시 상태와 현재 위치. 일부 진행 중인 마지막 단계가 현재이고, 없으면 완료 다음 단계가 현재다. */
export function stageView(steps: Array<{ state: StepState }>) {
  let current = -1;
  steps.forEach((step, index) => { if (step.state === 'partial') current = index; });
  if (current < 0) current = steps.findIndex((step) => step.state === 'none');
  const display: StageDisplay[] = steps.map((step, index) => (step.state === 'done' ? 'done' : index === current || step.state === 'partial' ? 'active' : 'wait'));
  return { current: current < 0 ? steps.length - 1 : current, display, doneCount: steps.filter((step) => step.state === 'done').length };
}
