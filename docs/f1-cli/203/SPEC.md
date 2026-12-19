# SPEC — 이슈 #203: README에 프론트엔드 개발 검증 명령 문서화

READINESS: READY

## 목표
루트 `README.md`의 "검증" 절에 프론트엔드 개발자가 로컬에서 실행해야 하는 검사 명령(lint, typecheck, build, test, ci:rules)을 CI와 일치하게 문서화한다.

## 범위
- `README.md`의 "## 검증" 절 갱신(프론트엔드 명령 목록과 각 명령의 용도, CI 체크와의 대응).
- 필요 시 상세 규칙 문서 `docs/ci/ci-rules.md` 링크 추가.

## 비범위
- 소스/테스트/package.json/CI 워크플로 변경, 명령 동작 변경.
- 백엔드 검증 절 변경(기존 `mvn test` 유지).
- `docs/ci/ci-rules.md` 내용 수정.

## 근거 (현재 상태)
- `README.md:38-49`: 프론트엔드 검증은 `npm run build`, `npm run test`만 안내. lint/typecheck/ci:rules 누락.
- `frontend/package.json:9-25`: `lint`(oxlint), `typecheck`(tsc -b), `ci:rules`(node scripts/ci-rules/run.mjs), `build`, `test`(vitest run), `test:ci`, `test:watch` 정의. `pre*` 훅이 `@f1soft/f1-grid` 워크스페이스를 먼저 빌드함.
- `docs/ci/ci-rules.md:19-26`: CI는 `npm run lint`, `npm run typecheck && npm run build`, `npm run test:ci`, `npm run ci:rules`, `npm audit --omit=dev --audit-level=high`(경고만)를 실행. `docs/ci/ci-rules.md:13`에 로컬 실행 `cd frontend && npm run ci:rules`.

## 완료 기준
- [x] README "검증" 절에 `cd frontend` 후 `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test`, `npm run ci:rules`가 나열된다. (근거: README.md:42-49, 리뷰 APPROVE)
- [x] 각 명령이 `frontend/package.json`에 실제 존재하는 스크립트 이름과 정확히 일치한다. (근거: 리뷰 APPROVE, 읽기 전용 대조)
- [x] 각 명령의 용도(oxlint, tsc, vite 빌드, vitest, 팀 공통 규칙 검사)가 한 줄로 설명된다. (근거: README.md:44-48)
- [x] CI가 `test:ci`를 쓰고 `npm audit`는 경고 전용임을 언급하거나 `docs/ci/ci-rules.md`로 링크한다(링크 경로가 실존). (근거: README.md:52)
- [x] 빌드·테스트 전에 `@f1soft/f1-grid`가 `pre*` 훅으로 자동 빌드된다는 점이 명시된다. (근거: README.md:51)
- [x] 기존 백엔드 `mvn test`와 Windows 파일 핸들 오류 안내가 유지된다. (근거: README.md:54-61)
- [x] README 외 파일이 변경되지 않는다(문서 변경만, 이 SPEC/PLAN 제외). (근거: 리뷰 시점 diff에 README와 SPEC/PLAN만 포함)

> 참고: 위 완료 기준 7개는 README 문서 내용에 대한 리뷰(APPROVE) 기준이며, 테스트 실행 성공 기준이 아니다.
> 최신 F1 검증 결과(근거 출처: JOB-050의 최신 `tests.json`): `npm ci`, `typecheck`, `build`는 PASSED. `test:ci`는 테스트가 0개 수집되어 UNVERIFIED이며, 성공으로 간주하지 않는다.
> 위 완료 기준 7개는 이 실행 결과와 무관하게 README 문서 리뷰 기준이며, 테스트 성공 기준으로 읽지 않는다.

## 제약/가정
- 가정: 문서 전용 이슈이며 이슈 본문이 비어 있어 위 범위를 제목에서 추론했다.
- README는 한국어, 기존 문체/코드블록 형식을 따른다.
- 비밀정보는 기재하지 않는다.

## 미결정 사항
- 없음(사소한 사항: `npm audit`를 로컬 권장 명령에 포함할지 — 기본은 CI 전용으로 언급만).
