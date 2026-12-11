import { apiDelete, apiGet, apiPost, apiPut } from '../../../../../shared/services/apiClient';
import type {
  ProductionBatchGeneratePayload,
  ProductionBatchItem,
  ProductionBatchPreviewRequest,
  ProductionBatchPreviewResult,
  ProductionBatchUpdatePayload,
  ProductionMaterialSummary,
  ProductionPackageCreateResult,
  ProductionPackageItem,
  ProductionPackageMaterial,
  ProductionPackageSaveRow,
  ProductionPackageUpdatePayload,
  ProductionSalesOrderCandidate,
  ProductionWorkStandardCandidate,
} from '../types/productionOrder.types';

const PACKAGE_PATH = '/api/v1/pr/production-packages';
const BATCH_PATH = '/api/v1/pr/production-batches';

function toQuery(params: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value && value.trim()) query.set(key, value.trim());
  });
  const text = query.toString();
  return text ? `?${text}` : '';
}

export async function listPackages(
  productionDt?: string, productionDtFrom?: string, productionDtTo?: string, keyword?: string,
): Promise<ProductionPackageItem[]> {
  const result = await apiGet<{ resultList?: ProductionPackageItem[] }>(
    `${PACKAGE_PATH}${toQuery({ productionDt, productionDtFrom, productionDtTo, keyword })}`,
  );
  return Array.isArray(result.resultList) ? result.resultList : [];
}

export async function searchSalesOrderCandidates(search: {
  orderDtFrom: string;
  orderDtTo: string;
  keyword: string;
}): Promise<ProductionSalesOrderCandidate[]> {
  const result = await apiGet<{ resultList?: ProductionSalesOrderCandidate[] }>(
    `${PACKAGE_PATH}/sales-order-candidates${toQuery(search)}`,
  );
  return Array.isArray(result.resultList) ? result.resultList : [];
}

export async function searchWorkStandardCandidates(keyword: string): Promise<ProductionWorkStandardCandidate[]> {
  const result = await apiGet<{ resultList?: ProductionWorkStandardCandidate[] }>(
    `${PACKAGE_PATH}/work-standard-candidates${toQuery({ keyword })}`,
  );
  return Array.isArray(result.resultList) ? result.resultList : [];
}

export async function createPackages(rows: ProductionPackageSaveRow[]): Promise<ProductionPackageCreateResult> {
  const result = await apiPost<{ item?: ProductionPackageCreateResult | null }>(PACKAGE_PATH, { rows });
  if (!result.item) throw new Error('포장계획 등록 응답이 비어 있습니다.');
  return result.item;
}

export async function updatePackage(
  productionPackageId: number,
  payload: ProductionPackageUpdatePayload,
): Promise<ProductionPackageItem> {
  const result = await apiPut<{ item?: ProductionPackageItem | null }>(
    `${PACKAGE_PATH}/${productionPackageId}`,
    payload,
  );
  if (!result.item) throw new Error('포장계획 수정 응답이 비어 있습니다.');
  return result.item;
}

export async function cancelPackage(productionPackageId: number): Promise<void> {
  await apiDelete(`${PACKAGE_PATH}/${productionPackageId}`);
}

export async function listPackageMaterials(productionPackageId: number): Promise<ProductionPackageMaterial[]> {
  const result = await apiGet<{ resultList?: ProductionPackageMaterial[] }>(
    `${PACKAGE_PATH}/${productionPackageId}/materials`,
  );
  return Array.isArray(result.resultList) ? result.resultList : [];
}

export async function listBatches(
  productionDt?: string, productionDtFrom?: string, productionDtTo?: string, keyword?: string,
): Promise<ProductionBatchItem[]> {
  const result = await apiGet<{ resultList?: ProductionBatchItem[] }>(
    `${BATCH_PATH}${toQuery({ productionDt, productionDtFrom, productionDtTo, keyword })}`,
  );
  return Array.isArray(result.resultList) ? result.resultList : [];
}

export async function generateBatches(payload: ProductionBatchGeneratePayload): Promise<ProductionBatchItem[]> {
  const result = await apiPost<{ resultList?: ProductionBatchItem[] }>(`${BATCH_PATH}/generate`, payload);
  return Array.isArray(result.resultList) ? result.resultList : [];
}

export async function updateBatchQty(
  productionBatchId: number,
  payload: ProductionBatchUpdatePayload,
): Promise<ProductionBatchItem> {
  const result = await apiPut<{ item?: ProductionBatchItem | null }>(
    `${BATCH_PATH}/${productionBatchId}`,
    payload,
  );
  if (!result.item) throw new Error('배치수량 수정 응답이 비어 있습니다.');
  return result.item;
}

export async function cancelBatch(productionBatchId: number): Promise<void> {
  await apiDelete(`${BATCH_PATH}/${productionBatchId}`);
}

/** 체크된 포장계획만으로 배합계획·계량계획을 미리 계산한다(저장 없음). */
export async function previewBatches(request: ProductionBatchPreviewRequest): Promise<ProductionBatchPreviewResult> {
  const result = await apiPost<{ item?: ProductionBatchPreviewResult | null }>(`${BATCH_PATH}/preview`, request);
  return result.item ?? { groups: [], materialSummary: [] };
}

export async function listMaterialSummary(
  productionDt?: string, productionDtFrom?: string, productionDtTo?: string,
): Promise<ProductionMaterialSummary[]> {
  const result = await apiGet<{ resultList?: Omit<ProductionMaterialSummary, 'rowId'>[] }>(
    `${BATCH_PATH}/materials${toQuery({ productionDt, productionDtFrom, productionDtTo })}`,
  );
  const rows = Array.isArray(result.resultList) ? result.resultList : [];
  return rows.map((row, index) => ({ ...row, rowId: `${row.category}-${row.sourceNo}-${row.materialId}-${index}` }));
}
