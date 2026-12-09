import { lineOfIndex } from './stripComments.mjs';

// 재고 엔진이 소유한 테이블(STOCK-001 범위).
export const STOCK_TABLES = ['tb_stock_onhand', 'tb_stock_ledger', 'tb_stock_monthly'];

// Mapper XML 의 SQL 문장을 태그(select|insert|update|delete) 단위로 뽑는다.
// 판별은 태그가 아니라 본문 동사로 한다(이 프로젝트는 INSERT ... RETURNING 을 <select> 에 쓴다).
// XML 주석은 공백으로 바꿔 줄 번호를 유지한다.
export function extractStatements(xmlText) {
  const text = xmlText.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ' '));
  const out = [];
  const re = /<(select|insert|update|delete)\b([^>]*)>([\s\S]*?)<\/\1>/g;
  for (const m of text.matchAll(re)) {
    const sql = m[3];
    const idMatch = m[2].match(/\bid\s*=\s*"([^"]*)"/);
    const verbMatch = sql.match(/^\s*(?:<[^>]*>\s*)*(INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+(?:public\.)?([A-Za-z0-9_]+)/i);
    const verbWord = verbMatch ? verbMatch[1].toUpperCase() : null;
    out.push({
      id: idMatch ? idMatch[1] : '',
      // 태그 줄이 아니라 동사가 시작되는 줄을 가리킨다.
      line: lineOfIndex(text, m.index + m[0].indexOf('>') + 1 + (verbMatch ? verbMatch.index + verbMatch[0].indexOf(verbMatch[1]) : 0)),
      sql,
      verb: verbWord ? verbWord.split(/\s+/)[0] : null,
      table: verbMatch ? verbMatch[2].toLowerCase() : null,
    });
  }
  return out;
}

export function isMapperXml(path) {
  return path.endsWith('.xml') && path.includes('/mapper/');
}

// `.../mapper/let/<biz>/<파일>.xml` 의 <biz>. 없으면 null.
export function mapperBizDir(path) {
  const m = path.match(/\/mapper\/let\/(.+)\/[^/]+\.xml$/);
  return m ? m[1] : null;
}

export const ENGINE_BIZ = 'stock/ledger';
