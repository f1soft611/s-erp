import { extractStatements, isMapperXml, mapperBizDir, STOCK_TABLES, isEngineBiz } from '../lib/stockSql.mjs';

export const id = 'STOCK-002';

// 창고+LOT 컬럼을 쓰는 문장은 재고를 움직일 수 있는 후보다.
// 같은 업무 서비스의 post/reverse 호출 여부만 확인하며 실행 경로는 검증하지 않는다.
export function check(file, options, ctx) {
  if (!isMapperXml(file.path)) return [];
  const biz = mapperBizDir(file.path);
  if (!biz || isEngineBiz(biz)) return [];
  const linked = ctx?.stockLinkedBizDirs ?? new Set();
  return extractStatements(file.text, ctx?.stockMapperFiles)
    .filter((s) => s.uncertain || (!linked.has(biz) && s.verb && !STOCK_TABLES.includes(s.table)
      && /\bwarehouse_id\b/i.test(s.sql) && /\b(lot_id|lot_no)\b/i.test(s.sql)))
    .map((s) => ({
      line: s.line,
      message: s.uncertain ? 'SQL을 분석할 수 없습니다: Mapper 문장을 확인하거나 사유를 등록하세요' : '재고 이동 가능 쓰기(창고+LOT 컬럼)인데 같은 업무의 service에서 StockLedgerService를 호출하지 않습니다: 연계하거나 exceptions.json에 면제 사유를 등록하세요',
    }));
}
