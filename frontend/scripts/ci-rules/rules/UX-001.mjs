import { lineOfNode, ts, walk } from '../lib/ast.mjs';

export const id = 'UX-001';

// 서버 연결 실패 화면(PageLoadBoundary)은 첫 조회에만 쓰고, 조회 성공 뒤의 연결 실패는
// 상단 메시지 영역에 표시한다. 연결 실패라서 메시지 저장을 건너뛰면 재조회 실패가 보이지 않는다.
function isNotNetworkError(expression) {
  let node = expression;
  while (ts.isParenthesizedExpression(node)) node = node.expression;
  return (
    ts.isPrefixUnaryExpression(node) &&
    node.operator === ts.SyntaxKind.ExclamationToken &&
    ts.isCallExpression(node.operand) &&
    ts.isIdentifier(node.operand.expression) &&
    node.operand.expression.text === 'isApiNetworkError'
  );
}

// setXxx(...) 형태의 상태 저장 호출인지.
function isSetterStatement(statement) {
  return (
    ts.isExpressionStatement(statement) &&
    ts.isCallExpression(statement.expression) &&
    ts.isIdentifier(statement.expression.expression) &&
    /^set[A-Z]/.test(statement.expression.expression.text)
  );
}

export function check(file) {
  if (!file.ast || !file.path.startsWith('src/pages/')) return [];
  const hits = [];
  walk(file.ast, (node) => {
    if (!ts.isIfStatement(node) || !isNotNetworkError(node.expression)) return;
    const statementsOf = (s) => (ts.isBlock(s) ? s.statements : [s]);
    // else 분기에서도 메시지를 저장하면 연결 실패 때도 메시지가 남으므로 건너뛰는 것이 아니다.
    if (node.elseStatement && statementsOf(node.elseStatement).some(isSetterStatement)) return;
    if (statementsOf(node.thenStatement).some(isSetterStatement)) {
      hits.push({ line: lineOfNode(file, node), message: '서버 연결 실패라고 메시지 저장을 건너뛰지 마세요' });
    }
  });
  return hits;
}
