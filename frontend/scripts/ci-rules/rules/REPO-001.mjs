export const id = 'REPO-001';
export const appliesTo = 'paths';

// 빌드 산출물·의존성·비밀 파일은 저장소에 커밋하지 않는다(예시 파일 .env.example 등은 허용).
const FORBIDDEN = [
  { re: /(^|\/)node_modules\//, what: 'node_modules' },
  { re: /^backend\/(?:.*\/)?target\//, what: '백엔드 빌드 산출물(target)' },
  { re: /^(?:frontend\/)?dist\//, what: '프론트 빌드 산출물(dist)' },
  { re: /(^|\/)\.env$/, what: '.env 파일' },
  { re: /(^|\/)\.env\.(?!example$|sample$|template$)[^/]+$/, what: '.env 변형 파일' },
  { re: /\.(?:pem|jks|p12|keystore)$/, what: '키 저장소·인증서 파일' },
];

// options: { allowed?: string[] }  (저장소 루트 기준 허용 경로)
export function check(file, options) {
  if ((options.allowed ?? []).includes(file.path)) return [];
  const found = FORBIDDEN.find((f) => f.re.test(file.path));
  return found ? [{ line: 1, message: `${found.what}은(는) 커밋하지 않습니다. 저장소에서 제거하고 .gitignore 에 등록하세요` }] : [];
}
