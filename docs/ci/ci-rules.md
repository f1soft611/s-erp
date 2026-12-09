# 공통 개발 규칙 자동 검사 (CI)

이 문서는 **실제로 구축된 시스템** 기준입니다. 구현되지 않은 항목은 "미구축"으로 표시합니다.
규칙의 이름·설명·위반/허용 사례·수정 가이드의 단일 출처는 `frontend/scripts/ci-rules/catalog.json` 이며,
이 문서의 규칙 ID 표는 그 목록과 일치해야 합니다(`frontend/tests/ci-rules/runner.test.ts`가 검사).

## 1. 개요

| 구분 | 내용 |
| --- | --- |
| 목적 | 팀 공통 개발 규칙 위반을 사람이 리뷰하기 전에 CI가 탐지해 PR에 표시 |
| 실행 위치 | GitHub Actions `Frontend CI`(`.github/workflows/frontend-ci.yml`), `Backend CI`(`.github/workflows/backend-ci.yml`) |
| 로컬 실행 | `cd frontend && npm run ci:rules` |
| 검사 방식 | 도구가 있는 규칙은 도구(oxlint, tsc, vitest), 구조 규칙은 `frontend/scripts/ci-rules/` 규칙 스크립트(TypeScript AST) |
| 추가 의존성 | 없음(이미 설치된 `typescript` 컴파일러 API 사용, ESLint는 oxlint와 중복이라 도입하지 않음) |

## 2. CI 실행 구조

| 체크 이름 | 명령 | 성격 |
| --- | --- | --- |
| `frontend-lint` | `npm run lint` (oxlint) | 필수 (Ruleset) |
| `frontend-build` | `npm run typecheck && npm run build` | 필수 (Ruleset) |
| `frontend-tests` | `npm run test:ci` (vitest) | 필수 (Ruleset) |
| `frontend-rules` | `npm run ci:rules` | `frontend-required`에 포함되어 blocking 위반 시 병합 차단 |
| `frontend-security` | `npm audit --omit=dev --audit-level=high` | 경고만(병합 차단 안 함) |
| `frontend-required` | 위 체크의 성공 집계 | 필수 (Ruleset) |
| `backend-test` | `mvn -B -ntp test` (JDK 17, Java 8 API `--release 8`) | 필수 (Ruleset) |
| `backend-required` | `backend-test` 성공 집계 | 필수 (Ruleset) |

- 2026-12-02 활성 GitHub Ruleset `main-branch-protection`에서 `frontend-tests`, `frontend-required`, `frontend-lint`, `frontend-build`, `backend-required`, `backend-test`를 필수 체크로 확인했습니다. 체크 이름을 바꾸면 PR이 차단될 수 있으므로 유지합니다. 새 frontend 규칙 검사는 `frontend-required` 집계에 포함됩니다.

### 실패 결과 확인
- `frontend-rules` 로그와 PR "Files changed"의 어노테이션, 체크 요약(Summary)에 **규칙 ID, 파일:줄, 내용, 수정 방법, 검사 도구**가 표시됩니다.
- blocking 위반이 있으면 종료 코드 1, warning만 있으면 0입니다.

## 3. 규칙 분류와 운영 수준

| 수준 | 의미 | PR 영향 |
| --- | --- | --- |
| Blocking | 기계적으로 판별 가능하고 위반이 명확 | CI 실패, 병합 차단 |
| Warning | 위반 가능성은 탐지되나 예외가 있을 수 있음 | 경고 표시만 |
| AI | 문맥·설계 의도 판단 필요 | **AI 리뷰 시스템은 미구축.** 현재는 사람 리뷰 항목으로 관리 |
| Manual | 담당자 판단·승인 필요 | 사람 검토 |
| Pending | 기준이 문서에 없어 아직 강제하지 않음 | 없음 |

## 4. 규칙 ID 목록

### Blocking (자동 검사, 구현됨)

| ID | 규칙 | 검사 도구 |
| --- | --- | --- |
| API-001 | 직접 API 호출 금지(`shared/services` 밖의 fetch·axios·XHR) | ci-rules |
| UI-001 | 공통 Dialog 사용(`CommonDialog`) | ci-rules |
| UI-002 | 공통 Grid 사용(Grid 라이브러리 직접 import 금지) | ci-rules |
| UI-003 | 브라우저 기본 대화상자(`window.alert/confirm/prompt`) 금지 | ci-rules |
| UI-007 | 우측 상세 패널(`PostDetailPanel`)을 쓰는 파일은 공통 댓글 섹션(`OwnerCommentsSection`)을 사용(`src/pages/groupware/` 제외). 신규 화면은 Blocking, 기존 구매자재·품질 6개 파일은 기준선에 동결하고 Warning으로 보고 | ci-rules |
| UI-008 | 우측 상세 패널(`PostDetailPanel`)을 쓰는 파일은 `ChangeHistoryPanel`을 `docType` 문자열 리터럴로 연결하고, 그 값이 백엔드 `ChangeDoc` 상수이며 다른 Java 파일에서 `ChangeDoc.<이름>`으로 참조(이력 기록)되어야 함(`src/pages/groupware/` 제외). 신규 화면은 Blocking, 기존 영업(견적·출하계획·출하·거래명세서)·구매자재·품질 10개 파일은 기준선에 동결하고 Warning으로 보고 | ci-rules |
| UI-009 | 화면 이동 주소(`/`로 시작하는 경로)에 `?<이름>Id=` 형태로 대상 ID를 싣지 않음. 주소창에는 경로만 두고 ID는 라우터 state로 전달(서버 API 주소 `/api/`와 `pushNotificationId` 제외). 신규 코드는 Blocking, 서버 `destination` 검증용 상수를 쓰는 `InternalShortLinkPage.tsx` 1개 파일은 기준선에 동결하고 Warning으로 보고. 주소창 노출을 줄이는 규칙이며 권한 검증을 대체하지 않음 | ci-rules |
| UI-010 | 저장·조회 후 편집 그리드를 다시 만드는 키(`setLoadKey`를 쓰는 `src/pages` 파일의 `item-…`/`new-…` 키)는 `Date.now()` 또는 증가 카운터(`.current`)를 포함해 매번 달라야 함. F1Grid는 내부에 변경 행이 있으면 rows prop이 바뀌어도 데이터를 갈아끼우지 않아, 같은 키로 저장 응답을 다시 적용하면 그리드가 재마운트되지 않고 dirty가 잔존함(작업표준서 공정절차 탭, 2026-12-08). Blocking | ci-rules |
| UX-001 | 서버 연결 실패라고 메시지 저장을 건너뛰지 않음 | ci-rules |
| ARCH-001 | 출하관리 소스 구조(`sales/shipment/...`) 준수(프론트, 백엔드 main source, Mapper, 테스트 경로) | ci-rules |
| LIB-001 | 금지 라이브러리(**목록 현재 비어 있음, 팀 확정 필요**) | ci-rules |
| JAVA8-001 | Java 9+ API·문법 금지(백엔드, 대표 패턴만) | ci-rules |
| ARCH-002 | 백엔드 계층 의존 방향(Controller가 Mapper 직접 사용 금지, Service가 Controller import 금지) | ci-rules |
| SEC-005 | Mapper XML `${}` 문자열 치환 금지(`#{}` 사용) | ci-rules |
| STOCK-001 | 재고 테이블(`tb_stock_onhand/ledger/monthly`) 쓰기는 재고 엔진(`mapper/let/stock/ledger`)에서만 허용. 분석 실패도 차단 | ci-rules(Mapper XML) |
| STOCK-002 | 창고+LOT 쓰기가 있는 업무 폴더는 같은 폴더 `service/**`에 `StockLedgerService.post/reverse` 호출이 있어야 함. 재고를 움직이지 않는 단계는 `exceptions.json`에 사유 등록(가입고 1건) | ci-rules(Mapper XML·Java 교차) |
| REPO-001 | 빌드 산출물·비밀 파일 커밋 금지(`node_modules`, `target`, `dist`, `.env` 등). 기존 1건은 2026-11-30 추적 해제로 정리 완료(기준선 없음) | ci-rules(git ls-files) |
| DOC-001 | `docs/result` 하위 폴더·스크린샷 파일 이름에 한글 금지. 기존 13건은 기준선에 동결 | ci-rules(git ls-files) |
| TS-001 | `any` 금지(`src`) | oxlint |
| TS-002 | `@ts-ignore` 등 TS 억제 주석 금지(`src`) | oxlint |
| TS-003 | 타입 오류·미사용 변수/파라미터 | tsc (`frontend-build`) |
| TEST-001 | 기능 테스트·소수점 계약 가드 | vitest (`frontend-tests`) |

### Warning

| ID | 규칙 | 검사 도구 |
| --- | --- | --- |
| SEC-001 | Secret 하드코딩 의심 | ci-rules |
| SEC-002 | 민감 정보 로그 출력 | ci-rules |
| SEC-003 | `dangerouslySetInnerHTML`·`eval`·`innerHTML` 등 위험 패턴 | ci-rules |
| CODE-004 | lint 비활성화 주석에 규칙·사유 필수 | ci-rules |
| SEC-004 | 의존성 취약점(high 이상) | npm audit |
| SEC-006 | properties 비밀 값(실값·`${ENV:기본값}`의 하드코딩 기본값) | ci-rules |
| ARCH-003 | `shared`가 `pages`를 import(역의존) | ci-rules |
| ARCH-004 | 업무 간 `pages` 직접 import(기존 85개 파일은 기준선에 동결, 신규부터 경고) | ci-rules |
| API-002 | 화면 컴포넌트·훅이 `apiClient`를 직접 import(services/ 경유 필요) | ci-rules |
| UI-005 | `pages`에서 `Snackbar`·`CircularProgress` 직접 사용(공통 알림·로딩 사용) | ci-rules |
| UI-006 | `disableBodyGutters` 사용 파일에 `COMMON_DIALOG_BODY_PADDING` 참조 없음(같은 파일 기준) | ci-rules |
| BE-001 | 백엔드 `System.out`·`printStackTrace` 사용 | ci-rules |
| DB-001 | DB 이력 폴더 규칙(양쪽 폴더 동일 파일, YYYYMMDD 폴더, SQL·변경 이력·롤백 세트). 기존 134건은 기준선에 동결 | ci-rules(git ls-files) |
| BE-002 | 컨트롤러가 쓰는 VO의 Swagger `@Schema`(컨트롤러가 참조하지 않는 내부·DB 전용 VO는 제외). 기존 59개 파일은 기준선에 동결 | ci-rules |
| UI-004 | `src/theme` 밖의 `#hex` 색상 직접 사용(`theme.palette` 토큰 사용). 기존 33개 파일은 기준선에 동결 | ci-rules |
| QUAL-001 | 소스 파일 1,000줄 초과(프론트 ts/tsx, 백엔드 java). 기존 17개 파일은 기준선에 동결하고 증가분도 Warning | ci-rules |
| DOC-002 | 날짜 문서(작업지시서·계획서·상세사양서) 파일명 `YYYYMMDD_NNN_제목_<유형>.md`, 폴더와 유형·날짜 일치, 한글 3종만 허용. 기존 264개 파일은 기준선에 동결 | ci-rules(git ls-files) |

`tests/` 폴더의 `any`·TS 억제 주석은 oxlint warning으로 운영합니다(`src`는 error).

### AI 리뷰 / 수동 검토 (자동 검사 없음)

| ID | 항목 | 수준 |
| --- | --- | --- |
| ERP-001 | 테넌트(업체) 데이터 분리 | AI(미구축) |
| ERP-002 | 권한 처리 | AI(미구축) |
| REVIEW-001 | 공통 컴포넌트 재사용·중복 코드 | AI(미구축) |
| REVIEW-002 | 비즈니스 로직 정합성(테스트와 리뷰) | AI(미구축) |
| SALES-DEL-001 | 영업관리 삭제 전 스냅샷·업무 성공 후 표준 이력/시스템 댓글 연결 | Manual |
| MANUAL-001 | DB 구조 변경(날짜별 SQL·이력·롤백) | Manual |
| MANUAL-002 | 아키텍처·공통 규칙·신규 기술·보안 정책 변경 | Manual |

AI 코드 리뷰는 코드를 외부 서비스로 보내는 결정이므로 팀 합의 후 별도로 도입합니다. 도입해도 초기에는 의견·경고 전용이며 AI 결과만으로 병합을 차단하지 않습니다.

### Pending (기준 미확정, 강제하지 않음)

| ID | 항목 | 필요한 것 |
| --- | --- | --- |
| CODE-001 | 파일·변수·컴포넌트 명명 규칙 | 팀이 확정한 명명 기준 |
| CODE-002 | 소스코드 주석 필수 범위 | 팀이 확정한 주석 기준 |

## 5. 예외 처리 정책

- 예외는 최소화하고 **중앙 파일 `frontend/scripts/ci-rules/exceptions.json`에서만** 관리합니다. 코드 안의 규칙 우회 주석(`ci-rule-ignore`)은 지원하지 않습니다.
- 항목 형식: `{ "rule": "SEC-003", "file": "frontend/src/...", "line": 79, "reason": "정제 확인: ..." }` (`line`은 선택, 저장소 루트 기준 경로)
- `reason`이 비어 있으면 `EXC-001`(blocking)로 실패합니다. 더 이상 해당하지 않는 예외는 `EXC-002`(warning)로 알려 줍니다.
- lint 비활성화 주석은 `// oxlint-disable-next-line <규칙> -- <사유>` 형식만 허용합니다(CODE-004).
- 예외 추가는 리뷰어 승인을 받습니다.

## 6. 규칙 추가·변경 방법

1. `frontend/scripts/ci-rules/catalog.json`에 항목 추가(ID, 이름, 설명, 범위, 수준, 검사 방법, 위반/허용 예, 수정 가이드). `implemented`가 `runner`이면 규칙 파일이 필요합니다.
2. `frontend/scripts/ci-rules/rules/<규칙ID>.mjs` 작성: `export const id`, `export function check(file, options)` → `[{ line, message }]`. TS 파일은 `file.ast`(TypeScript AST), Java 파일은 `file.code`(주석·문자열 제거본)를 사용합니다.
3. `frontend/tests/ci-rules/`에 위반 샘플과 허용 샘플 테스트를 **먼저** 작성합니다.
4. 허용/금지 목록은 `rules.config.json`의 `<규칙ID>` 항목에서 관리합니다(코드 수정 불필요).
5. 이 문서의 규칙 ID 표를 갱신합니다(테스트가 누락을 검사).

### 정보가 확정되었을 때 채우는 곳
| 확정될 정보 | 수정 위치 |
| --- | --- |
| 금지 라이브러리 목록 | `rules.config.json` → `LIB-001.modules` |
| 공통 Grid 외 금지 목록 | `rules.config.json` → `UI-002.modules` (현재 값은 후보) |
| 대체해야 할 공통 컴포넌트 | `rules.config.json` → `UI-001.replacements` |
| 과거 경로 금지 | `rules.config.json` → `ARCH-001.forbiddenPrefixes` |
| 명명·주석·디자인 토큰·권한·테넌트 기준 | `catalog.json` 항목 갱신 + 규칙 파일 추가 |

## 7. Blocking 전환 정책

1. 규칙 선정 → 2. 검사 구현 + 테스트 → 3. 기존 코드 전체 검사 → 4. 위반·오탐 분석 → 5. Warning 운영 → 6. 안정성 확인 → 7. Blocking 전환.
- 전환은 `rules.config.json`의 `"<규칙ID>": { "level": "blocking" }` 한 줄로 합니다. 반대로 `"warning"` 또는 `"off"`로 낮출 수도 있습니다.
- 문서에 이미 명시되고 현재 코드에 위반이 없는 규칙(API-001, UI-001, UI-003, UX-001, ARCH-001, JAVA8-001, ARCH-002, SEC-005, STOCK-001, STOCK-002)은 처음부터 Blocking입니다. 휴리스틱 규칙(SEC-001~003, SEC-006, CODE-004)과 구조 규칙(ARCH-003, ARCH-004, API-002, UI-005, UI-006, BE-001, DB-001)은 Warning으로 시작했습니다.
- **기준선(baseline, 기존 위반 동결)**: 기존 위반이 많은 규칙은 `rules.config.json`에 `"<규칙ID>": { "baseline": true }`를 두고 `cd frontend && node scripts/ci-rules/run.mjs --write-baseline`으로 `baseline.json`에 현재 위반 파일을 기록합니다. 기록된 파일의 위반은 무시하고 **신규 파일의 위반만** 보고합니다. 정리되어 더 이상 위반이 아닌 항목은 `EXC-003`(warning)으로 삭제를 안내합니다. 현재 기준선: ARCH-004 85개 파일, DB-001 134개 파일, DOC-001 13개 파일, BE-002 59개 파일, UI-004 33개 파일, QUAL-001 17개 파일, DOC-002 264개 파일, UI-007 7개 파일, UI-008 11개 파일, UI-009 1개 파일(모두 `baselineLevel: "warning"`이라 동결 파일은 무시하지 않고 Warning으로 보고, 신규 파일은 Blocking). QUAL-001은 기존 17개 파일의 줄 수를 `_lineCounts`에 보관해 기준보다 늘면 Warning을 냅니다. 줄 수 기준만 갱신하려면 `cd frontend && node scripts/ci-rules/run.mjs --write-quality-line-baseline`을 사용합니다. 이 명령은 기준선 파일 목록을 바꾸지 않으며, 일반 `--write-baseline`도 `_lineCounts`를 보존합니다. QUAL-001 기준선 파일의 줄 수 누락·비정수 값은 CI 오류입니다.
- **팀 확정 기준(2026-11-30)**: BE-002는 컨트롤러가 쓰는 VO만, UI-004는 `src/theme` 밖의 `#hex` 신규 금지(pages·shared 모두), QUAL-001은 1,000줄, DOC-002는 한글 3종만 허용(영문 접미사 불허). 모두 Warning으로 시작하며, 기준 변경은 `rules.config.json`(예: `QUAL-001.maxLines`)과 이 문서·`catalog.json`을 함께 갱신합니다.
- 기준선은 "문제없음"이 아니라 "기존 부채 동결"입니다. 항목을 줄이는 방향으로만 갱신하고, 새 위반을 숨기려고 다시 생성하지 않습니다(리뷰 대상).

## 8. CI 실패 시 조치

| 증상 | 조치 |
| --- | --- |
| `frontend-rules` 실패 | 로그의 `규칙ID 파일:줄`과 "수정" 안내를 따라 코드를 고칩니다. 정당한 예외면 `exceptions.json`에 사유와 함께 등록(리뷰 승인) |
| `frontend-lint` 실패 | `npm run lint` 출력 확인 |
| `frontend-build` 실패 | `npm run typecheck` 출력 확인 |
| `frontend-tests` 실패 | `npm run test:ci` 출력 확인 |
| `frontend-security` 경고 | `npm audit` 결과 확인 후 의존성 갱신 계획 수립 |
| `backend-test` 실패 | `cd backend && mvn test` 출력 확인 |

## 9. 현재 상태(2026-11-30 기준선)

- 검사 규모: 규칙 28개, 소스 파일 약 1,414개(프론트 `src`, 백엔드 `src/main/java`·설정·Mapper XML) + git 추적 경로 검사, 약 5초.
- Blocking 위반 0건(기준선 동결분 제외). Warning 32건(2026-11-30 스캔 대상 정정·예외 등록 후, 진행 중인 다른 작업분 포함): UI-005 11건, UI-006 4건, ARCH-003 4건, API-002 4건, CODE-004 3건, BE-002 3건, SEC-003 2건, ARCH-004 1건. 모두 실제 검토 대상이라 임의로 예외 처리하지 않았습니다.
- **정정(2026-11-30)**: 초기 보고에서 `application-dev.properties`·`application-prod.properties`의 `WEB_PUSH_VAPID_PRIVATE_KEY`가 "커밋되어 있다"고 적었으나 **사실이 아니었습니다.** 두 파일은 `.gitignore` 대상이라 추적·커밋된 적이 없고(이력 0건), 전체 이력에서 개인키 값 패턴이 나온 커밋도 0건입니다. 스캐너가 디스크의 무시된 로컬 파일까지 읽은 결함이었고, 이제 스캔 대상을 "git이 추적하거나 추적 전이지만 무시되지 않은 파일"로 제한해(`listScannablePaths`) 로컬 결과와 CI 결과가 같습니다. 이 때문에 키 교체·이력 정리는 필요하지 않습니다.
- **확인 완료(보안)**: 커밋된 `backend/src/main/resources/application.properties`의 `Globals.jwt.secret`은 `${JWT_SECRET:기본값}` 형태의 기본값(35자)을 가지며 저장소는 PUBLIC입니다. 운영은 환경변수·운영 설정으로 덮어쓰는 것을 사용자가 확인(2026-11-30)해 SEC-006 경고를 `exceptions.json`에 사유와 함께 예외 등록했습니다. 기본값은 로컬 개발 편의용으로 남아 있으며, 제거(미설정 시 기동 실패)는 백엔드 기동 동작이 바뀌므로 별도 검토 항목입니다.
- **정리 완료**: REPO-001이 저장소 루트의 `node_modules/.vite/vitest/.../results.json` 커밋을 탐지해 2026-11-30 추적을 해제했습니다(`.gitignore`에는 이미 `node_modules`가 등록되어 있었고 이 파일만 강제로 커밋된 상태였음. 디스크 파일은 유지). 기준선 항목도 제거해 지금은 REPO-001 위반이 0건입니다. DB-001 기준선에는 `docs/database`의 하이픈 날짜 폴더(`2026-08-31` 등), 롤백·변경 이력이 없는 작업 번호, 한쪽 폴더에만 있는 파일이 포함됩니다.
- 알려진 한계: UI-003은 전역 `confirm()` 단독 호출을 검사하지 않습니다(`useCommonConfirmDialog`의 `confirm`과 이름이 같음). JAVA8-001은 대표 패턴만 검사하며 Java 8 호환성 전체를 보증하지 않습니다. SEC-001~003은 휴리스틱이라 오탐·미탐이 있을 수 있습니다.
- 추가 한계(독립 리뷰 결과):
  - API-001·UI-003은 같은 이름의 매개변수·변수·import가 파일 어디든 선언되어 있으면 가려진 것으로 보아 검사하지 않습니다(오탐으로 병합이 막히지 않게 하려는 보수적 선택). 그 대신 같은 파일에 같은 이름의 지역 선언이 있으면 실제 전역 호출을 놓칠 수 있습니다.
  - API-001은 `const f = window.fetch; f()`, `globalThis['fetch']()`, `new window.XMLHttpRequest()` 같은 간접 형태를 놓칩니다. UI-001은 `import * as M from '@mui/material'` 후 `<M.Dialog/>`, 동적 `import('@mui/material/Dialog')`를 놓칩니다.
  - UX-001은 문서에 명시된 `if (!isApiNetworkError(e)) setXxx(...)` 형태(else 분기에서 저장하면 제외)만 검사합니다. `if (isApiNetworkError(e)) return; setError()` 같은 조기 반환 형태는 첫 조회 전용 화면에서 정당할 수 있어 검사하지 않습니다.
  - SEC-002는 식별자 이름의 부분 문자열(`token`, `password` 등)로 판정해 `tokenCount` 같은 이름도 경고할 수 있고, 문자열 인자(`console.log('Authorization', headers)`)는 놓칩니다. CODE-004는 주석 범위가 아니라 줄 단위로 검사해 문자열 안의 `// eslint-disable...` 텍스트도 경고할 수 있습니다.
  - 줄을 지정한 예외(`line`)는 코드가 밀리면 무효가 되어 위반이 다시 나타납니다. 그때 `exceptions.json`의 줄 번호를 갱신하거나 줄 없이 파일 단위로 등록합니다.
  - `frontend-security`는 `npm audit` 자체가 실패한 경우(네트워크·레지스트리 오류)도 "취약점 발견" 경고로 표시합니다. 병합은 막지 않습니다.
- Java 8 API 검증: `backend/pom.xml` Maven Compiler Plugin 3.13.0의 `<release>8</release>`를 사용해 JDK 17 컴파일러가 Java 8 표준 API만 허용하게 합니다. `JAVA8-001`은 대표 패턴을 빠르게 알려주는 보조 검사입니다. 두 검사는 의존성 라이브러리의 class-file 버전이나 Java 8 런타임 적합성을 보증하지 않습니다.
- `backend-test`와 `backend-required`는 활성 Ruleset 필수 체크로 확인했습니다(2026-12-02).
- 별도 권장: GitHub Secret Scanning 활성화(저장소 설정, 이번 작업에서 변경하지 않음).

## 10. 유지보수

- 규칙 스크립트 자체는 `frontend/tests/ci-rules/`의 단위·CLI 테스트로 검증합니다(위반 샘플은 탐지, 정상 샘플은 통과).
- 규칙을 바꾼 뒤에는 `npm run ci:rules`로 기존 코드 전체의 결과를 확인하고, 새 위반이 대량으로 나오면 Warning으로 시작해 정리합니다.

## 재고 연계 규칙(STOCK-001·002)의 한계

- XML 구조를 해석해 CDATA, `choose` 분기와 같은·다른 Mapper의 `include`를 확인합니다. SQL 주석·문자열은 실행 구문에서 제외하고 스키마 접두어, CTE, `INSERT`·`UPDATE`·`DELETE`·`MERGE`를 검사합니다. 엔진 경로는 `stock/ledger`와 그 하위만 인정합니다.
- XML 오류, 지원하지 않는 동적 태그, 미해결·순환 include, 분기 조합 128개 초과, 미지원 명령 등 **인지한** 분석 실패는 Blocking입니다. 꼭 필요한 예외만 `exceptions.json`에 파일·사유와 함께 등록합니다. SQL 전체 문법 검증기가 아니므로 모든 미지원 SQL을 탐지한다고 보장하지 않습니다.
- STOCK-002는 `warehouse_id`+(`lot_id`|`lot_no`)가 있는 쓰기만 후보로 잡습니다. 컬럼명을 달리하거나 저장 프로시저·함수·트리거가 재고를 바꾸는 경우, 동적 SQL의 모든 실행 결과는 정적 검사만으로 보장할 수 없습니다. 호출 경로와 DB 권한·업무 테스트도 확인합니다.
- 같은 업무 `service/**` 파일에 `StockLedgerService` 변수의 `post` 또는 `reverse` 호출이 있는지 확인합니다. 실제 해당 Mapper 쓰기에서 그 호출이 실행되는지, 같은 트랜잭션인지, 인수·부호가 올바른지는 확인하지 않습니다.
- 업무 폴더 짝짓기: Mapper `mapper/let/<biz>/` ↔ Java `let/<biz>/service/**`.
