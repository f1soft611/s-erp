export const id = 'SEC-006';

// properties 의 비밀 값(password/secret/키)에 실제 값처럼 보이는 문자열이나 하드코딩된 기본값이 있으면 경고한다.
const SECRET_KEY = /(password|passwd|secret|private[._-]?key|access[._-]?key)/i;
// 자리표시자·예시 값(YOUR_..., changeme, <...>, 'yourStrong...')은 실제 비밀이 아니다.
const PLACEHOLDER = /^(your|change|example|sample|xxx|<)|your/i;

export function check(file) {
  if (!file.path.endsWith('.properties')) return [];
  const hits = [];
  file.text.split('\n').forEach((raw, index) => {
    const line = raw.trim();
    if (line === '' || line.startsWith('#') || line.startsWith('!')) return;
    const eq = line.indexOf('=');
    if (eq < 0 || !SECRET_KEY.test(line.slice(0, eq))) return;
    const value = line.slice(eq + 1).trim();
    // ${ENV} 만 쓰면 안전, ${ENV:기본값} 의 기본값은 하드코딩이다.
    const env = /^\$\{([^:}]+)(?::(.*))?\}$/.exec(value);
    const literal = env ? (env[2] ?? '') : value;
    if (literal !== '' && !PLACEHOLDER.test(literal)) {
      hits.push({ line: index + 1, message: `${line.slice(0, eq).trim()} 에 비밀 값으로 보이는 문자열이 하드코딩되어 있습니다. 환경변수로 주입하세요` });
    }
  });
  return hits;
}
