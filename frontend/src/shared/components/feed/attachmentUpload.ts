import { useSyncExternalStore } from 'react';

export type UploadStatus = 'pending' | 'uploading' | 'uploaded' | 'failed';

type UploadState = {
  status: UploadStatus;
  result?: unknown;
  retry?: () => Promise<void>;
};

// 고른 파일(File) 객체마다 상태를 둔다. 화면이 따로 상태를 넘기지 않아도 입력 목록이 따라 바뀐다.
const states = new WeakMap<File, UploadState>();
const listeners = new Set<() => void>();
const PENDING: UploadState = { status: 'pending' };

function setState(file: File, state: UploadState) {
  states.set(file, state);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useUploadState(file?: File): UploadState {
  return useSyncExternalStore(subscribe, () => (file && states.get(file)) || PENDING);
}

export function isUploaded(file?: File): boolean {
  return !!file && states.get(file)?.status === 'uploaded';
}

export function hasFailed(files: File[]): boolean {
  return files.some((file) => states.get(file)?.status === 'failed');
}

/** 이미 올리기를 시도한 파일(완료·실패). 새 글·댓글 저장에 다시 섞지 않는다. */
export function isSettled(file: File): boolean {
  const status = states.get(file)?.status;
  return status === 'uploaded' || status === 'failed';
}

/** 파일 한 건을 올리며 상태를 기록한다. 실패는 그대로 던진다. */
export async function trackUpload<T>(file: File, upload: (file: File) => Promise<T>, retry?: () => Promise<void>): Promise<T> {
  setState(file, { status: 'uploading' });
  try {
    const result = await upload(file);
    setState(file, { status: 'uploaded', result });
    return result;
  } catch (error) {
    setState(file, { status: 'failed', retry });
    throw error;
  }
}

/**
 * 파일을 한 건씩 올린다. 실패해도 나머지는 계속 올리고, 이미 올라간 파일은 다시 올리지 않는다.
 * onRetried 는 배지의 재시도가 성공했을 때 화면 목록에 반영하는 데 쓴다.
 */
export async function uploadEach<T>(
  files: File[],
  upload: (file: File) => Promise<T>,
  onRetried?: (result: T, file: File) => void,
): Promise<{ uploaded: T[]; failed: File[] }> {
  const uploaded: T[] = [];
  const failed: File[] = [];
  for (const file of files) {
    const state = states.get(file);
    if (state?.status === 'uploaded') {
      uploaded.push(state.result as T);
      continue;
    }
    const retry = async () => {
      try {
        onRetried?.(await trackUpload(file, upload, retry), file);
      } catch {
        // 배지가 다시 '실패'로 남는다.
      }
    };
    try {
      uploaded.push(await trackUpload(file, upload, retry));
    } catch {
      failed.push(file);
    }
  }
  return { uploaded, failed };
}
