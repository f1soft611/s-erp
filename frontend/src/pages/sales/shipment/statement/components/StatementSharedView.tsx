import { createPortal } from 'react-dom';
import type { StatementSharePayload } from '../data/statementSharePayload';
import { PrintSheet } from './StatementPrint';
import './statement-print.css';

/** 공개 공유 화면용 거래명세표. 로그인·정책 조회 없이 스냅샷의 규칙으로 미리보기와 인쇄용 호스트를 그린다. */
export function StatementSharedView({ payload }: { payload: StatementSharePayload }) {
  return <>
    <div className="statement-print-preview statement-print-shared-preview"><PrintSheet item={payload.item} {...payload.rules} /></div>
    {createPortal(<div className="statement-print-host"><PrintSheet item={payload.item} {...payload.rules} /></div>, document.body)}
  </>;
}
