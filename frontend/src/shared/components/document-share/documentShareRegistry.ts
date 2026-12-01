import type { DocumentShareEntry } from './types';

const entries = new Map<string, DocumentShareEntry<never>>();

/** 문서 종류(`docType`)별 출력 컴포넌트를 등록한다. 새 문서는 여기에 등록만 하면 공유 화면에서 열린다. */
export function registerDocumentShare<T>(docType: string, entry: DocumentShareEntry<T>): void {
  entries.set(docType, entry as unknown as DocumentShareEntry<never>);
}

export function getDocumentShare(docType: string): DocumentShareEntry | undefined {
  return entries.get(docType) as unknown as DocumentShareEntry | undefined;
}
