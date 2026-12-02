export const id = 'ARCH-001';
export const appliesTo = 'paths';

// options: { forbiddenPrefixes: Array<{ prefix, use }> }
// prefix 로 시작하는 경로의 파일은 과거 구조이므로 use 하위로 옮겨야 한다.
export function check(file, options) {
  const rule = (options.forbiddenPrefixes ?? []).find((x) => file.path.startsWith(x.prefix));
  return rule ? [{ line: 1, message: `과거 구조 경로입니다: ${rule.use} 하위를 사용하세요` }] : [];
}
