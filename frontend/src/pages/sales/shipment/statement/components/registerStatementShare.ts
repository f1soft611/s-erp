import { registerDocumentShare } from '../../../../../shared/components/document-share/documentShareRegistry';
import { STATEMENT_SHARE_DOC_TYPE, type StatementSharePayload } from '../data/statementSharePayload';
import { StatementSharedView } from './StatementSharedView';

registerDocumentShare<StatementSharePayload>(STATEMENT_SHARE_DOC_TYPE, {
  label: '거래명세서',
  Renderer: StatementSharedView,
  printBodyClass: 'statement-printing',
});
