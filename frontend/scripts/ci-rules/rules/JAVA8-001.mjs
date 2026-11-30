import { lineOfIndex } from '../lib/stripComments.mjs';

export const id = 'JAVA8-001';

// Java 9+ 에서 추가된 대표 API·문법. 전체 호환성을 보증하지 않는 대표 패턴 검사다.
const JAVA9_PLUS = [
  /\b(?:List|Set|Map)\.(?:of|ofEntries|copyOf)\s*\(/g,
  /\.isBlank\s*\(\s*\)/g,
  /(?<!Collectors)\.toList\s*\(\s*\)/g,
  /\bvar\s+[A-Za-z_]\w*\s*[=:]/g,
  /\brecord\s+[A-Z]\w*\s*[(<]/g,
  /\.strip(?:Leading|Trailing)?\s*\(\s*\)/g,
  /\bPath\.of\s*\(/g,
  /\bFiles\.(?:readString|writeString)\s*\(/g,
  /\.(?:takeWhile|dropWhile)\s*\(/g,
  /\.orElseThrow\s*\(\s*\)/g,
];

// file.code 는 주석과 문자열 내용을 제거한 Java 소스다.
export function check(file) {
  if (file.code === null || !file.path.endsWith('.java')) return [];
  const hits = [];
  for (const pattern of JAVA9_PLUS) {
    for (const match of file.code.matchAll(pattern)) {
      hits.push({ line: lineOfIndex(file.code, match.index), message: `Java 9+ API·문법 사용 금지: ${match[0].trim()}` });
    }
  }
  return hits.sort((a, b) => a.line - b.line);
}
