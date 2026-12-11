import type {
  WorkStandardFormulaRow,
  WorkStandardHeader,
  WorkStandardItemKind,
  WorkStandardMaterialInfo,
  WorkStandardProcessRow,
  WorkStandardItem,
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

type VersionGateRows = Pick<WorkStandardItem, 'itemKind' | 'processRows' | 'formulaRows'>;

/** Whether saved process/formula content changed and therefore requires a new revision. */
export function hasVersionGatedChanges(
  base: VersionGateRows,
  current: VersionGateRows,
): boolean {
  const processKey = (rows: WorkStandardProcessRow[]) => JSON.stringify(
    pickSelfProcessRows(rows).map((row) => [
      row.processMapId ?? null,
      row.description,
      row.important,
      row.tempFrom,
      row.tempTo,
      row.tempTol,
      row.durationFrom,
      row.durationTo,
      row.durationTol,
      row.rpmFrom,
      row.rpmTo,
      row.rpmTol,
      row.filterTool,
      row.filterValue,
      row.filterUnit,
      row.remark,
      row.inputFormulaRowIds,
    ]),
  );
  const formulaKey = (rows: WorkStandardFormulaRow[]) => JSON.stringify(
    rows.filter((row) => !row.readOnly).map((row) => [
      normalizeInputOrder(row.inputOrder),
      row.materialId,
      row.contentWeight ?? null,
      row.contentPercent,
      row.bomType.trim(),
      row.materialDissolving,
    ]),
  );

  if (processKey(base.processRows) !== processKey(current.processRows)) return true;
  if (base.itemKind === 'child' || current.itemKind === 'child') return false;
  return formulaKey(base.formulaRows) !== formulaKey(current.formulaRows);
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

/** 서버 투입순서 최대 길이와 같다. */
export const INPUT_ORDER_MAX_LENGTH = 100;
export const INPUT_ORDER_FORBIDDEN_MESSAGE = "배합비 투입순서에는 '>' 또는 ','를 사용할 수 없습니다.";
export const INPUT_ORDER_LENGTH_MESSAGE = `배합비 투입순서는 ${INPUT_ORDER_MAX_LENGTH}자 이하여야 합니다.`;
export const INPUT_MATERIALS_SEPARATOR = ' > ';

/** 투입순서 앞뒤 공백을 지우고 연속 공백을 하나로 합친다. 서버와 같은 규칙이다. */
export function normalizeInputOrder(value: string): string {
  return value.replace(/[\s\u00A0\u3000]+/g, ' ').trim();
}

/** 투입순서 입력 규칙 위반 메시지. 문제가 없으면 null. 빈 값은 필수 검증이 따로 다룬다. */
export function validateInputOrder(value: string): string | null {
  const normalized = normalizeInputOrder(value);
  if (/[>,]/.test(normalized)) return INPUT_ORDER_FORBIDDEN_MESSAGE;
  if (normalized.length > INPUT_ORDER_MAX_LENGTH) return INPUT_ORDER_LENGTH_MESSAGE;
  return null;
}

/** 대소문자·전각 차이만 있는 투입순서 묶음(예: ['A', 'a']). 경고 표시에만 쓰며 저장은 막지 않는다. */
export function findInputOrderCaseVariants(formulaRows: Pick<WorkStandardFormulaRow, 'inputOrder'>[]): string[][] {
  const variantsByKey = new Map<string, string[]>();
  formulaRows.forEach((row) => {
    const label = normalizeInputOrder(row.inputOrder);
    if (!label) return;
    const key = label.normalize('NFKC').toLowerCase();
    const variants = variantsByKey.get(key) ?? [];
    if (!variants.includes(label)) variants.push(label);
    variantsByKey.set(key, variants);
  });
  return [...variantsByKey.values()].filter((variants) => variants.length > 1);
}

type FormulaLabelRow = Pick<WorkStandardFormulaRow, 'rowId' | 'inputOrder'>;

/** 투입순서 라벨을 가진 모든 배합비 행의 rowId(배합비 순서). 라벨은 선택 도구일 뿐이고 저장되는 것은 행 연결이다. */
export function expandInputOrderToRowIds(formulaRows: FormulaLabelRow[], inputOrder: string): string[] {
  const label = normalizeInputOrder(inputOrder);
  if (!label) return [];
  return formulaRows.filter((row) => normalizeInputOrder(row.inputOrder) === label).map((row) => row.rowId);
}

/** 라벨 목록을 행 연결로 펼친다. 라벨 순서는 배합비에서 처음 나온 순서이고 클릭 순서가 아니다. */
export function expandInputOrdersToRowIds(formulaRows: FormulaLabelRow[], inputOrders: string[]): string[] {
  const selected = new Set(inputOrders.map(normalizeInputOrder).filter(Boolean));
  const orderedLabels: string[] = [];
  formulaRows.forEach((row) => {
    const label = normalizeInputOrder(row.inputOrder);
    if (selected.has(label) && !orderedLabels.includes(label)) orderedLabels.push(label);
  });
  return orderedLabels.flatMap((label) => expandInputOrderToRowIds(formulaRows, label));
}

/** 연결된 배합비 행의 현재 투입순서를 중복 없이 연결 순서대로 ` > `로 잇는다. 없어진 행은 건너뛴다. */
export function deriveInputMaterials(formulaRows: FormulaLabelRow[], inputFormulaRowIds: string[]): string {
  const labelById = new Map(formulaRows.map((row) => [row.rowId, normalizeInputOrder(row.inputOrder)]));
  const labels: string[] = [];
  inputFormulaRowIds.forEach((id) => {
    const label = labelById.get(id);
    if (label && !labels.includes(label)) labels.push(label);
  });
  return labels.join(INPUT_MATERIALS_SEPARATOR);
}

export type InputLinkState = 'all' | 'partial' | 'none' | 'other';

type LinkRow = Pick<WorkStandardProcessRow, 'rowId' | 'inputFormulaRowIds'>;

/**
 * 라벨의 배합비 행이 이 공정에 얼마나 연결되어 있는지.
 * all = 모두 이 공정, partial = 일부만 이 공정(나머지가 다른 공정에 있어도 partial),
 * other = 이 공정 연결은 없고 일부라도 다른 공정이 사용 중(선택 불가), none = 연결 없음.
 */
export function linkState(
  formulaRows: FormulaLabelRow[],
  processRow: LinkRow,
  inputOrder: string,
  otherProcessRows: LinkRow[] = [],
): InputLinkState {
  const ids = expandInputOrderToRowIds(formulaRows, inputOrder);
  if (ids.length === 0) return 'none';
  const own = new Set(processRow.inputFormulaRowIds);
  if (ids.every((id) => own.has(id))) return 'all';
  if (ids.some((id) => own.has(id))) return 'partial';
  const usedByOthers = collectOtherLinks(processRow, otherProcessRows);
  return ids.some((id) => usedByOthers.has(id)) ? 'other' : 'none';
}

function collectOtherLinks(processRow: LinkRow, otherProcessRows: LinkRow[]): Set<string> {
  return new Set(
    otherProcessRows.filter((row) => row.rowId !== processRow.rowId).flatMap((row) => row.inputFormulaRowIds),
  );
}

export type InputOrderToggles = {
  /** 사용자가 체크한 라벨 */
  checked: string[];
  /** 사용자가 체크를 해제한 라벨 */
  unchecked: string[];
};

/**
 * 선택 창 확정 결과로 공정 행의 연결을 다시 계산한다. 사용자가 건드린 라벨만 바꾸고, 건드리지 않은 라벨은
 * 상태와 관계없이 기존 연결을 그대로 둔다. 체크는 다른 공정이 쓰지 않는 행만 더하고, 해제는 이 공정의 행만 뺀다.
 * 순서는 배합비에서 라벨이 처음 나온 순서, 같은 라벨 안에서는 배합비 순서다.
 */
export function applyInputOrderSelection(
  formulaRows: FormulaLabelRow[],
  processRow: LinkRow,
  otherProcessRows: LinkRow[],
  toggles: InputOrderToggles,
): string[] {
  const existing = new Set(formulaRows.map((row) => row.rowId));
  const result = new Set(processRow.inputFormulaRowIds.filter((id) => existing.has(id)));
  const usedByOthers = collectOtherLinks(processRow, otherProcessRows);
  toggles.checked.forEach((label) => {
    expandInputOrderToRowIds(formulaRows, label).forEach((id) => {
      if (!usedByOthers.has(id)) result.add(id);
    });
  });
  toggles.unchecked.forEach((label) => {
    expandInputOrderToRowIds(formulaRows, label).forEach((id) => result.delete(id));
  });
  const labels: string[] = [];
  formulaRows.forEach((row) => {
    const label = normalizeInputOrder(row.inputOrder);
    if (label && !labels.includes(label)) labels.push(label);
  });
  const ordered = labels.flatMap((label) => expandInputOrderToRowIds(formulaRows, label)).filter((id) => result.has(id));
  const orderedSet = new Set(ordered);
  // 투입순서가 비어 있어 라벨로 고를 수 없는 행의 기존 연결은 그대로 뒤에 둔다.
  return [...ordered, ...formulaRows.map((row) => row.rowId).filter((id) => result.has(id) && !orderedSet.has(id))];
}

export type InputOrderOption = {
  /** 투입순서 라벨. 같은 라벨의 배합비 행은 한 항목으로 묶인다. */
  inputOrder: string;
  materialNames: string[];
  state: InputLinkState;
  /** 이 라벨의 일부 행을 다른 공정이 쓰고 있을 때(state가 other 또는 partial) 그 공정명 */
  otherProcessName?: string;
  /** 일부 행을 다른 공정이 쓰고 있는지 */
  blockedByOther?: boolean;
};

/** 투입원료 선택 창의 항목. 라벨은 배합비에서 처음 나온 순서이고, 투입순서가 빈 행은 제외한다. */
export function buildInputOrderOptions(
  formulaRows: Pick<WorkStandardFormulaRow, 'rowId' | 'inputOrder' | 'materialName'>[],
  processRow: LinkRow,
  otherProcessRows: (LinkRow & Pick<WorkStandardProcessRow, 'processName'>)[] = [],
): InputOrderOption[] {
  const labels: string[] = [];
  const materialNames = new Map<string, string[]>();
  formulaRows.forEach((row) => {
    const label = normalizeInputOrder(row.inputOrder);
    if (!label) return;
    if (!materialNames.has(label)) {
      labels.push(label);
      materialNames.set(label, []);
    }
    materialNames.get(label)?.push(row.materialName);
  });
  return labels.map((inputOrder) => {
    const state = linkState(formulaRows, processRow, inputOrder, otherProcessRows);
    const option: InputOrderOption = { inputOrder, materialNames: materialNames.get(inputOrder) ?? [], state };
    const ids = new Set(expandInputOrderToRowIds(formulaRows, inputOrder));
    const owner = otherProcessRows.find(
      (row) => row.rowId !== processRow.rowId && row.inputFormulaRowIds.some((id) => ids.has(id)),
    );
    if (owner) {
      option.blockedByOther = true;
      option.otherProcessName = owner.processName || undefined;
    }
    return option;
  });
}

/** 어떤 공정에도 연결되지 않은 배합비 행. 저장을 막지 않고 경고로만 쓴다. */
export function findUnlinkedFormulaRows(
  formulaRows: WorkStandardFormulaRow[],
  processRows: LinkRow[],
): WorkStandardFormulaRow[] {
  const linked = new Set(processRows.flatMap((row) => row.inputFormulaRowIds));
  return formulaRows.filter((row) => !linked.has(row.rowId));
}

/** 없어진 배합비 행의 ID를 모든 공정 행의 연결에서 지운다. 바뀐 행이 없으면 같은 배열을 돌려준다. */
export function pruneInputLinks<T extends Pick<WorkStandardProcessRow, 'inputFormulaRowIds'>>(
  processRows: T[],
  formulaRows: Pick<WorkStandardFormulaRow, 'rowId'>[],
): T[] {
  const existing = new Set(formulaRows.map((row) => row.rowId));
  let changed = false;
  const next = processRows.map((row) => {
    const kept = row.inputFormulaRowIds.filter((id) => existing.has(id));
    if (kept.length === row.inputFormulaRowIds.length) return row;
    changed = true;
    return { ...row, inputFormulaRowIds: kept };
  });
  return changed ? next : processRows;
}

export type WorkStandardValidationInput = {
  header: WorkStandardHeader;
  kind: WorkStandardItemKind;
  /** 자체 공정 행(품군 행은 검증하지 않는다) */
  processRows: WorkStandardProcessRow[];
  formulaRows: WorkStandardFormulaRow[];
};

export const ESTABLISHED_DATE_REQUIRED_MESSAGE = '제정일자를 입력해 주세요.';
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

const FORMULA_TOTAL_PERCENT = 100;
const CONTENT_SCALE = 1_000_000;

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
  // 제정일자는 신규 등록(아직 번호가 발급되지 않은 작업표준서)에서만 필수다. 저장된 기존 건은 고정이라 다시 묻지 않는다.
  if (!header.workStandardNo && !header.establishedDt) messages.push(ESTABLISHED_DATE_REQUIRED_MESSAGE);
  if (header.applyStartDt && header.applyEndDt && header.applyEndDt < header.applyStartDt) {
    messages.push('적용종료일은 적용시작일 이후여야 합니다.');
  }

  pickSelfProcessRows(processRows).forEach((row, index) => {
    const label = `공정절차 ${index + 1}행`;
    if (!row.processName.trim()) messages.push(`${label}: 공정명을 입력해 주세요.`);
    else if (!row.description.trim()) messages.push(`${label}: 작업설명을 입력해 주세요.`);
  });

  if (kind !== 'child') {
    // 반제품 하위(읽기 전용) 행은 합계와 검증에서 제외한다. 소수 오차를 피하려고 정수로 환산해 합산한다.
    let scaledTotal = 0;
    let weightTotal = 0;
    let missingWeight = false;
    formulaRows.filter((row) => !row.readOnly).forEach((row, index) => {
      const label = `배합비 ${index + 1}행`;
      const inputOrder = row.inputOrder.trim();
      if (!inputOrder) messages.push(`${label}: 투입순서를 입력해 주세요.`);
      const inputOrderMessage = validateInputOrder(row.inputOrder);
      if (inputOrderMessage) messages.push(`${label}: ${inputOrderMessage}`);
      if (!row.materialCode.trim()) messages.push(`${label}: 원료를 선택해 주세요.`);
      if (row.contentWeight === null || row.contentWeight === undefined
          || !Number.isFinite(row.contentWeight) || row.contentWeight < 0) {
        messages.push(`${label}: 중량을 입력해 주세요.`);
        missingWeight = true;
      } else {
        weightTotal += row.contentWeight;
      }
      const contentPercent = Number(row.contentPercent);
      if (!Number.isFinite(contentPercent) || contentPercent < 0 || contentPercent > 100) {
        messages.push(`${label}: 함량은 0 이상 100 이하여야 합니다.`);
      }
      scaledTotal += Number.isFinite(contentPercent) ? Math.round(contentPercent * CONTENT_SCALE) : 0;
    });
    if (!missingWeight && weightTotal <= 0) messages.push('배합비 중량 합계는 0보다 커야 합니다.');
    if (scaledTotal !== FORMULA_TOTAL_PERCENT * CONTENT_SCALE) {
      const total = Number((scaledTotal / CONTENT_SCALE).toFixed(6));
      messages.push(`배합비 함량 합계는 100%여야 합니다. (현재 ${total}%)`);
    }
  }
  return messages;
}
