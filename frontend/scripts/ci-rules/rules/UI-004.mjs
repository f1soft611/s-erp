import { lineOfNode, ts, walk } from '../lib/ast.mjs';

export const id = 'UI-004';

// 색상은 src/theme 의 토큰(theme.palette)으로 쓰고 #hex 를 직접 쓰지 않는다. (팀 확정 2026-11-30)
// 6·8자리 hex 는 문자열 어디서든, 3·4자리 hex 는 문자열 전체가 색일 때만 본다('issue #123' 같은 문구 오탐 방지).
const LONG_HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6})(?![0-9a-zA-Z])/;
const SHORT_HEX = /^\s*#(?:[0-9a-fA-F]{3,4})\s*$/;

export function check(file) {
  if (!file.ast || !file.path.startsWith('src/') || file.path.startsWith('src/theme/')) return [];
  const hits = [];
  walk(file.ast, (node) => {
    const isText = ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node);
    if (isText && (LONG_HEX.test(node.text) || SHORT_HEX.test(node.text))) {
      hits.push({ line: lineOfNode(file, node), message: '#hex 색상 직접 사용: theme.palette 토큰을 사용하세요(없으면 src/theme 에 토큰을 추가)' });
    }
  });
  return hits;
}
