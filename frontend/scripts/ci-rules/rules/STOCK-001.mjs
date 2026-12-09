import { extractStatements, isMapperXml, mapperBizDir, STOCK_TABLES, ENGINE_BIZ } from '../lib/stockSql.mjs';

export const id = 'STOCK-001';

// 재고 테이블(현재고·수불부·월마감)은 재고 엔진(mapper/let/stock/ledger)만 쓴다.
export function check(file) {
  if (!isMapperXml(file.path)) return [];
  if ((mapperBizDir(file.path) ?? '').startsWith(ENGINE_BIZ)) return [];
  return extractStatements(file.text)
    .filter((s) => s.verb && STOCK_TABLES.includes(s.table))
    .map((s) => ({
      line: s.line,
      message: `재고 테이블(${s.table}) 직접 쓰기 금지: StockLedgerService를 통해 기록하세요`,
    }));
}
