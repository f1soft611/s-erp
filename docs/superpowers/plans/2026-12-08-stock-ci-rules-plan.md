# 재고 연계 CI 규칙 구현 계획 (작업 2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 재고를 움직이는 화면·서비스가 재고시스템(`StockLedgerService`)을 우회하거나 연계를 빠뜨리면 CI가 실패하게 한다(`STOCK-001` 우회 차단, `STOCK-002` 후보 탐지·분류 강제).

**Architecture:** 기존 `frontend/scripts/ci-rules` 러너에 규칙 2개를 추가한다. Mapper XML은 `file.text`로 읽고, Java 쪽 연계 정보는 러너가 한 번 모아 `ctx`로 넘긴다(`ChangeDoc` 컨텍스트와 같은 방식). 면제는 기존 `exceptions.json`(규칙+파일+사유)을 쓴다.

**Tech Stack:** Node(ESM `.mjs`), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-08-stock-module-separation-design.md` 4.3절·8절. **선행:** 작업 1(`2026-12-08-stock-module-separation-plan.md`) 완료 후 진행한다(경로 짝짓기가 `stock/...` 기준).

## Global Constraints

- 판별은 XML 태그가 아니라 **SQL 본문의 동사**로 한다. 이 프로젝트는 `INSERT ... RETURNING`을 `<select>` 태그에 쓴다.
- STOCK-001: `tb_stock_onhand`·`tb_stock_ledger`·`tb_stock_monthly`에 쓰는 `INSERT INTO`·`UPDATE`·`DELETE FROM`은 `mapper/let/stock/ledger/` 밖에서 금지(Blocking).
- STOCK-002: 본문이 `INSERT INTO`·`UPDATE`·`DELETE FROM`으로 시작하고 `warehouse_id`와 (`lot_id` 또는 `lot_no`)를 함께 쓰는 문장은 같은 업무 폴더의 Java `service/` 아래 파일 중 하나가 `StockLedgerService`를 참조해야 한다. 아니면 Blocking. `stock/ledger` 폴더와 대상 테이블이 STOCK-001 범위인 문장은 제외.
- 업무 폴더 짝짓기: Mapper `backend/src/main/resources/egovframework/mapper/let/<biz>/<파일>.xml`의 `<biz>` = Java `backend/src/main/java/egovframework/let/<biz>/service/**`의 `<biz>`.
- 예외·기준선 정책은 기존 `exceptions.json`(사유 필수)을 따른다. 규칙 수준은 `catalog.json`의 `level: blocking`.
- 커밋은 사용자가 요청하지 않으면 만들지 않는다. 결과 문서에 커밋 제목·내용 초안을 적는다.
- 빌드·테스트는 `scripts/`와 `npm --prefix frontend`를 쓴다. 규칙 실행은 저장소 루트에서 `node frontend/scripts/ci-rules/run.mjs`.

## Review Focus

1. `<select>` 태그 안의 `INSERT ... RETURNING`이 후보로 잡혀야 한다(태그 기준이면 놓침).
2. XML 주석(`<!-- -->`) 안에 적힌 `INSERT INTO tb_stock_onhand`는 위반이 아니어야 한다.
3. 읽기 전용 참조(`SELECT ... FROM tb_stock_onhand`, `Location`·`SystemPolicy` Mapper의 문자열 언급)는 STOCK-001 위반이 아니어야 한다.
4. 새 화면이 `warehouse_id`+`lot_no`를 쓰는 INSERT를 추가하고 `StockLedgerService`를 호출하지 않으면 실패하고, 메시지가 "연계하거나 `exceptions.json`에 사유를 등록"을 안내해야 한다.
5. 같은 폴더에 `StockLedgerService`를 참조하는 파일이 `domain/`·`controller/`에만 있고 `service/`에 없으면 연계로 인정하지 않는다.

---

## 파일 구조

| 구분 | 파일 |
|------|------|
| 신규 | `frontend/scripts/ci-rules/rules/STOCK-001.mjs`, `STOCK-002.mjs`, `frontend/scripts/ci-rules/lib/stockSql.mjs`, `frontend/tests/ci-rules/stock-rules.test.ts` |
| 수정 | `frontend/scripts/ci-rules/run.mjs`(ctx에 `stockLinkedBizDirs` 추가), `catalog.json`, `exceptions.json`, `docs/ci/ci-rules.md` |

---

### Task 1: SQL 문장 추출 도우미와 STOCK-001

**Files:**
- Create: `frontend/scripts/ci-rules/lib/stockSql.mjs`, `frontend/scripts/ci-rules/rules/STOCK-001.mjs`
- Test: `frontend/tests/ci-rules/stock-rules.test.ts`

**Interfaces:**
- Produces(`lib/stockSql.mjs`): `export function extractStatements(xmlText: string): Array<{ id: string; line: number; sql: string; verb: 'INSERT' | 'UPDATE' | 'DELETE' | null; table: string | null }>` — XML 주석 제거(줄 번호 유지), `<select|insert|update|delete ... id="..."> ... </같은태그>` 단위, `sql`은 여는 태그를 뺀 본문, `verb`·`table`은 본문 시작의 `INSERT INTO|UPDATE|DELETE FROM [public.]<table>`에서 얻고 아니면 `null`.
- Produces(STOCK-001): `export const id = 'STOCK-001'`, `export function check(file): Array<{ line: number; message: string }>`.

- [ ] **Step 1: 실패하는 테스트 작성** — `stock-rules.test.ts`에 `STOCK-001` 블록(`run` 도우미, 경로 `backend/src/main/resources/egovframework/mapper/let/...`): ① 엔진 밖 `<update>`의 `UPDATE tb_stock_onhand SET ...` → 1건, 줄 번호 정확 ② 엔진 밖 `<select>`의 `INSERT INTO public.tb_stock_ledger (...) RETURNING id` → 1건 ③ `mapper/let/stock/ledger/` 경로의 같은 SQL → 0건 ④ `SELECT ... FROM tb_stock_onhand` → 0건 ⑤ XML 주석 안의 `INSERT INTO tb_stock_onhand` → 0건 ⑥ `.xml`이 아니거나 `/mapper/`가 아닌 경로 → 0건 ⑦ `tb_stock_opening_dt` 쓰기 → 0건(업무 테이블).
- [ ] **Step 2: 실패 확인** — Run: `scripts/test-frontend.sh tests/ci-rules/stock-rules.test.ts`. Expected: FAIL (모듈 없음).
- [ ] **Step 3: 구현** — `extractStatements`와 STOCK-001 작성(SEC-005의 주석 제거·`lineOfIndex` 패턴 재사용). 메시지: "재고 테이블(onhand/ledger/monthly) 직접 쓰기 금지: StockLedgerService를 통해 기록하세요".
- [ ] **Step 4: 통과 확인** — Run: 같은 명령. Expected: PASS.

---

### Task 2: 연계 컨텍스트와 STOCK-002

**Files:**
- Modify: `frontend/scripts/ci-rules/run.mjs`(`buildChangeDocContext` 옆에 `buildStockContext` 추가, `runRules`의 `ctx`에 병합)
- Create: `frontend/scripts/ci-rules/rules/STOCK-002.mjs`
- Test: `frontend/tests/ci-rules/stock-rules.test.ts`(STOCK-002 블록 추가), `frontend/tests/ci-rules/runner.test.ts`(ctx 병합 확인 1건)

**Interfaces:**
- Consumes(Task 1): `extractStatements`.
- Produces: `export function buildStockContext(files): { stockLinkedBizDirs: Set<string> }` — Java 파일 중 경로가 `backend/src/main/java/egovframework/let/<biz>/service/`를 포함하고 주석 제거된 `code`에 `\bStockLedgerService\b`가 있는 파일의 `<biz>`(예: `materials/receipt/create`) 집합. 인터페이스 파일 `stock/ledger/**`는 제외.
- Produces: `STOCK-002` `check(file, options, ctx)`; `ctx.stockLinkedBizDirs`가 없으면 빈 집합으로 간주.

- [ ] **Step 1: 실패하는 테스트 작성** — `STOCK-002` 블록(ctx를 `{ stockLinkedBizDirs: new Set(['materials/receipt/create']) }`로 직접 전달, `rule.check(makeFile(path, text), {}, ctx)`): ① `materials/receipt/create` Mapper의 `<select>`에 `INSERT INTO tb_purchase_receipt_dt (warehouse_id, lot_no ...)` → 0건(연계됨) ② `materials/arrival/create` Mapper의 같은 모양 INSERT → 1건, 메시지에 "연계하거나 exceptions.json" 문구 ③ `warehouse_id`만 있고 LOT 컬럼 없음(`tb_purchase_order_dt` INSERT) → 0건 ④ `lot_no`만 있고 `warehouse_id` 없음 → 0건 ⑤ `UPDATE`와 `DELETE FROM` 후보도 같은 규칙 ⑥ `mapper/let/stock/ledger/` 경로 → 0건 ⑦ `INSERT INTO tb_stock_onhand`(STOCK-001 대상 테이블) → 0건 ⑧ XML 주석 안 SQL → 0건. `buildStockContext` 블록: ⑨ `service/impl/XRecorder.java`가 `StockLedgerService`를 참조하면 그 `<biz>` 포함 ⑩ `controller/`나 `domain/`에서만 참조하면 제외 ⑪ 주석 안의 언급만 있으면 제외.
- [ ] **Step 2: 실패 확인** — Run: `scripts/test-frontend.sh tests/ci-rules/stock-rules.test.ts`. Expected: FAIL.
- [ ] **Step 3: 구현** — `buildStockContext` export 후 `runRules`의 `ctx`에 펼쳐 넣는다. `STOCK-002`는 `appliesTo` 기본(소스)이며 파일 경로에서 `<biz>`를 뽑는다. 메시지: "재고 이동 가능 쓰기(창고+LOT 컬럼)인데 같은 업무의 service에서 StockLedgerService를 호출하지 않습니다: 연계하거나 exceptions.json에 면제 사유를 등록하세요".
- [ ] **Step 4: 통과 확인** — Run: `scripts/test-frontend.sh tests/ci-rules`. Expected: 전체 ci-rules 테스트 PASS(기존 규칙 회귀 없음).

---

### Task 3: 카탈로그·면제·문서 반영과 실제 저장소 검증

**Files:**
- Modify: `frontend/scripts/ci-rules/catalog.json`(STOCK-001·002 항목: 필드는 기존 항목과 동일 — `id, name, description, scope, level, implemented, tool, source, violation, allowed, exception, fix`), `exceptions.json`, `docs/ci/ci-rules.md`
- Result: `docs/result/20261208/stock-ci-rules/`(영문 경로)

**Interfaces:**
- Consumes: Task 1·2의 규칙.
- Produces: `exceptions.json` 항목 `{ "rule": "STOCK-002", "file": "backend/src/main/resources/egovframework/mapper/let/materials/arrival/create/EgovPurchaseArrivalCreate_SQL_postgresql.xml", "reason": "가입고는 검사 전 단계라 재고(수불부·현재고)에 반영하지 않는다. 재고 반영은 입고 등록(PurchaseReceipt)에서 한다" }`.

- [ ] **Step 1: 카탈로그·문서** — `catalog.json`에 두 규칙을 `level: blocking`, `tool: ci-rules(Mapper XML·Java 교차 분석)`로 추가하고 `docs/ci/ci-rules.md` 규칙 표에 STOCK-001·STOCK-002 행과 한계(값이 틀린 호출은 못 잡음, 컬럼명을 달리하면 STOCK-002를 우회하며 STOCK-001이 마지막 방어선)를 쓴다.
- [ ] **Step 2: 실제 저장소 실행** — Run: `node frontend/scripts/ci-rules/run.mjs`. Expected: STOCK-002가 가입고 1건만 보고하면 → Step 3, 그 외 위반이 나오면 원인을 먼저 확인한다(오탐이면 규칙을 고치고, 진짜 우회면 이 작업에서 고치지 말고 결과 문서에 기록하고 사용자에게 보고).
- [ ] **Step 3: 면제 등록** — 가입고 항목을 `exceptions.json`에 추가. Run: 같은 명령. Expected: STOCK 위반 0건, `EXC-002`(미사용 예외) 경고 없음.
- [ ] **Step 4: 음성 확인(임시, 커밋하지 않음)** — 임시로 입고 `service/impl`의 `StockLedgerService` 참조를 주석 처리하거나(또는 임시 Mapper에 `UPDATE tb_stock_onhand`를 추가해) 실행해서 각각 STOCK-002·STOCK-001이 실패(종료 코드 1)하는지 확인하고 즉시 원복한다. `git status`로 원복을 확인한다.
- [ ] **Step 5: 전체 확인** — Run: `scripts/test-frontend.sh tests/ci-rules`, `npm --prefix frontend run lint`, `node frontend/scripts/ci-rules/run.mjs`. Expected: PASS, blocking 0건. 결과 문서(`docs/result/20261208/stock-ci-rules/`)에 후보 스캔 결과(8건 중 면제 1건), 음성 확인 로그, 커밋 제목·내용 초안을 기록하고 `PROGRESS.md`를 갱신한다. 이 작업도 날짜별 지시서·계획서·사양서(`docs/directions|plan|spec/20261208/`, 파일명 `YYYYMMDD_NNN_재고연계CI규칙_...`)를 먼저 작성한다.
