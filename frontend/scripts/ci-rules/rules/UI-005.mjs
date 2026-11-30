import { lineOfNode, ts, walk } from '../lib/ast.mjs';

export const id = 'UI-005';

const REPLACEMENTS = {
  Snackbar: '공통 알림 useNotification()',
  CircularProgress: '공통 로딩 AppLoadingSpinner',
};

// 화면(pages)에서 공통 알림·로딩 대신 MUI 컴포넌트를 직접 렌더링하는지 검사한다.
export function check(file) {
  if (!file.ast || !file.path.startsWith('src/pages/')) return [];
  const hits = [];
  walk(file.ast, (node) => {
    if (!ts.isJsxOpeningElement(node) && !ts.isJsxSelfClosingElement(node)) return;
    const name = node.tagName.getText(file.ast);
    if (REPLACEMENTS[name]) hits.push({ line: lineOfNode(file, node), message: `${name} 직접 사용: ${REPLACEMENTS[name]}를 사용하세요` });
  });
  return hits;
}
