import { lineOfNode, ts, walk } from '../lib/ast.mjs';

export const id = 'SEC-002';

const CONSOLE_METHODS = ['log', 'info', 'debug', 'warn', 'error', 'trace'];
const SENSITIVE_IDENTIFIER = /(password|passwd|pwd|secret|token|authorization|apikey|jwt)/i;

// console 인자에 쓰인 식별자(문자열 제외)가 민감 값 이름인지 검사한다.
export function check(file) {
  if (!file.ast) return [];
  const hits = [];
  walk(file.ast, (node) => {
    if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return;
    const { expression, name } = node.expression;
    if (!ts.isIdentifier(expression) || expression.text !== 'console' || !CONSOLE_METHODS.includes(name.text)) return;
    let found = null;
    for (const arg of node.arguments) {
      walk(arg, (child) => {
        if (!found && ts.isIdentifier(child) && SENSITIVE_IDENTIFIER.test(child.text)) found = child.text;
      });
    }
    if (found) hits.push({ line: lineOfNode(file, node), message: `민감 정보로 보이는 ${found} 를 로그에 출력합니다` });
  });
  return hits;
}
