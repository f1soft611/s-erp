import { apiGet } from '../../services/apiClient';
import type {
  MaterialPickerCodeOption,
  MaterialPickerFilters,
  MaterialPickerRow,
} from './materialPicker.types';

function text(value: unknown): string {
  return value == null ? '' : String(value);
}

function optionalId(value: unknown): number | null {
  if (value == null || value === '') return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function optionalNumber(value: unknown): number | null {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function yesNo(value: unknown): 'Y' | 'N' {
  return value === 'Y' ? 'Y' : 'N';
}

export function normalizePickerMaterial(source: Record<string, unknown>): MaterialPickerRow {
  const materialId = Number(source.materialId);
  if (!Number.isSafeInteger(materialId) || materialId <= 0) {
    throw new Error('품목 ID 응답을 확인할 수 없습니다.');
  }
  const imageCount = Number(source.imageCount);
  const vat = source.vatIncludedAt;
  return {
    materialId,
    materialCode: text(source.materialCode),
    materialName: text(source.materialName),
    materialSpec: text(source.materialSpec),
    materialSpec2: text(source.materialSpec2),
    unit: text(source.unit),
    materialTypeCode: text(source.materialTypeCode),
    materialKind: text(source.materialKind),
    materialDivisionCode: text(source.materialDivisionCode),
    storeMethod: text(source.storeMethod),
    expiryedStatus: text(source.expiryedStatus),
    expiryedCount: optionalNumber(source.expiryedCount),
    itemClsId: optionalId(source.itemClsId),
    itemClsPath: text(source.itemClsPath),
    parentAt: yesNo(source.parentAt),
    parentMaterialId: optionalId(source.parentMaterialId),
    parentMaterialCode: text(source.parentMaterialCode),
    parentMaterialName: text(source.parentMaterialName),
    warehouseCode: text(source.warehouseCode),
    customerCode: text(source.customerCode),
    customerName: text(source.customerName),
    safeInvoice: optionalNumber(source.safeInvoice),
    materialWeight: optionalNumber(source.materialWeight),
    pkgWeight: optionalNumber(source.pkgWeight),
    pkgQty: optionalNumber(source.pkgQty),
    itemBarcode: text(source.itemBarcode),
    materialNo: text(source.materialNo),
    etc: text(source.etc),
    imageCount: Number.isSafeInteger(imageCount) && imageCount > 0 ? imageCount : 0,
    mapped: yesNo(source.mapped),
    relatedOnly: yesNo(source.relatedOnly),
    parentContextOnly: source.parentContextOnly === true,
    workStandardRegistered:
      source.workStandardRegistered === 'Y' || source.workStandardRegistered === 'N' ? source.workStandardRegistered : '',
    unitPrice: optionalNumber(source.unitPrice),
    currency: text(source.currency),
    foreignUnitPrice: optionalNumber(source.foreignUnitPrice),
    taxType: text(source.taxType),
    vatIncludedAt: vat === 'Y' || vat === 'N' ? vat : '',
  };
}

/** 조회 조건을 쿼리 문자열로 만든다(빈 조건은 보내지 않는다). 거래처가 없으면 거래구분·전체조회도 보내지 않는다. */
export function buildPickerQuery(filters: MaterialPickerFilters): string {
  const query = new URLSearchParams();
  if (filters.keyword.trim()) query.set('keyword', filters.keyword.trim());
  const codes = filters.materialTypeCodes.map((code) => code.trim()).filter(Boolean);
  if (codes.length > 0) query.set('materialTypeCodes', codes.join(','));
  if (filters.customerId != null) {
    query.set('customerId', String(filters.customerId));
    if (filters.tradeType) query.set('tradeType', filters.tradeType);
    if (filters.includeAll) query.set('includeAll', 'true');
  }
  if (filters.baseDate) query.set('baseDate', filters.baseDate);
  if (filters.hierarchyOnly) query.set('hierarchyOnly', 'true');
  if (filters.includeParentContext) query.set('includeParentContext', 'true');
  if (filters.includeWorkStandard) query.set('includeWorkStandard', 'true');
  const value = query.toString();
  return value ? `?${value}` : '';
}

/**
 * 품목 선택 도움창용 품목을 조회한다(`GET /api/v1/co/master/materials/picker`).
 * 사용 중인 품목만, 메뉴 권한 없이 로그인 사용자 누구나 호출할 수 있다.
 */
export async function fetchPickerMaterials(
  filters: MaterialPickerFilters,
  signal?: AbortSignal,
): Promise<MaterialPickerRow[]> {
  const result = await apiGet<{ resultList?: unknown }>(
    `/api/v1/co/master/materials/picker${buildPickerQuery(filters)}`,
    signal,
  );
  if (!Array.isArray(result.resultList)) {
    throw new Error('품목 목록 응답을 확인할 수 없습니다.');
  }
  return result.resultList.map((row: Record<string, unknown>) => normalizePickerMaterial(row));
}

/** 도움창의 이름 변환용 공통코드(품목계정·단위·품목유형·보관방법·소비기한 기준)를 조회한다. */
export async function fetchPickerMaterialOptions(signal?: AbortSignal): Promise<MaterialPickerCodeOption[]> {
  const result = await apiGet<{ resultList?: unknown }>('/api/v1/co/master/materials/options', signal);
  if (!Array.isArray(result.resultList)) {
    throw new Error('품목 공통코드 응답을 확인할 수 없습니다.');
  }
  return result.resultList.map((item: Record<string, unknown>) => {
    if (typeof item.groupCode !== 'string' || typeof item.itemCode !== 'string' || typeof item.itemName !== 'string') {
      throw new Error('품목 공통코드 항목을 확인할 수 없습니다.');
    }
    return { groupCode: item.groupCode, itemCode: item.itemCode, itemName: item.itemName };
  });
}
