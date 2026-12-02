export const MATERIAL_IMAGE_MAX_COUNT = 5;
export const MATERIAL_IMAGE_MAX_BYTES = 3 * 1024 * 1024;
export const MATERIAL_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const MATERIAL_IMAGE_MAX_EDGE = 1600;
/** 이 크기를 넘으면 긴 변이 한도 안이어도 다시 압축한다. */
export const MATERIAL_IMAGE_RECOMPRESS_BYTES = 1024 * 1024;

export const MATERIAL_IMAGE_TYPE_ERROR = 'PNG, JPEG, WEBP 형식의 이미지만 등록할 수 있습니다.';
export const MATERIAL_IMAGE_SIZE_ERROR = '이미지는 3MB 이하만 등록할 수 있습니다.';
export const MATERIAL_IMAGE_COUNT_ERROR = '품목당 이미지는 최대 5장까지 등록할 수 있습니다.';

export type MaterialImageMeta = {
  imageId: number;
  materialId: number;
  fileName: string;
  contentType: string;
  fileSize: number;
  sortSeq: number;
};

export type MaterialImageItem = {
  meta: MaterialImageMeta;
  url: string;
};
