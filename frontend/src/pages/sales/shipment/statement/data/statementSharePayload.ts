import type { StatementItem } from '../types/salesStatement.types';
import type { StatementPrintRules } from './statementPrint';

export const STATEMENT_SHARE_DOC_TYPE = 'SALES_STATEMENT';

/** 공개 화면이 받는 거래명세서 스냅샷. 서버가 원본에서 만들고 소수점 규칙은 화면이 보낸 옵션을 검증해 담는다. */
export type StatementSharePayload = { item: StatementItem; rules: StatementPrintRules };

/** 공유 요청에 담는 표시 옵션. 거래명세서 내용은 보내지 않는다. */
export function buildStatementShareOptions(rules: StatementPrintRules): { rules: StatementPrintRules } {
  return { rules };
}
