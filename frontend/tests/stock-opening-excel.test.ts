import { describe, expect, it } from 'vitest';
import {
  createStockOpeningTemplateBlob,
  parseStockOpeningWorkbook,
  validateStockOpeningImportRows,
} from '../src/pages/materials/stock/opening/create/services/stockOpeningExcel.service';
import type { StockOpeningImportRow } from '../src/pages/materials/stock/opening/create/types/stockOpening.types';

const headers = ['창고코드', 'Location코드', '품목코드', '수량', '제조일', '비고'];

async function workbookFile(rows: unknown[][], name = 'opening.xlsx'): Promise<File> {
  const ExcelJS = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('기초재고');
  rows.forEach((row) => sheet.addRow(row));
  const buffer = await workbook.xlsx.writeBuffer();
  return new File([new Uint8Array(buffer)], name, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function importRow(overrides: Partial<StockOpeningImportRow> = {}): StockOpeningImportRow {
  return {
    sourceRowNumber: 2, warehouseCode: 'W01', locationCode: '', materialCode: '000101', openingQty: '10',
    manufactureDt: '', remark: '', errors: [], ...overrides,
  };
}

describe('기초재고 엑셀 양식·파싱', () => {
  it('양식은 문서화된 6개 헤더와 사용 안내 시트를 가진다', async () => {
    const blob = await createStockOpeningTemplateBlob();
    const ExcelJS = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await blob.arrayBuffer());
    expect(workbook.worksheets[0].getRow(1).values.slice(1)).toEqual(headers);
    expect(workbook.worksheets.some((sheet) => sheet.name === '사용 안내')).toBe(true);
  }, 20000);

  it('앞자리 0 코드와 원본 행 번호를 보존하고 날짜 셀을 YYYY-MM-DD로 바꾼다', async () => {
    const file = await workbookFile([
      headers,
      ['W01', 'A-01', '000101', 12.5, new Date('2026-10-01'), '비고1'],
      ['W02', null, '000102', '3', '2026-09-30', null],
    ]);
    const parsed = await parseStockOpeningWorkbook(file);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({
      sourceRowNumber: 2, warehouseCode: 'W01', locationCode: 'A-01', materialCode: '000101', openingQty: '12.5',
      manufactureDt: '2026-10-01', remark: '비고1', errors: [],
    });
    expect(parsed[1]).toMatchObject({ sourceRowNumber: 3, locationCode: '', openingQty: '3', manufactureDt: '2026-09-30', errors: [] });
  }, 20000);

  it('헤더 이름으로 열 순서를 맞춘다', async () => {
    const file = await workbookFile([['품목코드', '수량', '창고코드'], ['000101', 5, 'W01']]);
    const parsed = await parseStockOpeningWorkbook(file);
    expect(parsed[0]).toMatchObject({ warehouseCode: 'W01', materialCode: '000101', openingQty: '5', errors: [] });
  }, 20000);

  it('파일 단위 오류: 확장자, 헤더, 빈 시트, 1,000행 초과', async () => {
    await expect(parseStockOpeningWorkbook(new File(['x'], 'a.csv'))).rejects.toThrow('.xlsx 파일만');
    await expect(parseStockOpeningWorkbook(await workbookFile([['창고코드', '수량'], ['W01', 1]]))).rejects.toThrow('엑셀 헤더');
    await expect(parseStockOpeningWorkbook(await workbookFile([[...headers, '모르는열'], ['W01', null, '1', 1, null, null, null]])))
      .rejects.toThrow('엑셀 헤더');
    await expect(parseStockOpeningWorkbook(await workbookFile([headers]))).rejects.toThrow('검증할 기초재고 행이 없습니다');
    const many = [headers, ...Array.from({ length: 1001 }, (_, index) => ['W01', null, `M${index}`, 1, null, null])];
    await expect(parseStockOpeningWorkbook(await workbookFile(many))).rejects.toThrow('1,000행까지');
  }, 30000);

  it('행 오류: 필수·수량·제조일·비고 길이', () => {
    const [empty, badQty, zeroQty, badDate, longRemark] = validateStockOpeningImportRows([
      importRow({ sourceRowNumber: 2, warehouseCode: '', materialCode: '' }),
      importRow({ sourceRowNumber: 3, materialCode: 'A', openingQty: 'abc' }),
      importRow({ sourceRowNumber: 4, materialCode: 'B', openingQty: '0' }),
      importRow({ sourceRowNumber: 5, materialCode: 'C', manufactureDt: '2026-02-30' }),
      importRow({ sourceRowNumber: 6, materialCode: 'D', remark: 'x'.repeat(501) }),
    ]);
    expect(empty.errors.join(' ')).toContain('창고코드');
    expect(empty.errors.join(' ')).toContain('품목코드');
    expect(badQty.errors.join(' ')).toContain('수량은 0보다 큰 숫자');
    expect(zeroQty.errors.join(' ')).toContain('수량은 0보다 큰 숫자');
    expect(badDate.errors.join(' ')).toContain('제조일은 YYYY-MM-DD');
    expect(longRemark.errors.join(' ')).toContain('비고는 500자');
  });

  it('파일 안 (창고·Location·품목·제조일) 중복을 대소문자 구분 없이 막는다', () => {
    const rows = validateStockOpeningImportRows([
      importRow({ sourceRowNumber: 2 }),
      importRow({ sourceRowNumber: 3, warehouseCode: 'w01' }),
      importRow({ sourceRowNumber: 4, manufactureDt: '2026-10-01' }),
    ]);
    expect(rows[0].errors).toEqual([]);
    expect(rows[1].errors.join(' ')).toContain('중복');
    expect(rows[2].errors).toEqual([]);
  });
});
