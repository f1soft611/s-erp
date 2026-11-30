// 주석을 공백으로 치환한다(줄바꿈은 유지해 줄 번호가 변하지 않는다). Java 소스 검사에 사용한다.
// 문자열·템플릿 리터럴 안의 // 는 주석으로 보지 않는다.
// blankStrings=true 이면 문자열 내용도 공백으로 치환해 문자열 안의 코드 조각이 검사에 걸리지 않게 한다.
export function stripComments(text, { blankStrings = false } = {}) {
  let out = '';
  let i = 0;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    const next = text[i + 1];
    if (c === '/' && next === '/') {
      while (i < n && text[i] !== '\n') {
        out += ' ';
        i += 1;
      }
    } else if (c === '/' && next === '*') {
      out += '  ';
      i += 2;
      while (i < n && !(text[i] === '*' && text[i + 1] === '/')) {
        out += text[i] === '\n' ? '\n' : ' ';
        i += 1;
      }
      if (i < n) {
        out += '  ';
        i += 2;
      }
    } else if (c === "'" || c === '"' || c === '`') {
      out += c;
      i += 1;
      while (i < n && text[i] !== c) {
        const width = text[i] === '\\' && i + 1 < n ? 2 : 1;
        const chunk = text.slice(i, i + width);
        out += blankStrings ? chunk.replace(/[^\n]/g, ' ') : chunk;
        i += width;
      }
      if (i < n) {
        out += c;
        i += 1;
      }
    } else {
      out += c;
      i += 1;
    }
  }
  return out;
}

// 1부터 시작하는 줄 번호.
export function lineOfIndex(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i += 1) {
    if (text[i] === '\n') line += 1;
  }
  return line;
}
