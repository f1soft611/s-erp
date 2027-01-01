import type { WorksColumn, WorksImportRow } from '../types/works.types';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_ROWS = 500;
/** 서버가 채우는 기본 컬럼. 내려받은 파일을 다시 올리면 건너뛴다. */
// 예전에 내보낸 파일의 머리말도 가져올 때 건너뛴다.
const SYSTEM_HEADERS = ['등록자', '등록일시', '작성자', '작성일시'];

const GUIDE: Record<WorksColumn['type'], string> = {
  TEXT: '글자 (1000자 이하)',
  PROGRESS: '0~100 숫자',
  NUMBER: '숫자',
  DATE: 'YYYY-MM-DD 또는 날짜 셀',
  SELECT: '선택 항목 이름',
  USER: '사번 또는 이름(이름이 같은 사람이 있으면 사번)',
  DEPARTMENT: '부서명. 비우면 담당자의 부서를 채웁니다(자동 입력 컬럼).',
};

/** 올리기 양식. 데이터 내려받기는 그리드 공통 내보내기(exportGridRowsToExcel)를 쓴다. */
export async function createWorksTemplate(columns: WorksColumn[]): Promise<Blob> {
  const ExcelJS = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('업무 표');
  sheet.addRow(columns.map((column) => column.name));
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.columns.forEach((column, index) => {
    column.width = 18;
    // 사번·날짜 앞자리가 바뀌지 않도록 글자 형식으로 둔다.
    if (columns[index] && columns[index].type !== 'NUMBER' && columns[index].type !== 'PROGRESS') column.numFmt = '@';
  });
  sheet.getRow(1).font = { bold: true };
  const guide = workbook.addWorksheet('사용 안내');
  guide.addRow(['컬럼', '필수', '입력 방법']);
  columns.forEach((column) => guide.addRow([
    column.name,
    column.required ? '필수' : '',
    column.type === 'SELECT' ? `${GUIDE.SELECT}: ${column.options.map((option) => option.name).join(', ')}` : GUIDE[column.type],
  ]));
  guide.getRow(1).font = { bold: true };
  guide.columns = [{ width: 20 }, { width: 8 }, { width: 70 }];
  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([new Uint8Array(buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

export async function downloadWorksTemplate(name: string, columns: WorksColumn[]): Promise<void> {
  const url = URL.createObjectURL(await createWorksTemplate(columns));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${name.replace(/[\\/:*?"<>|]/g, '_')}_양식.xlsx`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function text(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'object') {
    const cell = value as { richText?: { text: string }[]; result?: unknown; text?: unknown };
    if (cell.richText) return cell.richText.map((part) => part.text).join('').trim();
    return text(cell.result ?? cell.text);
  }
  return String(value).trim();
}

export async function readWorksWorkbook(file: File): Promise<WorksImportRow[]> {
  if (!file.name.toLowerCase().endsWith('.xlsx')) throw new Error('.xlsx 파일만 올릴 수 있습니다.');
  if (file.size > MAX_FILE_BYTES) throw new Error('엑셀 파일은 10 MiB 이하만 올릴 수 있습니다.');
  const ExcelJS = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new Error('엑셀 첫 번째 시트를 확인할 수 없습니다.');
  const headers: { index: number; name: string }[] = [];
  sheet.getRow(1).eachCell((cell, index) => {
    const name = text(cell.value);
    if (name && !SYSTEM_HEADERS.includes(name)) headers.push({ index, name });
  });
  if (new Set(headers.map((header) => header.name)).size !== headers.length) {
    throw new Error('엑셀 제목 줄에 같은 이름이 있습니다.');
  }
  const rows: WorksImportRow[] = [];
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const source = sheet.getRow(rowNumber);
    const values = Object.fromEntries(headers.map((header) => [header.name, text(source.getCell(header.index).value)]));
    if (Object.values(values).some(Boolean)) rows.push({ rowNumber, values });
  }
  if (!rows.length) throw new Error('엑셀에 등록할 행이 없습니다.');
  if (rows.length > MAX_ROWS) throw new Error('한 번에 500행까지 올릴 수 있습니다.');
  return rows;
}
