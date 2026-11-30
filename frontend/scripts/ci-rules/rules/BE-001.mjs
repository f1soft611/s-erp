import { lineOfIndex } from '../lib/stripComments.mjs';

export const id = 'BE-001';

// 운영 코드는 System.out/err 와 printStackTrace 대신 로거를 사용한다.
const PATTERNS = [/\bSystem\s*\.\s*(?:out|err)\s*\.\s*print/g, /\.printStackTrace\s*\(/g];

export function check(file) {
  if (file.code === null || !file.path.endsWith('.java')) return [];
  const hits = [];
  for (const pattern of PATTERNS) {
    for (const m of file.code.matchAll(pattern)) {
      hits.push({ line: lineOfIndex(file.code, m.index), message: 'System.out/printStackTrace 사용 금지: 로거(log)를 사용하세요' });
    }
  }
  return hits.sort((a, b) => a.line - b.line);
}
