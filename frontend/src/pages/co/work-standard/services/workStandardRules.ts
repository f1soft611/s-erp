import type {
  WorkStandardFormulaRow,
  WorkStandardHeader,
  WorkStandardItemKind,
  WorkStandardMaterialInfo,
  WorkStandardProcessRow,
} from '../types/workStandard.types';

export const ITEM_KIND_LABELS: Record<WorkStandardItemKind, string> = {
  group: '품군',
  child: '품규',
  single: '단독',
};

/**
 * 품군·품규·단독 품목을 판정한다. 구분 기준은 이 함수 한 곳에서만 정한다.
 * - 품군: parent_at = 'Y'
 * - 품규: parent_material_id가 품군을 가리키는 품목
 * - 단독: 그 외(상위가 품군이 아닌 경우 포함)
 */
export function classifyItem(
  item: Pick<WorkStandardMaterialInfo, 'parentAt' | 'parentMaterialId'>,
  itemsById: ReadonlyMap<number, Pick<WorkStandardMaterialInfo, 'parentAt'>>,
): WorkStandardItemKind {
  if (item.parentAt) return 'group';
  if (item.parentMaterialId !== null && itemsById.get(item.parentMaterialId)?.parentAt) return 'child';
  return 'single';
}

/** 품군 공정을 앞에 잠가 두고 품규 자체 공정을 이어 붙인다. 입력 행의 source는 무시하고 다시 지정한다. */
export function mergeProcessRows(
  groupRows: WorkStandardProcessRow[],
  selfRows: WorkStandardProcessRow[],
): WorkStandardProcessRow[] {
  return [
    ...groupRows.map((row): WorkStandardProcessRow => ({ ...row, source: 'group' })),
    ...selfRows.map((row): WorkStandardProcessRow => ({ ...row, source: 'self' })),
  ];
}

export function isProcessRowEditable(row: Pick<WorkStandardProcessRow, 'source'>): boolean {
  return row.source === 'self';
}

/** 저장 대상은 자체 공정뿐이다. 품군 공정은 참조로만 표시한다. */
export function pickSelfProcessRows(rows: WorkStandardProcessRow[]): WorkStandardProcessRow[] {
  return rows.filter(isProcessRowEditable);
}

/** 새 적용시작일 하루 전. 이전 Revision의 적용종료일로 쓴다. */
export function closePreviousEndDate(newStartDt: string): string {
  const [year, month, day] = newStartDt.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day - 1));
  return date.toISOString().slice(0, 10);
}

/** 품규가 기록한 품군 Revision보다 품군의 최신 Revision이 높은지 */
export function hasNewerGroupRevision(storedGroupRevision: number | null, latestGroupRevision: number): boolean {
  return storedGroupRevision !== null && latestGroupRevision > storedGroupRevision;
}

/** 품규가 저장 시점에 고정할 품군 Revision. 정책이 바뀌면 이 함수만 바꾼다. */
export function resolveGroupRevision(latestGroupRevision: number): number {
  return latestGroupRevision;
}

export type WorkStandardValidationInput = {
  header: WorkStandardHeader;
  kind: WorkStandardItemKind;
  /** 자체 공정 행(품군 행은 검증하지 않는다) */
  processRows: WorkStandardProcessRow[];
  formulaRows: WorkStandardFormulaRow[];
};

export const MANAGEMENT_NO_REQUIRED_MESSAGE = '관리번호를 입력해 주세요.';
/** 서버 관리번호 최대 길이와 같다. */
export const MANAGEMENT_NO_MAX_LENGTH = 100;
/** 서버 변경사유 최대 길이와 같다. */
export const CHANGE_REASON_MAX_LENGTH = 500;

/**
 * 버전 갱신 전 확인. 관리번호는 버전마다 달라야 하고(테넌트 내 유일), 새 버전의 적용시작일은
 * 기준 버전의 적용시작일보다 늦어야 한다(서버 규칙과 같다).
 */
export function validateRevision(
  header: Pick<WorkStandardHeader, 'managementNo' | 'applyStartDt'>,
  base: Pick<WorkStandardHeader, 'managementNo' | 'applyStartDt' | 'revision'>,
): string[] {
  const messages: string[] = [];
  const managementNo = header.managementNo.trim();
  if (!managementNo || managementNo === base.managementNo.trim()) {
    messages.push('새 버전의 관리번호를 입력해 주세요. 관리번호는 버전마다 달라야 합니다.');
  }
  if (!header.applyStartDt || header.applyStartDt <= base.applyStartDt) {
    messages.push(`적용시작일은 이전 버전(Rev ${base.revision})의 적용시작일보다 늦어야 합니다.`);
  }
  return messages;
}

export function validateWorkStandard({
  header,
  kind,
  processRows,
  formulaRows,
}: WorkStandardValidationInput): string[] {
  const messages: string[] = [];
  if (!header.materialId) messages.push('품목을 선택해 주세요.');
  if (!header.managementNo.trim()) messages.push(MANAGEMENT_NO_REQUIRED_MESSAGE);
  if (!header.changeType) messages.push('변경구분을 선택해 주세요.');
  if (!header.applyStartDt) messages.push('적용시작일을 입력해 주세요.');
  if (header.applyStartDt && header.applyEndDt && header.applyEndDt < header.applyStartDt) {
    messages.push('적용종료일은 적용시작일 이후여야 합니다.');
  }

  pickSelfProcessRows(processRows).forEach((row, index) => {
    const label = `공정절차 ${index + 1}행`;
    if (!row.processName.trim()) messages.push(`${label}: 공정명을 입력해 주세요.`);
    else if (!row.description.trim()) messages.push(`${label}: 작업설명을 입력해 주세요.`);
  });

  if (kind !== 'child') {
    let contentTotal = 0;
    formulaRows.forEach((row, index) => {
      const label = `배합비 ${index + 1}행`;
      const inputOrder = row.inputOrder.trim();
      if (!inputOrder) messages.push(`${label}: 투입순서를 입력해 주세요.`);
      if (!row.materialCode.trim()) messages.push(`${label}: 원료를 선택해 주세요.`);
      const contentPercent = Number(row.contentPercent);
      if (!Number.isFinite(contentPercent) || contentPercent < 0 || contentPercent > 100) {
        messages.push(`${label}: 함량은 0 이상 100 이하여야 합니다.`);
      }
      contentTotal += Number.isFinite(contentPercent) ? contentPercent : 0;
      if (row.validFrom && row.validTo && row.validTo < row.validFrom) {
        messages.push(`${label}: 유효종료일은 유효시작일보다 빠를 수 없습니다.`);
      }
    });
    if (contentTotal > 100) messages.push('배합비 함량 합계는 100%를 초과할 수 없습니다.');
  }
  return messages;
}
