import { lineOfNode, ts, walk } from '../lib/ast.mjs';

export const id = 'UI-008';

const jsxTagName = (node, file) => (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node) ? node.tagName.getText(file.ast) : '');

// docType 속성이 문자열 리터럴(docType="X", docType={'X'})이면 값을, 표현식이면 null 을 돌려준다.
function literalDocType(node) {
  const attr = node.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.text === 'docType');
  const init = attr?.initializer;
  if (!init) return null;
  if (ts.isStringLiteral(init)) return init.text;
  const expr = ts.isJsxExpression(init) ? init.expression : null;
  if (expr && (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr))) return expr.text;
  return null;
}

// 우측 상세 패널(PostDetailPanel)을 렌더링하는 파일은 ChangeHistoryPanel 을 docType 리터럴로 연결해야 하고,
// 그 값은 백엔드 ChangeDoc 상수이며 다른 Java 파일에서 ChangeDoc.<이름>으로 참조(이력 기록)되어야 한다.
// options.exemptDirs(전용 이력 계층을 쓰는 그룹웨어 등)는 검사하지 않는다.
export function check(file, options = {}, ctx = {}) {
  if (!file.ast || !file.path.startsWith('src/')) return [];
  if ((options.exemptDirs ?? []).some((dir) => file.path.startsWith(dir))) return [];
  const names = ctx.changeDocNames ?? new Set();
  const referenced = ctx.changeDocReferenced ?? new Set();
  let panel = null;
  let valid = false;
  walk(file.ast, (node) => {
    const name = jsxTagName(node, file);
    if (name === 'PostDetailPanel' && !panel) panel = node;
    if (name === 'ChangeHistoryPanel') {
      const docType = literalDocType(node);
      if (docType !== null && names.has(docType) && referenced.has(docType)) valid = true;
    }
  });
  if (!panel || valid) return [];
  return [{ line: lineOfNode(file, panel), message: '우측 상세 패널(PostDetailPanel)에는 변경 이력(ChangeHistoryPanel, docType은 ChangeDoc 등록 값)을 연결하고 백엔드에서 이력을 기록해야 합니다' }];
}
