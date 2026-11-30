import { lineOfIndex } from '../lib/stripComments.mjs';

export const id = 'SEC-005';

// Mapper XML 에서 ${} 문자열 치환을 쓰면 SQL 인젝션 위험이 있으므로 #{} 바인딩을 써야 한다.
export function check(file) {
  if (!file.path.endsWith('.xml') || !file.path.includes('/mapper/')) return [];
  // XML 주석 안의 ${} 는 검사하지 않는다(줄 번호가 유지되도록 줄바꿈은 남긴다).
  const code = file.text.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ' '));
  return [...code.matchAll(/\$\{/g)].map((m) => ({
    line: lineOfIndex(code, m.index),
    message: 'Mapper 에서 ${} 문자열 치환 사용 금지: #{} 파라미터 바인딩을 사용하세요',
  }));
}
