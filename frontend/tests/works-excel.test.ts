import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { createWorksTemplate, readWorksWorkbook } from '../src/pages/groupware/community/works/data/worksExcel';

const column = (columnId: number, name: string, type: 'TEXT' | 'NUMBER' | 'DATE' | 'SELECT' | 'USER', extra = {}) => ({
  columnId, name, type, required: false, bulkEdit: false, options: [], autoFromColumnId: null, ...extra,
});
const columns = [
  column(1, '내용', 'TEXT'), column(2, '담당자', 'USER'), column(3, '금액', 'NUMBER'), column(4, '일자', 'DATE'),
  column(5, '구분', 'SELECT', { options: [{ id: 'a', name: '정비' }] }),
];

describe('works excel', () => {
  it('reads a filled template back without the system columns', async () => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await (await createWorksTemplate(columns)).arrayBuffer());
    const sheet = workbook.worksheets[0];
    sheet.getRow(1).getCell(6).value = '작성자';
    sheet.addRow(['=1+1', '김담당', 1500, '2026-12-30', '정비', '작성']);
    const buffer = await workbook.xlsx.writeBuffer();
    const rows = await readWorksWorkbook(new File([new Uint8Array(buffer)], '대장.xlsx'));
    expect(rows).toEqual([{ rowNumber: 2, values: { 내용: '=1+1', 담당자: '김담당', 금액: '1500', 일자: '2026-12-30', 구분: '정비' } }]);
  });

  it('gives an empty template that has nothing to register', async () => {
    const blob = await createWorksTemplate(columns);
    await expect(readWorksWorkbook(new File([blob], '양식.xlsx'))).rejects.toThrow('등록할 행이 없습니다.');
  });

  it('accepts only xlsx files', async () => {
    await expect(readWorksWorkbook(new File(['a'], 'a.csv'))).rejects.toThrow('.xlsx');
  });
});
