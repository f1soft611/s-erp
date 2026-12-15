/** 상세 패널 상단 부제. 문서작성 상세와 같은 `문서번호: …` 형식이며, 번호가 없으면 표시하지 않는다. */
export function formatDocumentNoSubtitle(docNo: string | null | undefined): string | undefined {
  const value = docNo?.trim();
  return value ? `문서번호: ${value}` : undefined;
}
