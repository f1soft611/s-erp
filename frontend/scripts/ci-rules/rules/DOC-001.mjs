export const id = 'DOC-001';
export const appliesTo = 'paths';

const NON_ASCII = /[^\x00-\x7F]/;
const IMAGE = /\.(?:png|jpe?g|gif|webp)$/i;

// AGENTS.md: 스크린샷·결과물·로그 저장 경로에는 한글 폴더를 쓰지 않는다(파일 시스템·PowerShell·Playwright 경로 오류 방지).
// 결과 문서 파일 이름의 한글은 문서 파일명 규칙이므로 허용하고, 폴더 이름과 스크린샷 파일 이름만 검사한다.
export function check(file) {
  if (!file.path.startsWith('docs/result/')) return [];
  const segments = file.path.split('/');
  const folders = segments.slice(0, -1);
  const name = segments[segments.length - 1];
  if (folders.some((s) => NON_ASCII.test(s))) {
    return [{ line: 1, message: 'docs/result 하위 폴더에 한글을 쓰지 않습니다. 영문 소문자·숫자·하이픈 폴더명으로 바꾸세요' }];
  }
  if (IMAGE.test(name) && NON_ASCII.test(name)) {
    return [{ line: 1, message: '스크린샷 파일 이름에 한글을 쓰지 않습니다. 영문 소문자·숫자·하이픈으로 바꾸세요' }];
  }
  return [];
}
