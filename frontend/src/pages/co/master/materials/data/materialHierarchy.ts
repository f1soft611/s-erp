import {
  materialTextFields,
  type MaterialRow,
} from '../types/materialManagement.types';

/** 화면에 보이는 용어. 용어가 바뀌면 이 상수만 고친다. */
export const PARENT_ITEM_LABEL = '상위 품목';
export const CHILD_ITEM_LABEL = '하위 품목';
export const ADD_CHILD_ITEM_LABEL = '하위 품목 추가';
export const CONTEXT_ONLY_HINT = '조회 조건에 맞지 않지만 하위 품목의 상위라서 함께 표시한 품목입니다.';

/** 상위·하위 관계를 맺을 수 있는 품목계정: 반제품, 제품, 상품. 독립 품목은 모든 계정이 가능하다. */
export const HIERARCHY_MATERIAL_TYPES: readonly string[] = ['SEMI', 'PRODUCT', 'GOODS'];

/** 하위 품목을 만들 때 상위 품목에서 복사하지 않고 비워 두는 항목. 계정은 반제품→제품처럼 달라지므로 직접 고르게 비운다. */
export const CHILD_DRAFT_BLANK_FIELDS = ['materialCode', 'materialTypeCode', 'itemBarcode', 'kfdaReportNo', 'materialSpec'] as const;

export function isHierarchyMaterialType(materialTypeCode: string | undefined | null): boolean {
  return HIERARCHY_MATERIAL_TYPES.includes((materialTypeCode ?? '').trim());
}

/** 서버에 저장된 품목(숫자 ID)인지. 새로 추가해 아직 저장하지 않은 행은 로컬 ID 문자열을 가진다. */
export function isSavedMaterial(row: Pick<MaterialRow, 'materialId'>): boolean {
  return typeof row.materialId === 'number';
}

/** 이 품목 아래에 하위 품목을 추가할 수 있는지(2단계까지, 반제품·제품·상품, 사용 중, 저장된 품목). */
export function canAddChildMaterial(row: MaterialRow | undefined | null): boolean {
  if (!row) return false;
  return isSavedMaterial(row)
    && row.parentMaterialId == null
    && isHierarchyMaterialType(row.materialTypeCode)
    && row.useAt === 'Y';
}

/** 상위 품목의 값을 복사한 하위 품목 초안. 코드·계정·바코드·보고번호·규격은 비우고 상위 품목 정보를 붙인다. */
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
  draft.customerName = parent.customerName ?? '';
  draft.parentMaterialId = Number(parent.materialId);
  draft.parentMaterialCode = parent.materialCode;
  draft.parentMaterialName = parent.materialName;
  draft.useAt = 'Y';
  draft.childCount = 0;
  draft.contextOnly = false;
  return draft as Partial<MaterialRow>;
}
