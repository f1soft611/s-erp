# CI 파트별 분리 및 팀 규칙 자동 검사 설계

작성일: 2026-11-30 / 상태: 승인 대기

## 의도와 이유

팀 공통 규칙 표(API 모듈, 공통 컴포넌트, 타입, 주석, 명명, 미사용 변수, 금지 라이브러리,
테넌트, 권한, Grid, 디자인 시스템, 비즈니스 로직)를 **앞으로** 리뷰가 아니라 CI가 자동으로
막게 한다. 지금은 `lint / build / tests` 3개 job뿐이고, 규칙 검사(`tests/*-guard.test.ts`)가
기능 테스트에 섞여 있어 실패 원인(규칙 위반인지 기능 버그인지)을 job 이름만으로 알 수 없다.
백엔드 CI는 없다.

## 현재 상태 (2026-11-30 확인, frontend/src 668개 파일)

| 항목 | 현황 |
|------|------|
| 직접 `fetch`/`axios` 호출 | 0건 (`shared/services/apiClient.ts`로 일원화) |
| `any` | 1건 |
| `ts-ignore` / `oxlint-disable` | 1건 |
| 지정 외 Grid 라이브러리 import | 0건 |
| 페이지의 `<Dialog>` 직접 사용 | 0건 (`CommonDialog`) |
| `noUnusedLocals/Parameters` | 이미 켜짐 |
| `.oxlintrc.json` | 규칙 2개뿐 |
| 백엔드 CI | 없음 |

기존 위반이 거의 없으므로 **기준선(baseline) 없이 전체 코드를 처음부터 실패 처리**한다.

## 목표

- 규칙 위반을 파트별 job으로 분리해, 실패한 job 이름만으로 원인 영역을 알 수 있게 한다.
- 위반 메시지는 `파일:줄 규칙명 이유` 형태로 출력한다.
- 규칙을 추가할 때 한 곳(규칙 파일 1개)만 수정하면 된다.
- 백엔드 `mvn test`를 CI에 추가한다.

## 비목표 / 안티목표

- 기존 코드의 대규모 리팩터링은 하지 않는다.
- 오탐이 많은 규칙을 억지로 자동화하지 않는다(오탐이 많으면 팀이 CI를 무시하게 된다).
- 비즈니스 로직 정합성을 정규식으로 검사하지 않는다(테스트의 몫).

## 접근 방법 (선택: 3. 혼합)

1. vitest guard 확장: 변경이 적으나 기능 테스트와 섞여 원인 구분이 어렵다.
2. oxlint + 스크립트 일원화: 위반 출력은 좋으나 권한·테넌트·비즈니스 로직 같은
   동작 검증을 담지 못한다.
3. **혼합 (선택)**: 도구가 있는 규칙은 도구(oxlint, tsc), 패턴 검사는 규칙 스크립트,
   동작 검증은 vitest / `mvn test`.

## 설계

### CI job 구성 (`.github/workflows/frontend-ci.yml` 확장, 백엔드는 별도 워크플로)

| job | 내용 | 방식 |
|-----|------|------|
| `rules-common` | API 모듈, 공통 컴포넌트·Grid, 금지 import, (후속) 명명·주석 | `frontend/scripts/ci-rules/` 규칙별 스크립트 + 단일 러너 |
| `lint-types` | `any` 금지, 미사용 변수, 타입 오류 | oxlint 규칙 확장 + `tsc -b` |
| `build` | 빌드 | 기존 유지 |
| `test-frontend` | 단위·통합, 권한·테넌트 테스트 | vitest (`test:ci`), 규칙 guard 테스트는 이관 |
| `test-backend` | 백엔드 단위·통합 | `mvn test` (신규, Java 17, 운영 호환성은 Java 8 기준 유지) |
| `*-required` | 전체 성공 집계 | 기존 `frontend-required`를 확장 |

### 규칙 스크립트 구조

- `frontend/scripts/ci-rules/rules/<rule-name>.mjs`: 규칙 1개 = 파일 1개, 위반 목록 반환.
- `frontend/scripts/ci-rules/run.mjs`: 모든 규칙 실행, 위반을 `파일:줄` 형태로 출력, 1건이라도 있으면 종료 코드 1.
- 예외는 줄 단위 주석 `// ci-rule-ignore: <rule> <사유>`로만 허용(사유 필수).
- 기존 `*-guard.test.ts` 중 순수 패턴 검사는 규칙 스크립트로 옮기고, 테스트는 규칙 스크립트 자체의 단위 테스트(위반/비위반 샘플)로 둔다.

### 1단계 범위 (기준이 이미 있는 규칙)

- 공통 API 모듈: `services/` 밖의 `fetch`/`axios`/`XMLHttpRequest` 금지
- 공통 컴포넌트: 페이지에서 `@mui/material` `Dialog` 직접 사용 금지(`CommonDialog` 사용)
- 공통 Grid: 지정 Grid(F1Grid) 외 Grid 라이브러리 import 금지
- `any`, `ts-ignore` 금지 (oxlint)
- 미사용 변수: 기존 `noUnused*` + oxlint
- 금지 라이브러리: import 허용·금지 목록 기반 검사
- 백엔드 CI job 추가

### 2단계 (기준 문서가 먼저 필요, 이번 범위 밖)

- 파일·변수 명명 규칙, 소스코드 주석 필수 범위, 디자인 시스템 토큰 규칙
- 권한 체크 누락, 테넌트/업체 데이터 처리 패턴

이 규칙들은 팀 표에는 있으나 저장소 문서(`AGENTS.md`)에는 구체 기준이 없다.
기준이 없으면 검사가 임의 규칙이 되므로, 팀이 기준을 정하면 같은 구조에 규칙 파일만 추가한다.

## 내가 정한 것 (확인 필요)

- baseline 없이 전체 코드 적용 (위반 수가 2건 수준이라서)
- 예외 주석에 사유 필수
- 규칙 스크립트는 Node 기본 모듈로만 작성(의존성 추가 없음)
- 위 job 이름과 분할

## 팀에서 정해야 하는 것 (1단계 구현 전 필요)

1. 금지 라이브러리 목록과 공통 컴포넌트 대체 목록(Dialog 외에 어떤 것을 막을지)
2. 2단계 규칙(명명·주석·디자인 토큰·권한·테넌트)의 구체 기준

## 진행

승인 후 `AGENTS.md` 절차에 따라 `docs/directions|plan|spec/20261130`에 008번으로
작업지시서·계획서·상세사양서를 작성하고, 구현 계획(writing-plans)으로 넘어간다.
