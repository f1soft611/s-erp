export const id = 'CODE-004';

// // oxlint-disable-next-line <규칙> -- <사유>  형식만 허용한다.
const DISABLE_COMMENT = /(?:\/\/|\/\*)\s*(?:oxlint|eslint)-disable(?:-next-line|-line)?\b(.*)$/;

export function check(file) {
  if (!file.ast) return [];
  const hits = [];
  file.text.split('\n').forEach((lineText, index) => {
    const match = DISABLE_COMMENT.exec(lineText);
    if (!match) return;
    const [rules, ...reasonParts] = match[1].replace(/\*\/\s*$/, '').split(/\s--\s/);
    if (!rules.trim() || reasonParts.join(' ').trim() === '') {
      hits.push({ line: index + 1, message: 'lint 비활성화 주석에는 대상 규칙과 ` -- 사유`가 필요합니다' });
    }
  });
  return hits;
}
