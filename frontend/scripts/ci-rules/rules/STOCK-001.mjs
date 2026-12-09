import { extractStatements, isMapperXml, mapperBizDir, STOCK_TABLES, isEngineBiz } from '../lib/stockSql.mjs';

export const id = 'STOCK-001';

// 재고 테이블(현재고·수불부·월마감)은 재고 엔진(mapper/let/stock/ledger)만 쓴다.
export function check(file, options, ctx) {
  if (!isMapperXml(file.path)) return [];
  if (isEngineBiz(mapperBizDir(file.path))) return [];
  return extractStatements(file.text, ctx?.stockMapperFiles)
    .filter((s) => s.uncertain || (s.verb && STOCK_TABLES.includes(s.table)))
    .map((s) => ({
      line: s.line,
      message: s.uncertain ? 'SQL을 분석할 수 없습니다: Mapper 문장을 확인하거나 사유를 등록하세요' : `재고 테이블(${s.table}) 직접 쓰기 금지: StockLedgerService를 통해 기록하세요`,
    }));
}
