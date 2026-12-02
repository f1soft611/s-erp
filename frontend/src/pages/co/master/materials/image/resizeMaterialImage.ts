import {
  MATERIAL_IMAGE_MAX_BYTES,
  MATERIAL_IMAGE_MAX_EDGE,
  MATERIAL_IMAGE_RECOMPRESS_BYTES,
  MATERIAL_IMAGE_SIZE_ERROR,
  MATERIAL_IMAGE_TYPE_ERROR,
  MATERIAL_IMAGE_TYPES,
} from './materialImage';

type Prepared = { blob: Blob; fileName: string };

function isAllowedType(type: string): boolean {
  return (MATERIAL_IMAGE_TYPES as readonly string[]).includes(type);
}

function webpName(name: string): string {
  const base = name.replace(/\.[^./\\]+$/, '') || 'image';
  return `${base}.webp`;
}

async function readBitmap(file: File): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; close: () => void }> {
  const bitmap = await createImageBitmap(file);
  return {
    width: bitmap.width,
    height: bitmap.height,
    draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
    close: () => bitmap.close?.(),
  };
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
}

/**
 * 올리기 전에 형식·크기를 서버와 같은 기준으로 검사하고, 크면 줄여서 WEBP로 다시 인코딩한다.
 * 변환이 실패하거나 결과가 더 크면 원본을 그대로 쓴다(그래도 3MB 한도는 적용).
 */
export async function prepareMaterialImage(file: File): Promise<Prepared> {
  if (!isAllowedType(file.type)) throw new Error(MATERIAL_IMAGE_TYPE_ERROR);
  const original: Prepared = { blob: file, fileName: file.name };
  const finish = (prepared: Prepared): Prepared => {
    if (prepared.blob.size > MATERIAL_IMAGE_MAX_BYTES) throw new Error(MATERIAL_IMAGE_SIZE_ERROR);
    return prepared;
  };
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return finish(original);
  let source: Awaited<ReturnType<typeof readBitmap>> | null = null;
  try {
    source = await readBitmap(file);
    const longEdge = Math.max(source.width, source.height);
    if (longEdge <= MATERIAL_IMAGE_MAX_EDGE && file.size <= MATERIAL_IMAGE_RECOMPRESS_BYTES) return finish(original);
    const scale = Math.min(1, MATERIAL_IMAGE_MAX_EDGE / longEdge);
    const width = Math.max(1, Math.round(source.width * scale));
    const height = Math.max(1, Math.round(source.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return finish(original);
    source.draw(context, width, height);
    const blob = await toBlob(canvas);
    if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) return finish(original);
    return finish({ blob, fileName: webpName(file.name) });
  } catch (cause) {
    if (cause instanceof Error && cause.message === MATERIAL_IMAGE_SIZE_ERROR) throw cause;
    return finish(original);
  } finally {
    source?.close();
  }
}
