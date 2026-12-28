export type PrintAlign = 'left' | 'center' | 'right';
export type PrintField = { label: string; value: string; wide?: boolean };
export type PrintTable = {
  title: string;
  /** wrap: 가운데·오른쪽 칸이라도 긴 값을 줄바꿈한다 */
  columns: { key: string; label: string; align?: PrintAlign; wrap?: boolean }[];
  rows: Record<string, string>[];
  footer?: { label: string; columnKey: string; value: string };
  emptyText?: string;
};
export type PrintSealTone = 'neutral' | 'primary' | 'success' | 'error' | 'warning';
/** 원형 도장. image 가 없으면 label(상태 문구)을 도장 안에 쓴다. seal 이 없는 칸은 도장 자리가 빈다. */
export type PrintSeal = { tone: PrintSealTone; label: string; image?: string };
export type PrintStampCell = { head: string; name: string; seal?: PrintSeal; date: string };
export type PrintStampGroup = { label: string; cells: PrintStampCell[] };

/** 공통 출력 창이 그리는 문서. 업무별 `data/` 순수 함수가 상세 데이터를 이 모양으로 바꾼다. */
export type PrintDocument = {
  title: string;
  documentNo: string;
  subtitle?: string;
  stampGroups: PrintStampGroup[];
  fields: PrintField[];
  /** 본문 앞에 놓는 표 */
  tables: PrintTable[];
  bodyHtml?: string;
  attachments: string[];
  /** 첨부파일 뒤에 놓는 표 */
  appendixTables: PrintTable[];
};
