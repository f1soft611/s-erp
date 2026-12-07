import {
  stockOpeningImportHeaders,
  type StockOpeningImportRow,
} from '../types/stockOpening.types';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_ROWS = 1000;
const REQUIRED_HEADERS = ['창고코드', '품목코드', '수량'] as const;

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function cellText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function cellDate(value: unknown): string {
  if (value instanceof Date && Number.isFinite(value.getTime())) return value.toISOString().slice(0, 10);
  return typeof value === 'string' ? value.trim() : '';
}

function cellAmount(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return typeof value === 'string' ? value.trim() : '';
}

function rowErrors(row: StockOpeningImportRow): string[] {
  const errors: string[] = [];
  if (!row.warehouseCode || row.warehouseCode.length > 50) errors.push('창고코드는 텍스트로 입력해 주세요(최대 50자).');
  if (row.locationCode.length > 50) errors.push('Location코드는 50자 이하여야 합니다.');
  if (!row.materialCode || row.materialCode.length > 50) errors.push('품목코드는 텍스트로 입력해 주세요(최대 50자).');
  // 소수 자릿수는 정책(계약)이 정하며 서버 검증이 확인한다. 여기서는 0보다 큰 숫자 형식만 확인한다.
  if (!/^[0-9]{1,13}(?:\.[0-9]+)?$/.test(row.openingQty) || !(Number(row.openingQty) > 0)) {
    errors.push('수량은 0보다 큰 숫자로 입력해 주세요.');
  }
  if (row.manufactureDt && !isValidDate(row.manufactureDt)) errors.push('제조일은 YYYY-MM-DD 형식이어야 합니다.');
  if (row.remark.length > 500) errors.push('비고는 500자 이내로 입력해 주세요.');
  return errors;
}

/** 로컬 검증: 행별 필수·형식 오류와 파일 안 (창고·Location·품목·제조일) 중복. */
export function validateStockOpeningImportRows(input: StockOpeningImportRow[]): StockOpeningImportRow[] {
  const rows = input.map((row) => ({ ...row, errors: rowErrors(row) }));
  const seen = new Set<string>();
  for (const row of rows) {
    if (!row.warehouseCode || !row.materialCode) continue;
    const key = [row.warehouseCode, row.locationCode, row.materialCode, row.manufactureDt].join('|').toLowerCase();
    if (seen.has(key)) row.errors.push('파일 내 다른 행과 같은 창고·Location·품목·제조일이 중복되었습니다.');
    else seen.add(key);
  }
  return rows;
}

export async function createStockOpeningTemplateBlob(): Promise<Blob> {
  const ExcelJS = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('기초재고');
  sheet.addRow([...stockOpeningImportHeaders]);
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.columns = [
    { width: 16, style: { numFmt: '@' } }, { width: 16, style: { numFmt: '@' } },
    { width: 18, style: { numFmt: '@' } }, { width: 14 }, { width: 14, style: { numFmt: '@' } }, { width: 30 },
  ];
  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF245A85' } };
  const guide = workbook.addWorksheet('사용 안내');
  [
    ['항목', '입력 안내'],
    ['창고코드 / 품목코드', '코드는 텍스트 형식으로 입력하여 앞자리 0을 보존합니다. 필수입니다.'],
    ['Location코드', 'WMS(Location 관리)를 사용할 때만 입력합니다. 비우면 품목+창고 기본 위치, 기본 위치가 없으면 미지정입니다.'],
    ['수량', '0보다 큰 숫자입니다. 소수 자릿수는 정책 관리의 소수점 정책을 따릅니다.'],
    ['제조일', 'YYYY-MM-DD 또는 Excel 날짜 셀. LOT 관리 품목의 소비기한 계산에 쓰이며 기준일보다 늦을 수 없습니다.'],
    ['비고', '500자 이하.'],
    ['중복', '같은 파일에서 창고·Location·품목·제조일이 같은 행은 둘 이상 입력할 수 없습니다.'],
    ['등록 방식', '검증 오류가 한 행이라도 있으면 그리드에 추가할 수 없습니다. 파일은 10MB 이하, 최대 1,000행입니다.'],
  ].forEach((row) => guide.addRow(row));
  guide.getRow(1).font = { bold: true };
  guide.columns = [{ width: 24 }, { width: 92 }];
  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([new Uint8Array(buffer)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function downloadStockOpeningTemplate(): Promise<void> {
  const blob = await createStockOpeningTemplateBlob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = '기초재고_양식.xlsx';
  anchor.click();
  URL.revokeObjectURL(objectUrl);
}

export async function parseStockOpeningWorkbook(file: File): Promise<StockOpeningImportRow[]> {
  if (!file.name.toLowerCase().endsWith('.xlsx')) throw new Error('.xlsx 파일만 업로드할 수 있습니다.');
  if (file.size > MAX_FILE_BYTES) throw new Error('엑셀 파일은 10 MiB 이하만 업로드할 수 있습니다.');
  if (!file.size) throw new Error('비어 있는 파일은 업로드할 수 없습니다.');

  const ExcelJS = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new Error('엑셀 첫 번째 시트를 확인할 수 없습니다.');

  const headerCells: string[] = [];
  sheet.getRow(1).eachCell({ includeEmpty: true }, (cell, columnNumber) => {
    headerCells[columnNumber - 1] = cellText(cell.value);
  });
  const named = headerCells.filter(Boolean);
  if (new Set(named).size !== named.length) throw new Error('엑셀 헤더에 중복된 항목이 있습니다.');
  const known: readonly string[] = stockOpeningImportHeaders;
  if (REQUIRED_HEADERS.some((header) => !named.includes(header)) || named.some((header) => !known.includes(header))) {
    throw new Error(`엑셀 헤더(${stockOpeningImportHeaders.join(', ')})를 양식과 동일하게 입력해 주세요.`);
  }
  const columnIndex = new Map(headerCells.map((header, index) => [header, index + 1]));
  const rows: StockOpeningImportRow[] = [];
  for (let sourceRowNumber = 2; sourceRowNumber <= sheet.rowCount; sourceRowNumber += 1) {
    const source = sheet.getRow(sourceRowNumber);
    const raw = stockOpeningImportHeaders.map((header) =>
      columnIndex.has(header) ? source.getCell(columnIndex.get(header) as number).value : null);
    if (raw.every((value) => value == null || value === '')) continue;
    const [warehouseCode, locationCode, materialCode, openingQty, manufactureDt, remark] = raw;
    const row: StockOpeningImportRow = {
      sourceRowNumber,
      warehouseCode: cellText(warehouseCode),
      locationCode: cellText(locationCode),
      materialCode: cellText(materialCode),
      openingQty: cellAmount(openingQty),
      manufactureDt: cellDate(manufactureDt),
      remark: cellText(remark),
      errors: [],
    };
    row.errors = rowErrors(row);
    rows.push(row);
  }
  if (!rows.length) throw new Error('엑셀에 검증할 기초재고 행이 없습니다.');
  if (rows.length > MAX_ROWS) throw new Error('엑셀은 한 번에 1,000행까지 등록할 수 있습니다.');
  return validateStockOpeningImportRows(rows);
}
