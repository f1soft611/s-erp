import { lineOfNode, ts, walk } from '../lib/ast.mjs';

export const id = 'UI-006';

// 자체 세로 스크롤 영역을 가진 CommonDialog 는 disableBodyGutters 와 함께 스크롤 영역에 COMMON_DIALOG_BODY_PADDING 을 적용해야 한다.
// 같은 파일에서 상수를 참조하는지만 본다(하위 컴포넌트에서 적용하면 경고가 나올 수 있어 Warning 으로 운영한다).
export function check(file) {
  if (!file.ast) return [];
  let usesPadding = false;
  const gutters = [];
  walk(file.ast, (node) => {
    if (ts.isIdentifier(node) && node.text === 'COMMON_DIALOG_BODY_PADDING') usesPadding = true;
    if (ts.isJsxAttribute(node) && node.name.getText(file.ast) === 'disableBodyGutters') gutters.push(node);
  });
  if (usesPadding) return [];
  return gutters.map((node) => ({
    line: lineOfNode(file, node),
    message: 'disableBodyGutters 를 쓰면 스크롤 영역에 COMMON_DIALOG_BODY_PADDING(commonDialogLayout.ts)을 적용하세요',
  }));
}
