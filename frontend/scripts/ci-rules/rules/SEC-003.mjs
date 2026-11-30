import { lineOfNode, ts, walk } from '../lib/ast.mjs';

export const id = 'SEC-003';

const HTML_SINKS = ['innerHTML', 'outerHTML'];

export function check(file) {
  if (!file.ast) return [];
  const hits = [];
  const hit = (node, what) => hits.push({ line: lineOfNode(file, node), message: `${what} 사용: 입력 정제 여부를 검토하세요` });
  walk(file.ast, (node) => {
    if (ts.isJsxAttribute(node) && node.name.getText(file.ast) === 'dangerouslySetInnerHTML') {
      hit(node, 'dangerouslySetInnerHTML');
    } else if (ts.isCallExpression(node)) {
      const callee = node.expression;
      if (ts.isIdentifier(callee) && callee.text === 'eval') hit(node, 'eval');
      if (ts.isPropertyAccessExpression(callee) && callee.name.text === 'write' && ts.isIdentifier(callee.expression) && callee.expression.text === 'document') {
        hit(node, 'document.write');
      }
    } else if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'Function') {
      hit(node, 'new Function');
    } else if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isPropertyAccessExpression(node.left) &&
      HTML_SINKS.includes(node.left.name.text)
    ) {
      hit(node, node.left.name.text);
    }
  });
  return hits;
}
