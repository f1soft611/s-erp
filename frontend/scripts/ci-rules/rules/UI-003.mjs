import { isGlobalMember, isShadowed, lineOfNode, ts, walk } from '../lib/ast.mjs';

export const id = 'UI-003';

const NATIVE_DIALOGS = ['alert', 'confirm', 'prompt'];
// 전역 confirm() 단독 호출은 useCommonConfirmDialog 의 confirm 과 이름이 같아 검사하지 않는다.
const BARE_NATIVE_DIALOGS = ['alert', 'prompt'];

export function check(file) {
  if (!file.ast) return [];
  const hits = [];
  walk(file.ast, (node) => {
    if (!ts.isCallExpression(node)) return;
    const callee = node.expression;
    const bare = ts.isIdentifier(callee) && BARE_NATIVE_DIALOGS.includes(callee.text) && !isShadowed(file, callee.text);
    if (bare || isGlobalMember(callee, NATIVE_DIALOGS)) {
      hits.push({ line: lineOfNode(file, node), message: '브라우저 기본 대화상자 사용 금지' });
    }
  });
  return hits;
}
