import {
  materialTextFields,
  type MaterialRow,
} from '../types/materialManagement.types';

/** 화면에 보이는 용어. 용어가 바뀌면 이 상수만 고친다. */
export const PARENT_ITEM_LABEL = '품군';
export const CHILD_ITEM_LABEL = '품규';
export const ADD_CHILD_ITEM_LABEL = '품규 추가';
export const CONTEXT_ONLY_HINT = '조회 조건에 맞지 않지만 품규의 품군이라서 함께 표시한 품목입니다.';
export const CONTEXT_ONLY_CHILD_HINT = '조회 조건에 맞지 않지만 품군의 품규라서 함께 표시한 품목입니다.';

/** 조건에 맞지 않아 함께 표시한 행의 안내 문구: 품규 행(품군이 있음)과 품군 행이 다르다. */
export function contextOnlyHint(row: { parentMaterialId?: unknown }): string {
  return row.parentMaterialId == null || row.parentMaterialId === '' ? CONTEXT_ONLY_HINT : CONTEXT_ONLY_CHILD_HINT;
}

/** 상위 품목이 될 수 있는 품목계정: 반제품만. 독립 품목은 모든 계정이 가능하다. */
export const PARENT_MATERIAL_TYPES: readonly string[] = ['SEMI'];

/** 하위 품목의 기본 품목계정. 반제품 아래 제품을 만드는 것이 기본이고 상품으로 바꿀 수 있다. */
export const CHILD_DEFAULT_MATERIAL_TYPE = 'PRODUCT';

/** 하위 품목을 만들 때 상위 품목에서 복사하지 않고 비워 두는 항목. 품목계정은 비우지 않고 제품을 기본값으로 채운다. */
export const CHILD_DRAFT_BLANK_FIELDS = ['materialCode', 'itemBarcode', 'kfdaReportNo', 'materialSpec', 'materialDivisionCode'] as const;

/** 상위 품목(품군)으로 지정할 수 있는 품목구분. 품목계정이 반제품이어도 품목구분이 품군이 아니면 상위가 될 수 없다. */
export const PARENT_MATERIAL_DIVISION = 'GROUP';

/** 품목구분이 품군인지. */
export function isParentMaterialDivision(materialDivisionCode: string | undefined | null): boolean {
  return (materialDivisionCode ?? '').trim() === PARENT_MATERIAL_DIVISION;
}

export function isParentMaterialType(materialTypeCode: string | undefined | null): boolean {
  return PARENT_MATERIAL_TYPES.includes((materialTypeCode ?? '').trim());
}

/** 서버에 저장된 품목(숫자 ID)인지. 새로 추가해 아직 저장하지 않은 행은 로컬 ID 문자열을 가진다. */
export function isSavedMaterial(row: Pick<MaterialRow, 'materialId'>): boolean {
  return typeof row.materialId === 'number';
}

/** 이 품목 아래에 하위 품목을 추가할 수 있는지(2단계까지, 반제품만 상위, 사용 중, 저장된 품목). */
export function canAddChildMaterial(row: MaterialRow | undefined | null): boolean {
  if (!row) return false;
  return isSavedMaterial(row)
    && row.parentMaterialId == null
    && isParentMaterialType(row.materialTypeCode)
    && isParentMaterialDivision(row.materialDivisionCode)
    && row.useAt === 'Y';
}

/** 상위 품목의 값을 복사한 하위 품목 초안. 코드·바코드·보고번호·규격은 비우고 품목계정은 제품으로 채운다. */
export function buildChildMaterialDraft(parent: MaterialRow): Partial<MaterialRow> {
  const draft: Record<string, unknown> = {};
  for (const { field } of materialTextFields) draft[field] = parent[field];
  draft.materialWeight = parent.materialWeight;
  draft.pkgWeight = parent.pkgWeight;
  draft.pkgQty = parent.pkgQty;
  draft.safeInvoice = parent.safeInvoice;
  draft.expiryedStatus = parent.expiryedStatus;
  draft.expiryedCount = parent.expiryedCount;
  draft.itemClsId = parent.itemClsId ?? null;
  draft.itemClsPath = parent.itemClsPath ?? '';
  for (const field of CHILD_DRAFT_BLANK_FIELDS) draft[field] = '';
  draft.materialTypeCode = CHILD_DEFAULT_MATERIAL_TYPE;
  draft.customerName = parent.customerName ?? '';
  draft.parentMaterialId = Number(parent.materialId);
  draft.parentMaterialCode = parent.materialCode;
  draft.parentMaterialName = parent.materialName;
  draft.useAt = 'Y';
  draft.childCount = 0;
  draft.contextOnly = false;
  return draft as Partial<MaterialRow>;
}
