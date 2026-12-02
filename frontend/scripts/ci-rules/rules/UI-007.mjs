import { lineOfNode, ts, walk } from '../lib/ast.mjs';

export const id = 'UI-007';

const jsxTagName = (node, file) => (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node) ? node.tagName.getText(file.ast) : '');

// 우측 상세 패널(PostDetailPanel)을 렌더링하는 화면은 같은 파일에서 공통 댓글 섹션(OwnerCommentsSection)을 써야 한다.
// 상세 패널이 없는 파일과 options.exemptDirs(전용 댓글 계층을 쓰는 그룹웨어 등)는 검사하지 않는다.
export function check(file, options = {}) {
  if (!file.ast || !file.path.startsWith('src/')) return [];
  if ((options.exemptDirs ?? []).some((dir) => file.path.startsWith(dir))) return [];
  let panel = null;
  let hasComments = false;
  walk(file.ast, (node) => {
    const name = jsxTagName(node, file);
    if (name === 'PostDetailPanel' && !panel) panel = node;
    if (name === 'OwnerCommentsSection') hasComments = true;
  });
  if (!panel || hasComments) return [];
  return [{ line: lineOfNode(file, panel), message: '우측 상세 패널(PostDetailPanel)에는 공통 댓글 섹션(OwnerCommentsSection)을 넣어야 합니다' }];
}
