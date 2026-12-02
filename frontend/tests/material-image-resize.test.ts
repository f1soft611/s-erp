import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MATERIAL_IMAGE_MAX_BYTES,
  MATERIAL_IMAGE_SIZE_ERROR,
  MATERIAL_IMAGE_TYPE_ERROR,
} from '../src/pages/co/master/materials/image/materialImage';
import { prepareMaterialImage } from '../src/pages/co/master/materials/image/resizeMaterialImage';

const file = (size: number, type = 'image/png', name = 'a.png') => {
  const value = new File([new Uint8Array(size)], name, { type });
  return value;
};

function mockCanvas(blobFactory: () => Blob | null) {
  const draw = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: draw } as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => callback(blobFactory()));
  return draw;
}

function mockBitmap(width: number, height: number) {
  const close = vi.fn();
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width, height, close })));
  return close;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('prepareMaterialImage', () => {
  it('rejects types other than PNG, JPEG and WEBP', async () => {
    await expect(prepareMaterialImage(file(10, 'image/gif', 'a.gif'))).rejects.toThrow(MATERIAL_IMAGE_TYPE_ERROR);
    await expect(prepareMaterialImage(file(10, 'application/pdf', 'a.pdf'))).rejects.toThrow(MATERIAL_IMAGE_TYPE_ERROR);
  });

  it('passes a small image through unchanged', async () => {
    const original = file(1000);
    const close = mockBitmap(800, 600);
    const result = await prepareMaterialImage(original);
    expect(result.blob).toBe(original);
    expect(result.fileName).toBe('a.png');
    expect(close).toHaveBeenCalled();
  });

  it('rejects an image over 3MB that cannot be shrunk', async () => {
    await expect(prepareMaterialImage(file(MATERIAL_IMAGE_MAX_BYTES + 1))).rejects.toThrow(MATERIAL_IMAGE_SIZE_ERROR);
  });

  it('shrinks a large image to at most 1600px on the long edge and re-encodes it as WEBP', async () => {
    const draw = mockCanvas(() => new Blob([new Uint8Array(500)], { type: 'image/webp' }));
    mockBitmap(4000, 2000);
    let canvasSize = { width: 0, height: 0 };
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function toBlob(this: HTMLCanvasElement, callback) {
      canvasSize = { width: this.width, height: this.height };
      callback(new Blob([new Uint8Array(500)], { type: 'image/webp' }));
    });
    const result = await prepareMaterialImage(file(2 * 1024 * 1024, 'image/jpeg', 'photo.JPG'));
    expect(canvasSize).toEqual({ width: 1600, height: 800 });
    expect(draw).toHaveBeenCalled();
    expect(result.blob.type).toBe('image/webp');
    expect(result.fileName).toBe('photo.webp');
  });

  it('accepts an over-3MB original once it is shrunk under the limit', async () => {
    mockCanvas(() => new Blob([new Uint8Array(900)], { type: 'image/webp' }));
    mockBitmap(5000, 5000);
    const result = await prepareMaterialImage(file(MATERIAL_IMAGE_MAX_BYTES + 10));
    expect(result.blob.size).toBe(900);
  });

  it('keeps the original when the re-encoded result is not smaller', async () => {
    const original = file(1.5 * 1024 * 1024);
    mockCanvas(() => new Blob([new Uint8Array(2 * 1024 * 1024)], { type: 'image/webp' }));
    mockBitmap(2000, 1000);
    const result = await prepareMaterialImage(original);
    expect(result.blob).toBe(original);
  });

  it('falls back to the original when decoding or encoding fails', async () => {
    const original = file(1.5 * 1024 * 1024);
    vi.stubGlobal('createImageBitmap', vi.fn(async () => { throw new Error('decode'); }));
    expect((await prepareMaterialImage(original)).blob).toBe(original);
    mockCanvas(() => null);
    mockBitmap(3000, 3000);
    expect((await prepareMaterialImage(original)).blob).toBe(original);
  });
});
