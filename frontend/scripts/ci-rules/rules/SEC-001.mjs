import { lineOfNode, ts, walk } from '../lib/ast.mjs';

export const id = 'SEC-001';

// 이름이 비밀 값처럼 보이는 상수에 영문·숫자가 섞인 긴 값(공백 없음)이 들어 있으면 의심한다.
// 저장소 키처럼 숫자가 없는 값은 제외해 오탐을 줄인다.
const SECRET_NAME = /(secret|passw(or)?d|pwd|api[_-]?key|access[_-]?key|private[_-]?key|token)/i;
const SECRET_VALUE = /^(?=.*\d)(?=.*[A-Za-z])[A-Za-z0-9+/=_\-.]{12,}$/;
const KNOWN_KEY_FORMATS = [
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /ghp_[A-Za-z0-9]{36}/,
  /sk-[A-Za-z0-9]{20,}/,
  /AIza[0-9A-Za-z_-]{35}/,
];

function declaredName(node) {
  const name = node.name;
  if (!name) return null;
  return ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : null;
}

export function check(file) {
  if (!file.ast) return [];
  const seen = new Set();
  const hits = [];
  const hit = (node, message) => {
    if (seen.has(node.pos)) return;
    seen.add(node.pos);
    hits.push({ line: lineOfNode(file, node), message });
  };
  walk(file.ast, (node) => {
    if (ts.isStringLiteralLike(node) && KNOWN_KEY_FORMATS.some((re) => re.test(node.text))) {
      hit(node, '알려진 키 형식의 문자열이 코드에 있습니다');
    }
    const isDeclaration = ts.isVariableDeclaration(node) || ts.isPropertyAssignment(node) || ts.isPropertyDeclaration(node);
    if (isDeclaration && node.initializer && ts.isStringLiteralLike(node.initializer)) {
      const name = declaredName(node);
      if (name && SECRET_NAME.test(name) && SECRET_VALUE.test(node.initializer.text)) {
        hit(node.initializer, `${name}에 비밀 값으로 보이는 문자열이 하드코딩되어 있습니다`);
      }
    }
  });
  return hits;
}
