import { extractStatements, isMapperXml, mapperBizDir, STOCK_TABLES, ENGINE_BIZ } from '../lib/stockSql.mjs';

export const id = 'STOCK-002';

// 창고+LOT 컬럼을 쓰는 INSERT/UPDATE/DELETE 는 재고를 움직일 수 있는 후보다.
// 같은 업무 폴더의 service 가 StockLedgerService 를 참조하지 않으면 연계 누락으로 본다.
export function check(file, options, ctx) {
  if (!isMapperXml(file.path)) return [];
  const biz = mapperBizDir(file.path);
  if (!biz || biz.startsWith(ENGINE_BIZ)) return [];
  const linked = ctx?.stockLinkedBizDirs ?? new Set();
  if (linked.has(biz)) return [];
  return extractStatements(file.text)
    .filter((s) => s.verb && !STOCK_TABLES.includes(s.table))
    .filter((s) => /\bwarehouse_id\b/i.test(s.sql) && /\b(lot_id|lot_no)\b/i.test(s.sql))
    .map((s) => ({
      line: s.line,
      message: '재고 이동 가능 쓰기(창고+LOT 컬럼)인데 같은 업무의 service에서 StockLedgerService를 호출하지 않습니다: 연계하거나 exceptions.json에 면제 사유를 등록하세요',
    }));
}
