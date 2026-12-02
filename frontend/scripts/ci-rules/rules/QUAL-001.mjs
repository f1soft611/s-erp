export const id = 'QUAL-001';

// 소스 파일이 한도(기본 1000줄)를 넘으면 책임 분리를 검토한다. (팀 확정 2026-11-30)
// options: { maxLines?: number }
export function check(file, options) {
  if (file.ast === null && file.code === null) return []; // ts/tsx/java 소스만
  const maxLines = options.maxLines ?? 1000;
  const lines = file.text.endsWith('\n') ? file.text.split('\n').length - 1 : file.text.split('\n').length;
  return lines > maxLines
    ? [{ line: 1, lineCount: lines, message: `파일이 ${lines}줄로 한도(${maxLines}줄)를 넘습니다. 컴포넌트·훅·서비스 단위로 분리하세요` }]
    : [];
}
