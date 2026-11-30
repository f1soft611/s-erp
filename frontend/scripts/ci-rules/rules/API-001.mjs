import { isGlobalMember, isShadowed, lineOfNode, moduleReferences, ts, walk } from '../lib/ast.mjs';

export const id = 'API-001';

const MESSAGE = '직접 API 호출 금지';

// options: { allowedDirs: string[] }  (이 경로로 시작하는 파일은 검사하지 않는다)
export function check(file, options) {
  if (!file.ast || (options.allowedDirs ?? []).some((dir) => file.path.startsWith(dir))) return [];
  const hits = [];
  const hit = (node) => hits.push({ line: lineOfNode(file, node), message: MESSAGE });
  walk(file.ast, (node) => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const bareFetch = ts.isIdentifier(callee) && callee.text === 'fetch' && !isShadowed(file, 'fetch');
      if (bareFetch || isGlobalMember(callee, ['fetch'])) hit(node);
    } else if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'XMLHttpRequest') {
      hit(node);
    }
  });
  for (const ref of moduleReferences(file)) {
    if (ref.specifier === 'axios' || ref.specifier.startsWith('axios/')) hit(ref.node);
  }
  return hits.sort((a, b) => a.line - b.line);
}
