import { lineOfNode, ts, walk } from '../lib/ast.mjs';

export const id = 'UI-009';

// 화면 이동 주소에 `?<이름>Id=` 형태로 대상 ID를 싣는 코드(주소창에 ID 노출)를 찾는다.
// 서버 API 호출 주소(/api/)는 주소창에 나타나지 않으므로 검사하지 않는다.
const ID_QUERY = /^\/(?!api\/)[^\s?#]*\?(?:[^\s#]*&)?([A-Za-z]*Id)=/;

function literalText(node) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isTemplateExpression(node)) return node.head.text;
  return null;
}

export function check(file, options = {}) {
  if (!file.ast || !file.path.startsWith('src/')) return [];
  if ((options.exemptDirs ?? []).some((dir) => file.path.startsWith(dir))) return [];
  const allowed = new Set(options.allowedParams ?? []);
  const hits = [];
  walk(file.ast, (node) => {
    const text = literalText(node);
    if (text === null) return;
    const match = ID_QUERY.exec(text);
    if (match && !allowed.has(match[1])) {
      hits.push({ line: lineOfNode(file, node), message: `이동 주소에 대상 ID 쿼리(${match[1]}=)를 사용할 수 없습니다` });
    }
  });
  return hits;
}
