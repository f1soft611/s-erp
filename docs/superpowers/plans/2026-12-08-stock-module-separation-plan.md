# 재고관리 모듈 분리 구현 계획 (작업 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 기초재고등록·기초재고현황·재고현황·재고입출마감 4개 화면을 구매자재에서 떼어 새 `재고관리`(STOCK) 모듈로 옮기고, 경로·URL·API·메뉴 seed를 모두 `stock` 기준으로 통일한다. 업무 로직은 바꾸지 않는다.

**Architecture:** 소스는 `git mv`로 이동하고 패키지·import·URL 문자열만 바꾼다. 공통화는 `readLinkedId`를 `shared/utils`로 올려 업무 간 직접 import를 없앤다. DB는 새 모듈·메뉴를 INSERT하고 권한 복제·즐겨찾기 이관 후 옛 메뉴를 삭제하는 단일 마이그레이션 세트로 처리한다.

**Tech Stack:** React + TypeScript + Vite + Vitest, Java 8 호환 Spring Boot/eGovFrame + MyBatis XML + JUnit, PostgreSQL.

**Spec:** `docs/superpowers/specs/2026-12-08-stock-module-separation-design.md` (이하 "설계")

## Global Constraints

- 업무 처리 로직(저장 순서·잠금·역분개·마감 규칙·계산)은 변경하지 않는다. 기존 stock 테스트는 경로·URL 문자열 갱신 외에 단언을 바꾸지 않는다.
- 백엔드 Java는 Java 8 호환 문법·API만 쓴다(`List.of`, `isBlank`, `var`, record 금지).
- 경로 통일: 프론트 `frontend/src/pages/stock/...`, 백엔드 `backend/src/main/java/egovframework/let/stock/...`, Mapper `backend/src/main/resources/egovframework/mapper/let/stock/...`, 테스트 `backend/src/test/java/egovframework/let/stock/...`.
- 새 URL: `/stock/opening-create`, `/stock/opening-status`, `/stock/onhand-status`, `/stock/closing`, 그룹 `/stock/stock`, 모듈 `/stock`. 새 API: `/api/v1/stock/openings`, `/api/v1/stock/status`, `/api/v1/stock/closings`(하위 경로 `/{stockOpeningId}`, `/ledger`, `/validate-import` 유지). 옛 경로 호환·리다이렉트 없음.
- 메뉴 코드: `STOCK_*`. 모듈 코드 `STOCK`, 이름 `재고관리`, `moduleUrl=/stock`.
- Bean 이름·SQL id·Mapper 파일명은 바꾸지 않는다. Java 패키지(FQCN)와 Mapper `resultType`/`type`의 패키지 참조는 함께 바꾼다.
- DB 변경은 `db/migrations/README.md` 절차: 스크립트 제시 → 오너가 채팅에서 확인 → `scripts/apply-migration.sh <file> --confirmed` → 읽기 전용 MCP로 확인. 중앙 DB는 스크립트만 준비하고 적용하지 않는다. 날짜별 이력은 `docs/database/20261208/`와 `backend/DATABASE/20261208/`에 같은 파일 세트(SQL·`.md`·롤백)로 둔다(CI 규칙 DB-001).
- 결과·스크린샷 경로는 영문 소문자·숫자·하이픈만: `docs/result/20261208/stock-module-separation/`.
- 빌드·테스트는 `scripts/`만 쓴다(`test-backend.sh`, `test-frontend.sh`, `build-*.sh`). `cd`·인라인 `bash -c` 금지.
- 커밋은 사용자가 요청하지 않으면 만들지 않는다. 각 작업 끝에는 커밋 대신 결과 문서에 "커밋 제목·내용" 초안을 적는다.
- 날짜 문서 파일명은 `YYYYMMDD_NNN_제목_작업지시서|계획서|상세사양서.md`(CI DOC-002).

## Review Focus

1. 옛 메뉴를 즐겨찾기한 사용자가 이관 후에도 같은 폴더·이름으로 즐겨찾기가 남아야 한다.
2. 마이그레이션을 두 번 실행해도 메뉴·권한이 중복되지 않고 두 번째는 변경 0건이어야 한다.
3. 옛 `STOCK_OPENING` 변경이력이 이관 후에도 기초재고 상세 패널의 이력에 보여야 한다.
4. Mapper `resultType` 패키지 오타는 컴파일이 아니라 런타임에만 터지므로 테스트가 먼저 잡아야 한다.
5. 옛 URL(`/materials/stock/...`)로 직접 들어가면 빈 화면·크래시 없이 기존 "접근 불가/없는 화면" 처리로 가야 한다.

---

## 파일 구조

| 구분 | 변경 |
|------|------|
| 프론트 이동 | `pages/materials/stock/**` → `pages/stock/**` |
| 프론트 수정 | `pages/dashboard/components/dashboardPages.ts`, `DashboardContent.tsx`, 입고·출고 현황 페이지 import, `tests/decimal-contract-guard.test.ts`, `tests/stock-*.test.*`, `tests/purchase-outbound-stock-link.test.tsx`, `scripts/capture-stock-*.mjs` |
| 프론트 신규 | `src/shared/utils/linkedId.ts` |
| 백엔드 이동 | `let/materials/stock/**` → `let/stock/**`, Mapper·테스트 동일 |
| 백엔드 수정 | 컨트롤러 3개 `@RequestMapping`, `ChangeDoc.java`, `CommentOwner.java`, Mapper `resultType` |
| 백엔드 신규 | `src/test/.../let/stock/StockApiPathTest.java`, `src/test/.../let/stock/StockMapperTypeReferenceTest.java` |
| DB 신규 | `db/migrations/20261208_1100_move_stock_menus_to_stock_module.sql`(+`_rollback.sql`), `docs/database/20261208/`·`backend/DATABASE/20261208/` 세트 |
| 문서 신규 | `docs/directions|plan|spec/20261208/` 문서 3종, `docs/result/20261208/stock-module-separation/`, `PROGRESS.md` 갱신 |

---

### Task 1: 날짜별 프로젝트 문서 (지시서·계획서·사양서)

AGENTS.md 필수 순서 요구. 설계 문서를 날짜별 폴더 규칙으로 옮겨 적는 작업이며 코드는 건드리지 않는다.

**Files:**
- Create: `docs/directions/20261208/20261208_NNN_재고관리모듈분리_작업지시서.md`
- Create: `docs/plan/20261208/20261208_NNN_재고관리모듈분리_계획서.md`
- Create: `docs/spec/20261208/20261208_NNN_재고관리모듈분리_상세사양서.md`

**Interfaces:**
- Produces: 이후 작업이 링크하는 사양서 경로. `NNN`은 각 날짜 폴더의 기존 최대 번호 + 1.

- [ ] **Step 1: 각 폴더의 다음 번호 확인** — `docs/directions/20261208`, `docs/plan/20261208`, `docs/spec/20261208`이 없으면 만들고 `ls`로 번호를 정한다.
- [ ] **Step 2: 문서 3종 작성** — 지시서(요청·완료 기준), 계획서(이 계획의 Task 목록 요약), 사양서(설계 4·7절의 URL·API·경로·seed 표를 그대로). 각 문서에 설계 문서 링크를 둔다. 문서 간 상대 링크는 날짜 하위 폴더 기준.
- [ ] **Step 3: CI 검증** — Run: `node frontend/scripts/ci-rules/run.mjs`(저장소 루트에서). Expected: DOC-002 위반 없음.

---

### Task 2: `readLinkedId` 공통화 (프론트, 동작 불변)

**Files:**
- Create: `frontend/src/shared/utils/linkedId.ts`
- Modify: `frontend/src/pages/materials/stock/status/services/stockStatus.service.ts:245`(함수 제거), `PurchaseReceiptStatusPage.tsx:26`, `PurchaseOutboundStatusPage.tsx:28`, `StockOpeningStatusPage.tsx:24`
- Test: `frontend/tests/stock-status.test.tsx:128-129`(import 경로만 변경), 새 `frontend/tests/linked-id.test.ts`

**Interfaces:**
- Produces: `export function readLinkedId(state: unknown, key: string): number | null` — 기존 구현과 동일 동작(숫자만 허용, `'9'` 같은 문자열은 `null`).

- [ ] **Step 1: 실패하는 테스트 작성** — `tests/linked-id.test.ts`: `readLinkedId({ receiptId: 9 }, 'receiptId')` → `9`; `{ receiptId: '9' }` → `null`; `null`·`undefined`·배열·키 없음 → `null`; `0`과 음수 → 기존 구현의 결과와 동일(기존 코드를 읽어 같은 값을 단언).
- [ ] **Step 2: 실패 확인** — Run: `scripts/test-frontend.sh tests/linked-id.test.ts`. Expected: FAIL (모듈 없음).
- [ ] **Step 3: 구현** — 기존 `stockStatus.service.ts`의 함수 본문을 `shared/utils/linkedId.ts`로 옮기고 서비스에서는 제거한다. 4곳 import를 `shared/utils/linkedId`로 바꾼다. `tests/stock-status.test.tsx`의 import도 바꾼다.
- [ ] **Step 4: 통과 확인** — Run: `scripts/test-frontend.sh tests/linked-id.test.ts tests/stock-status.test.tsx tests/stock-opening-status-link.test.tsx tests/purchase-outbound-stock-link.test.tsx`. Expected: 모두 PASS.
- [ ] **Step 5: 결합 잔여 확인** — Run(Grep): `from '.*stock/` 를 `frontend/src/pages/materials`에서 검색. Expected: 입고·출고·기타 materials 화면에서 stock 화면 import 0건. 남아 있으면 같은 방식으로 `shared`로 올린다.

---

### Task 3: 백엔드 이동, API 경로, 변경이력 모듈 코드

**Files:**
- Move: `backend/src/main/java/egovframework/let/materials/stock/{closing,opening,status}` → `.../let/stock/{closing,opening,status}`; Mapper 3개 폴더; 테스트 4개 파일
- Modify: 컨트롤러 3개(`StockClosingApiController.java:41`, `StockOpeningApiController.java:47`, `StockStatusApiController.java:36`), `ChangeDoc.java:27`, `CommentOwner.java:24`, Mapper 3개의 `resultType`/`parameterType`, 이동한 Java의 `package`/`import`
- Test: `backend/src/test/java/egovframework/let/stock/StockApiPathTest.java`, `StockMapperTypeReferenceTest.java`

**Interfaces:**
- Produces(API): `GET|POST|DELETE /api/v1/stock/closings`, `GET|POST /api/v1/stock/openings`, `GET|PUT|DELETE /api/v1/stock/openings/{stockOpeningId}`, `POST /api/v1/stock/openings/validate-import`, `GET /api/v1/stock/status`, `GET /api/v1/stock/status/ledger`.
- Produces(이력): `ChangeDoc.STOCK_OPENING` 모듈 `STOCK`, 목록 경로 `/stock/opening-status`; `CommentOwner.STOCK_OPENING` 경로 `/stock/opening-status`.

- [ ] **Step 1: 실패하는 테스트 작성** — `StockApiPathTest`: 세 컨트롤러 클래스(새 패키지 `egovframework.let.stock.{closing,opening,status}.controller`)의 `@RequestMapping` 값이 위 API 접두어와 같고, 옛 접두어 `/api/v1/materials/stock-`로 시작하는 매핑이 없음을 단언. `ChangeDoc.STOCK_OPENING`의 모듈 코드와 경로, `CommentOwner.STOCK_OPENING` 경로 단언(접근자 이름은 두 enum 소스를 읽고 맞춘다). `StockMapperTypeReferenceTest`: `mapper/let/stock/**/*.xml`을 파싱해 모든 `resultType`·`parameterType`·`type` 속성 중 `egovframework.`으로 시작하는 값이 `Class.forName`으로 해석되는지 단언(Java 8 호환).
- [ ] **Step 2: 실패 확인** — Run: `scripts/test-backend.sh 'StockApiPathTest,StockMapperTypeReferenceTest'`. Expected: FAIL (클래스·패키지 없음).
- [ ] **Step 3: 이동** — `git mv`로 main·mapper·test 폴더를 옮긴다. `package`/`import`를 `egovframework.let.stock...`으로, Mapper XML의 `egovframework.let.materials.stock.` 문자열을 `egovframework.let.stock.`으로 바꾼다. 이동 후 Grep `materials\.stock|materials/stock`을 `backend/src`에서 검색해 0건이어야 한다.
- [ ] **Step 4: 경로·이력 수정** — 컨트롤러 3개 `@RequestMapping`을 새 API 접두어로. `ChangeDoc.STOCK_OPENING` → 모듈 `"STOCK"`, 경로 `"/stock/opening-status"`. `CommentOwner.STOCK_OPENING` → `"/stock/opening-status"`.
- [ ] **Step 5: 통과 확인** — Run: `scripts/test-backend.sh 'Stock*Test,PurchaseReceiptStockRecorderTest,PurchaseOutboundStock*Test'`. Expected: 모두 PASS(기존 stock 테스트는 단언 변경 없이 통과).
- [ ] **Step 6: 전체 백엔드 확인** — Run: `scripts/test-backend.sh`. Expected: PASS. Java 8 호환 위반이 있으면 `frontend/scripts/ci-rules`의 JAVA8-001이 Task 7에서 잡는다.

---

### Task 4: 프론트 이동, 라우팅, API·URL

**Files:**
- Move: `frontend/src/pages/materials/stock/**` → `frontend/src/pages/stock/**`
- Modify: `pages/dashboard/components/dashboardPages.ts:82-85`(lazy import 경로), `DashboardContent.tsx:373-386`(`selectedModule.id === 'stock'`), 4개 `*.service.ts`·`hooks`의 API 경로, `tests/decimal-contract-guard.test.ts:35-36`, `tests/stock-*.test.*`·`tests/purchase-outbound-stock-link.test.tsx`의 import 경로와 API·URL 문자열, `scripts/capture-stock-opening.mjs`·`capture-stock-status.mjs`의 URL
- Test: 기존 stock 프론트 테스트 8개(위 수정 대상)

**Interfaces:**
- Consumes(Task 2): `shared/utils/linkedId`의 `readLinkedId`.
- Produces: `DashboardContent`가 `selectedModule.id === 'stock'`일 때 `opening-create`, `opening-status`, `closing`(현 코드의 마감 분기 조건을 읽고 유지), `onhand-status` 페이지 키로 각 화면을 렌더한다.

- [ ] **Step 1: 테스트 먼저 갱신** — `tests/stock-*.test.*`, `purchase-outbound-stock-link.test.tsx`에서 `src/pages/materials/stock/`를 `src/pages/stock/`으로, `/api/v1/materials/stock-closings|openings|status`를 `/api/v1/stock/closings|openings|status`로 바꾼다. `decimal-contract-guard.test.ts`의 경로를 `src/pages/stock/opening`·`src/pages/stock/status`로 바꾸고, 키는 비용이 작으면 `stock.opening`·`stock.status`로 바꾼다(계약 JSON·golden 파일 이름 변경이 따라오면 경로만 바꾸고 이유를 결과 문서에 적는다).
- [ ] **Step 2: 실패 확인** — Run: `scripts/test-frontend.sh tests/stock-closing.test.tsx tests/stock-opening-create.test.tsx tests/stock-status.test.tsx`. Expected: FAIL (import 경로·API 경로 불일치).
- [ ] **Step 3: 이동·수정** — `git mv`로 폴더를 옮기고 상대 import를 맞춘다. 서비스·훅의 API 경로를 새 접두어로, `dashboardPages.ts`·`DashboardContent.tsx`를 `stock` 모듈 기준으로 바꾼다. `capture-stock-*.mjs` URL도 갱신.
- [ ] **Step 4: 통과 확인** — Run: `scripts/test-frontend.sh tests/stock-closing.test.tsx tests/stock-opening-create.test.tsx tests/stock-opening-excel.test.ts tests/stock-opening-service.test.ts tests/stock-opening-status-link.test.tsx tests/stock-opening-status-panel.test.tsx tests/stock-opening-change-history.test.ts tests/stock-status.test.tsx tests/purchase-outbound-stock-link.test.tsx tests/decimal-contract-guard.test.ts`. Expected: 모두 PASS.
- [ ] **Step 5: 잔여 참조 확인** — Grep `materials/stock|materials\.stock|materials/stock-` 을 `frontend/src`·`frontend/tests`·`frontend/scripts`에서 검색. Expected: 0건(이 계획의 옛 경로 설명 문서 제외).
- [ ] **Step 6: 전체 확인** — Run: `scripts/build-frontend.sh`, `scripts/test-frontend.sh`. Expected: 타입체크·빌드·전체 테스트 PASS. 그 뒤 `npm --prefix frontend run lint`와 `node frontend/scripts/ci-rules/run.mjs`. Expected: 신규 blocking 위반 0건(ARCH-004의 `readLinkedId` 건이 사라져야 함).

---

### Task 5: 모듈·메뉴 seed 마이그레이션 (개발 DB)

**Files:**
- Create: `db/migrations/20261208_1100_move_stock_menus_to_stock_module.sql`, `..._rollback.sql`
- Create: `docs/database/20261208/`·`backend/DATABASE/20261208/`에 같은 SQL·롤백과 `..._change_move_stock_menus_to_stock_module.md`(날짜·내용·대상 테이블·영향 범위·롤백 여부). 번호 `NNN`은 폴더의 기존 최대 + 1
- 참고(읽기): `db/migrations/20261207_1501_seed_stock_closing_menu.sql`(권한 복제 패턴), `20261208_1001_add_history_module_hr.sql`(공통 코드·DB 가드 패턴)

**Interfaces:**
- 코드 매핑(옛 → 새 `menu_code` / `menu_url`): `MATERIALS_STOCK` → `STOCK_MANAGE` / `/stock/stock`; `MATERIALS_STOCK_OPENING_CREATE` → `STOCK_OPENING_CREATE` / `/stock/opening-create`; `..._OPENING_STATUS` → `STOCK_OPENING_STATUS` / `/stock/opening-status`; `MATERIALS_STOCK_STATUS` → `STOCK_STATUS` / `/stock/onhand-status`; `MATERIALS_STOCK_CLOSING` → `STOCK_CLOSING` / `/stock/closing`. 정렬 10·20·30·40과 아이콘·설명·`use_at`은 옛 행 값을 복사.
- 모듈: `tb_module` `STOCK`/`재고관리`/`/stock`, 아이콘은 기존 모듈 아이콘 값 중 하나를 쓰고(`Warehouse` 등 아이콘 등록 목록에 있으면 그것), 정렬은 기존 모듈과 겹치지 않는 값.

- [ ] **Step 1: 사전 조사(읽기 전용 MCP)** — `s-erp-postgresql-readonly`로 옛 메뉴 5행의 `tb_role_menu_permission`·`tb_menu_permission` 행 수, `tb_user_menu_favorite` 행 수와 `favorite_folder_id` 사용 여부, `STOCK_OPENING` 변경이력 건수를 기록한다. 옛 URL이 저장될 수 있는 `tb_notification`·`tb_common_share_link`·`tb_system_change_history`에 `/materials/stock`이 있는지 `query_readonly`로 센다. 있으면 같은 파일에 일회성 갱신을 추가한다.
- [ ] **Step 2: 마이그레이션 작성** — 한 파일 한 트랜잭션, 순서 고정: ① `current_database()` 가드(`s-erp_central_dev`) ② 사전 점검(옛 메뉴 5행 존재, 새 행 없음 또는 전부 있음) ③ 옛 메뉴·권한 행을 백업 테이블(`tb_menu_bak_20261208`, `tb_role_menu_permission_bak_20261208`, `tb_menu_permission_bak_20261208`)에 복사(이미 있으면 건너뜀) ④ `tb_module` STOCK INSERT(테넌트별, `ON CONFLICT DO NOTHING`) ⑤ 새 메뉴 5행 INSERT…SELECT(그룹 먼저, 화면은 새 그룹을 부모로) ⑥ 권한 복제 두 테이블 ⑦ 즐겨찾기 `menu_id`를 옛→새로 UPDATE ⑧ 사후 점검(새 권한 행 수 = 옛 권한 행 수, 즐겨찾기 총수 불변)이 틀리면 `RAISE EXCEPTION` ⑨ 옛 권한 행 삭제 후 옛 메뉴 5행 삭제 ⑩ `CHANGE_MODULE`에 `STOCK`/`재고관리` 추가, `CHANGE_DOC_TYPE.STOCK_OPENING`의 `parent_item_id`를 `STOCK` 항목으로 ⑪ `tb_system_change_history`의 `doc_type='STOCK_OPENING'`·`module_cd='MATERIALS'`를 `STOCK`으로 UPDATE. 모든 INSERT는 재실행 안전하게.
- [ ] **Step 3: 롤백 작성** — 백업 테이블에서 옛 메뉴·권한을 같은 `menu_id`로 복원하고, 즐겨찾기를 되돌리고, 새 메뉴·모듈 행과 공통 코드 변경·이력 `module_cd`를 원복. 백업이 없으면 중단.
- [ ] **Step 4: 보여 주기** — Run: `scripts/apply-migration.sh db/migrations/20261208_1100_move_stock_menus_to_stock_module.sql`(아무것도 바꾸지 않는 모드). 채팅에 요약(몇 행, 롤백 방법, 사전 조사 숫자)을 올리고 오너의 확인을 기다린다.
- [ ] **Step 5: 적용·확인** — 오너가 확인하면 `scripts/apply-migration.sh <file> --confirmed`. 이어서 MCP로 확인: 새 메뉴 5행 존재, `MATERIALS_STOCK%` 0행, 새 메뉴 권한 행 수 = 사전 조사의 옛 권한 행 수, 즐겨찾기 총수 동일, `STOCK_OPENING` 이력 `module_cd='STOCK'`. 같은 파일을 `--force`로 한 번 더 실행해 변경 0건(멱등)임을 확인.
- [ ] **Step 6: 이력 세트·중앙용 스크립트** — 같은 SQL·롤백·`.md`를 두 날짜 폴더에 복사(내용 동일). 중앙 DB용은 DB 가드 이름만 `s-erp_central`로 바꾼 사본을 만들고 `scripts/apply-central-migration.sh <file>`(보여 주기 모드)로만 점검한다. 적용하지 않는다. 중앙 DB의 영향 건수는 읽기 전용으로 확인 가능한 범위만 `.md`에 적는다.

---

### Task 6: 통합 확인과 결과 문서

**Files:**
- Create: `docs/result/20261208/stock-module-separation/` (결과 `.md`, `screenshots/`)
- Modify: `PROGRESS.md`

- [ ] **Step 1: 백엔드 재기동** — Run: `scripts/restart-backend.sh`. Expected: 기동 성공, Mapper 로드 오류 없음.
- [ ] **Step 2: 화면 확인** — 프론트 개발 서버를 띄워 재고관리 모듈이 상단·사이드에 보이고 4개 화면이 새 URL로 열려 조회·저장이 되는지, 즐겨찾기가 유지되는지, 옛 `/materials/stock/opening-create`로 직접 접근 시 크래시 없이 기존 없는 화면 처리가 되는지 확인한다(`run` 스킬과 기존 `capture-stock-*.mjs` 활용). 스크린샷은 `screenshots/`에 영문 파일명으로 저장.
- [ ] **Step 3: 재고 정합성** — MCP `query_readonly`로 `tb_stock_onhand` 수량 합계와 `tb_stock_ledger` 합계가 이동 전과 같음을 확인한다(숫자만 기록, 행 데이터 기록 금지).
- [ ] **Step 4: 결과 문서·PROGRESS** — 결과 `.md`에 범위, 검증 결과(명령·통과 수), DB MCP 확인 근거, 변경이력 UPDATE 사유(추가 전용 원칙의 예외), 소수점 계약 키 처리 결과, 커밋 제목·내용 초안, 한계(중앙 DB 미적용)를 적는다. `PROGRESS.md`를 갱신한다.
- [ ] **Step 5: 최종 검증** — Run: `scripts/test-backend.sh`, `scripts/build-frontend.sh`, `scripts/test-frontend.sh`, `npm --prefix frontend run lint`, `node frontend/scripts/ci-rules/run.mjs`. Expected: 모두 통과, `ci:rules` blocking 0건.
