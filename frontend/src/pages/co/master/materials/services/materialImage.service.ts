import { apiDelete, apiGet, apiGetBlob, apiPostFormData } from '../../../../../shared/services/apiClient';
import type { MaterialImageMeta } from '../image/materialImage';

const base = (materialId: number) => `/api/v1/co/master/materials/${materialId}/images`;

function toMeta(value: unknown): MaterialImageMeta {
  const source = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const imageId = Number(source.imageId);
  const materialId = Number(source.materialId);
  if (!Number.isSafeInteger(imageId) || imageId <= 0 || !Number.isSafeInteger(materialId) || materialId <= 0) {
    throw new Error('품목 이미지 응답 형식을 확인해 주세요.');
  }
  return {
    imageId,
    materialId,
    fileName: typeof source.fileName === 'string' ? source.fileName : '',
    contentType: typeof source.contentType === 'string' ? source.contentType : '',
    fileSize: Number(source.fileSize) || 0,
    sortSeq: Number(source.sortSeq) || 0,
  };
}

export async function fetchMaterialImages(materialId: number): Promise<MaterialImageMeta[]> {
  const result = await apiGet<{ resultList?: unknown }>(base(materialId));
  if (!Array.isArray(result.resultList)) throw new Error('품목 이미지 응답 형식을 확인해 주세요.');
  return result.resultList.map(toMeta);
}

export function fetchMaterialImageBlob(materialId: number, imageId: number): Promise<Blob> {
  return apiGetBlob(`${base(materialId)}/${imageId}/content`);
}

export async function uploadMaterialImage(materialId: number, file: File | Blob, fileName?: string): Promise<MaterialImageMeta> {
  const form = new FormData();
  if (fileName) form.append('file', file, fileName);
  else form.append('file', file);
  const result = await apiPostFormData<{ item?: unknown }>(base(materialId), form);
  return toMeta(result.item);
}

export async function deleteMaterialImage(materialId: number, imageId: number): Promise<void> {
  await apiDelete<unknown>(`${base(materialId)}/${imageId}`);
}
