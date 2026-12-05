# 영업 라인 상태관리·프로세스 점검 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (사용자 지정: 이 세션에서 직접 실행) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** 수주 라인 `line_status`를 공통코드(잠금) 값으로 이벤트마다 서버가 자동 재계산·저장하고, 수주→계획→출하→명세서→마감 흐름의 삭제 차단을 격리 DB에 실제 데이터를 흘려 점검·보강한다.

**Architecture:** `sales/order/status`에 `SalesLineStatusService.recalculate(tenantId, userId, Collection<Long> salesOrderIds)` 하나를 두고, 계획·출하·명세서·마감 서비스가 쓰기 성공 후 같은 트랜잭션에서 호출한다. 판정은 순수 규칙 `SalesLineStatusRule`이 하고, 집계 SQL은 전용 Mapper가 한다. 헤더는 `수주등록`↔`출하완료`만 유도하고 `취소`·생산 상태는 건드리지 않는다.

**Tech Stack:** Java 8, Spring Boot/eGovFrame, MyBatis XML, PostgreSQL, JUnit5/AssertJ/Mockito, 격리 DB `s_erp_mcp_test`(127.0.0.1:55432).

**Spec:** `docs/superpowers/specs/2026-12-04-sales-line-status-design.md`

## Global Constraints
- Java 8 문법·API만(`List.of`, `var`, `isBlank` 등 금지). 완료 시 `javac --release 8` 호환 컴파일 확인.
- 소스 구조: 같은 업무 계층·영문 폴더(`sales/order/status/{controller,service,service/impl,domain/model,domain/repository}`), Mapper는 `mapper/let/sales/order/status/`, 테스트는 대응 경로. 메뉴 URL·page key·API·Bean 이름 불변.
- 업무 DB는 읽기 전용. 쓰기·통합 테스트는 격리 DB만. 통합 테스트는 환경변수 `SALES_FLOW_TEST_URL`(정규식 `jdbc:postgresql://127\.0\.0\.1:[0-9]+/s_erp_mcp_test`)·`SALES_FLOW_TEST_USER`(`postgres` 불가)·`SALES_FLOW_TEST_PASSWORD`가 없으면 건너뛴다. 자격증명은 문서·로그·채팅에 쓰지 않는다.
- DB 변경은 `docs/database/20261204`·`backend/DATABASE/20261204` 양쪽에 같은 NNN으로 SQL·변경이력 md·롤백(번호 002 이후; 001은 잠금 컬럼) 기록, `db-schema.md` 갱신.
- 커밋은 사용자가 요청할 때만. 결과 문서에 복사용 커밋 제목/내용만 남긴다.
- 문서: `docs/plan/20261204/20261204_006_*계획서.md`, `docs/spec/20261204/20261204_006_*상세사양서.md`, `docs/result/20261204/sales-line-status/result.md`(영문 소문자 경로, 스크린샷 해당 시).

## 확정된 사실(조사)
- 헤더 `status`는 등록 시 `수주등록`만 세팅되고 이후 바뀌지 않는다. CHECK는 `수주등록/생산대기/생산중/출하완료/취소`. 수주 수정·삭제는 `수주등록`만 허용, 출하 원천 조회는 `출하완료`·`취소` 제외(`EgovSalesDelivery_SQL` 141행), 계획 원천은 `수주등록`만(`EgovSalesDeliveryPlan_SQL` 211행).
- `shipped_qty`는 `adjustShippedQty`, 계획 `delivered_qty`는 `adjustPlanDeliveredQty`가 갱신. 마감은 `tb_sales_delivery_dt.revenue_closed_at/by`. 명세서·출하 삭제는 모두 소프트 삭제(`use_at='N'`)라 FK가 막지 않는다.
- **수주 삭제는 현재 항상 실패한다(확인됨).** `SalesOrderDAO.countPlanReferences`가 `tb_sales_delivery_plan_hd.sales_order_id`를 조회하지만 계획 헤더에 그 컬럼이 없다(격리 DB 실행: `column "sales_order_id" does not exist`, 업무 DB 구조 동일) → `deleteOrder`는 500. 단위 테스트는 DAO mock이라 놓쳤다. 계획 연결은 상세(`tb_sales_delivery_plan_dt.sales_order_id`)에 있다. 업무 DB 테넌트는 AUTO 1개이고 수주 9건 모두 `수주등록`+자동 계획 보유.
- 출하계획 API는 POST/GET/PUT뿐이며 삭제가 없고 PUT은 상세 1줄 이상이 필수다. 분할 계획 = 한 수주 라인에 계획 상세 여러 줄(합계 ≤ 수주수량). 출하에 쓰인 줄(`delivered_qty>0` 또는 출하 상세 참조)은 수정·삭제 불가. `requireManualMode`는 미사용이라 AUTO에서도 PUT 분할 수정이 가능하다.
- 삭제 가드 후보(미확인, Task 5에서 테스트로 확정): `SalesDeliveryServiceImpl.deleteDelivery`는 활성 명세서·마감 여부를 검사하지 않는 것으로 보인다. `SalesStatementServiceImpl.delete`는 마감 여부를 검사하지 않고 `clearSourceDetailLinks`로 출하 연결을 끊는다.
- 기존 단위 테스트 8개 파일이 서비스 구현체를 `new`로 생성한다(Task 4에서 생성자 인자 추가에 맞춰 수정).

## 라인 상태 규칙 (Task 2가 코드로 고정)
입력: `orderQty`, `shippedQty`, `hasActivePlan`(해당 라인의 활성 계획 상세 존재), `statementedQty`(활성 명세서에 걸린 출하 수량 합), `closedQty`(활성 출하 중 마감된 수량 합).
1. `shippedQty <= 0` → `hasActivePlan` ? `출하계획` : `대기`
2. `0 < shippedQty < orderQty` → `부분출하`
3. `shippedQty >= orderQty` → `closedQty >= shippedQty` ? `매출마감` : (`statementedQty >= shippedQty` ? `명세서발행` : `출하완료`)
헤더: 비취소·비생산 헤더에서 모든 활성 라인이 `출하완료`/`명세서발행`/`매출마감`이면 `출하완료`, 아니면 `수주등록`. 라인이 없으면 변경 없음.

## Review Focus
1. 초과출하(WARN 정책)로 `shippedQty > orderQty`인 라인 → 규칙 3, 상태가 깨지지 않아야 한다(Task 2 테스트).
2. 마감 후 출하/명세서 삭제·수정 시 상태 역행 방지: 가능하면 차단(Task 5), 차단 못 하면 재계산이 일관된 값을 낸다.
3. 같은 라인에 분할 출하 중 일부만 명세서·마감된 경우 → `출하완료`(명세서 합계 미달) 유지(Task 3).
4. 재계산이 호출되지 않는 경로(삭제 시 헤더 `출하완료`→`수주등록` 복귀 포함) 없음(Task 4).
5. 자동 계획(`AUTO`)에서 수주 수정 시 계획 동기화 후 상태(Task 4).

## File Structure
- Create: `domain/model/SalesLineStatus.java`(상태값 상수), `service/impl/SalesLineStatusRule.java`(순수 판정), `service/SalesLineStatusService.java`, `service/impl/SalesLineStatusServiceImpl.java`, `domain/repository/SalesLineStatusDAO.java`, `mapper/.../EgovSalesLineStatus_SQL_postgresql.xml` (모두 `sales/order/status` 하위).
- Modify: 출하/계획/명세서/마감/수주 서비스 구현체 5개와 해당 단위 테스트 생성자 호출.
- Create(test): `.../order/status/service/impl/SalesLineStatusRuleTest.java`, `SalesLineStatusFlowPostgresIntegrationTest.java`, `SalesFlowPostgresTestSupport.java`.
- Create(DB): `20261204_002_seed_sales_line_status_codes.sql`, `20261204_003_backfill_sales_order_line_status.sql`, 각 롤백·변경이력 md (양쪽 폴더).

---

### Task 1: 상태 공통코드 시드 + 기존 라인 보정 SQL

**Files:** Create DB 파일 6종(양쪽 폴더 복사본 포함), Modify `docs/database/db-schema.md`.

**Interfaces:** Produces: 공통코드 그룹 `SALES_LINE_STATUS`(테넌트별, `code_lock_yn='Y'`, 사용 Y) 항목 `대기`(10) `출하계획`(20) `부분출하`(30) `출하완료`(40) `명세서발행`(50) `매출마감`(60)(코드=표시값=한글 그대로, `sort_order` 10 간격). Task 3이 이 값을 사용한다.

- [ ] **Step 1: 사전 조사** — 읽기 전용 MCP `describe_table`로 `tb_common_code_group`/`tb_common_code_item` 현재 컬럼·제약을 확인하고, 선례 `20261203_004_seed_work_standard_common_codes.sql`의 시드 형식(테넌트별 INSERT ... SELECT, 멱등)을 따른다.
- [ ] **Step 2: `…_002_seed_sales_line_status_codes.sql`** 작성(멱등: 존재하면 건너뜀, 활성 전 테넌트 대상). `…_002_rollback.sql`은 항목→그룹 순 삭제(참조 없음 확인 조건 포함).
- [ ] **Step 3: `…_003_backfill_sales_order_line_status.sql`** 작성 — 위 규칙을 SQL로 동일하게 적용해 기존 라인 `line_status`를 보정. 롤백은 보정 대상 행을 `대기`로 되돌리되 업무 DB 사전 조회 시 11행 모두 `대기`였음을 변경이력 md에 기록한다. 규칙 중복이므로 md에 "규칙 변경 시 두 곳 동기화" 경고 기록.
- [ ] **Step 4: 격리 DB 적용** — PgRun(`sql` 모드)로 002, 003 적용. 확인: `select group_code, code_lock_yn from tb_common_code_group where group_code='SALES_LINE_STATUS'`가 잠금 `Y`, 항목 6건. 롤백 후 재적용으로 멱등 확인.
- [ ] **Step 5:** 변경이력 md(날짜/내용/대상/영향/롤백) 작성, 양쪽 `20261204` 폴더 동일 복사, `db-schema.md`에 그룹·시드 서술 반영(업무 DB는 "미적용, 작성만").

### Task 2: 순수 판정 규칙 (TDD)

**Files:** Create `SalesLineStatus.java`, `SalesLineStatusRule.java`, Test `SalesLineStatusRuleTest.java`.

**Interfaces:** Produces: `SalesLineStatus` 상수 `WAITING="대기"`, `PLANNED="출하계획"`, `PARTIAL="부분출하"`, `SHIPPED="출하완료"`, `STATEMENT_ISSUED="명세서발행"`, `CLOSED="매출마감"`; `static String SalesLineStatusRule.resolve(BigDecimal orderQty, BigDecimal shippedQty, boolean hasActivePlan, BigDecimal statementedQty, BigDecimal closedQty)`; `static String SalesLineStatusRule.deriveHeader(Collection<String> lineStatuses)` → `"출하완료"` 또는 `"수주등록"`(빈 컬렉션은 null).

- [ ] **Step 1: RED** — 테스트 작성: 대기, 계획만 있음→출하계획, 부분출하(계획 유무 무관), 전량 출하→출하완료, 전량+명세서 합계 충족→명세서발행, 명세서 일부만→출하완료, 전량 마감→매출마감, 마감이 명세서보다 우선, 초과출하(shipped>order) 정상 판정, null 수량은 0 취급, `deriveHeader` 전부 완료군→`출하완료`/하나라도 미완→`수주등록`/빈 입력→null. 실행해 클래스 없음으로 실패 확인.
- [ ] **Step 2: GREEN** — 위 시그니처로 최소 구현(BigDecimal `compareTo`, scale 무시).
- [ ] **Step 3:** `mvn -q test -Dtest=SalesLineStatusRuleTest` 통과 확인.

### Task 3: 집계 SQL + 재계산 서비스 + 흐름 통합 테스트 기반

**Files:** Create `SalesLineStatusService/Impl`, `SalesLineStatusDAO`, Mapper XML, `SalesFlowPostgresTestSupport`, `SalesLineStatusFlowPostgresIntegrationTest`.

**Interfaces:** Consumes: Task 2 규칙. Produces: `void SalesLineStatusService.recalculate(Long tenantId, String userId, Collection<Long> salesOrderIds) throws Exception` — 호출한 트랜잭션에 참여(`@Transactional(propagation=MANDATORY)`는 쓰지 않고 `REQUIRED`), 빈 입력은 무시.

- [ ] **Step 1: 테스트 기반(RED 준비)** — `SalesFlowPostgresTestSupport`: 환경변수 DataSource(검증 정규식·비 postgres 계정), MyBatis `SqlSessionFactory`로 `sales` Mapper XML과 `common` 필요 Mapper 로드(선례 `WorkStandardHttpTransactionPostgresIntegrationTest.Config` 방식), 고정 테스트 테넌트(예: 7100)의 데이터를 FK 역순으로 삭제하는 `@BeforeEach` 정리, 테넌트·사용자·거래처·납품처·자재·`SALES_LINE_STATUS` 코드 시드 헬퍼, 실제 서비스 빈(수주·계획·출하·명세서·마감)을 생성하는 설정. 시드 헬퍼는 격리 DB에만 쓴다.
- [ ] **Step 2: RED** — 통합 테스트 작성(각 테스트는 수주 등록 후 서비스 API로 단계 진행, 라인별 `line_status`와 헤더 `status`를 DB에서 읽어 단언): (a) 정상 단일 라인: 등록 `대기`→계획 `출하계획`→출하 전량 `출하완료`+헤더 `출하완료`→명세서 `명세서발행`→마감 `매출마감`. (b) 2라인 수주에서 한 라인만 출하 → 그 라인만 `부분출하`/`출하완료`, 헤더 `수주등록` 유지. (c) 분할 계획(2건) → 분할 출하(2건) → 출하별 명세서: 첫 출하만 명세서 시 `부분출하`/`출하완료` 구간 값 확인, 모두 발행 시 `명세서발행`. (d) 일부 출하만 마감 → 전량 출하된 라인은 `명세서발행`/`출하완료` 유지(Review Focus 3). 이 시점은 재계산이 아직 호출되지 않아 실패해야 한다 — 실패 메시지가 "기대 상태 불일치"인지 확인.
- [ ] **Step 3: GREEN(서비스)** — Mapper: ① 대상 수주 라인별 `order_qty`, `shipped_qty`, 활성 계획 상세 존재, 활성 출하 중 명세서 걸린 수량 합, 마감 수량 합을 한 번에 조회(`FOR UPDATE` 없음, 호출자가 이미 수주 행 잠금), ② 라인 `line_status` 갱신(값이 바뀔 때만), ③ 헤더 `status` 갱신(`수주등록`/`출하완료` 상태 헤더만, `취소`·생산 불변). 구현체가 규칙으로 라인을 판정하고 헤더를 유도한다. 이 단계에서는 직접 `recalculate`를 호출하는 서비스 단위 테스트(Mockito DAO)로 "바뀐 라인만 갱신", "취소 헤더 불변", "빈 입력 무시"를 먼저 RED→GREEN.
- [ ] **Step 4:** 흐름 테스트 Step 2는 Task 4 연결 후 GREEN이 된다(여기서는 `recalculate` 직접 호출 보조 시나리오 한 건만 GREEN 확인).

### Task 4: 이벤트 연결

**Files:** Modify `SalesDeliveryPlanServiceImpl`, `SalesDeliveryServiceImpl`, `SalesStatementServiceImpl`, `RevenueClosingServiceImpl`, `SalesOrderServiceImpl` + 그들의 단위 테스트 생성자 호출(8파일, Mockito `mock(SalesLineStatusService.class)` 주입).

**Interfaces:** Consumes: `recalculate`. 호출 지점(쓰기 성공 후, 이력 기록 전/후 무관, 같은 트랜잭션): 계획 `create`/`update`/`createAutomaticPlan`/`synchronizeAutomaticPlan`; 출하 `createDelivery`/`updateDelivery`/`deleteDelivery`(영향받은 `salesOrderId` 집합); 명세서 `create(…)`/`createBatch`/`delete`(출하 상세→수주 ID 조회 필요, 삭제는 `clearSourceDetailLinks` 전에 수주 ID 확보); 마감 `close`; 수주 `updateOrder`(라인 재생성 후). 수주 `createOrder`는 초기값 `대기` 유지(재계산 불필요, 단 AUTO 계획 생성 후 호출).

- [ ] **Step 1: RED** — Task 3 통합 테스트를 실행해 단계별 실패를 확인하고, 각 서비스 단위 테스트에 "쓰기 성공 후 `recalculate`가 영향 수주 ID로 호출된다 / 쓰기 실패 시 호출되지 않는다" 케이스 추가.
- [ ] **Step 2: GREEN** — 생성자 인자 추가 및 호출 삽입. 명세서·마감에서 수주 ID는 출하 상세→`sales_order_id` 조회 DAO 메서드를 기존 DAO에 최소 추가(`selectOrderIdsByDeliveryDetailIds`).
- [ ] **Step 3:** 통합 테스트(a)~(d), 기존 단위 테스트 전체(`mvn -q test -Dtest="Sales*Test,Revenue*Test"`) 통과.

### Task 5: 수주 삭제 복구 + 삭제 차단 점검·보강 (테스트로 확정)

**결정(사용자, 2026-12-04):** 수주 삭제는 "출하에 쓰인 계획·출하가 있는 경우만" 차단한다. 미사용 계획(분할 포함)은 수주 삭제 때 해당 수주의 계획 줄만 정리하고, 계획 헤더에 줄이 남지 않으면 헤더를 소프트 삭제하며, 다른 수주 줄이 남은 헤더는 유지한다. 계획 삭제 API는 만들지 않는다. 차단 메시지: "출하된 계획이 있어 삭제할 수 없습니다. 출하를 먼저 삭제해 주세요."

**Files(추가):** Modify `EgovSalesOrderCreate_SQL_postgresql.xml`(`countPlanReferences` 교체·계획 정리 SQL 추가), `SalesOrderDAO`, `SalesOrderServiceImpl.deleteOrder`, `SalesOrderServiceImplTest`, `SalesOrderTenantScopeMapperTest`.

- [ ] **Step 0a: RED** — 통합 테스트: AUTO 테넌트로 수주 등록(자동 계획 생성) 후 `deleteOrder` 호출이 성공해야 한다. 현재는 `column does not exist`로 실패함을 확인한다. 같은 테스트로 분할 케이스(수정으로 한 라인을 계획 2줄로 분할, 둘 다 미사용)→삭제 성공, 계획 줄과 빈 헤더 정리 확인; 한 줄이 출하에 쓰인 분할 → 409 + 위 메시지; 계획 헤더에 다른 수주 줄이 섞인 경우(MANUAL 다수 수주 계획) → 이 수주 줄만 삭제되고 헤더 유지, 다른 수주 계획 불변.
- [ ] **Step 0b: GREEN** — `countPlanReferences`를 "이 수주의 계획 상세 중 `delivered_qty>0` 또는 출하 상세 참조가 있는 줄 수"로 교체(상세 기준, `use_at='Y'` 헤더만). 삭제 시 이 수주의 미사용 계획 상세를 삭제하고 줄이 없어진 활성 헤더를 소프트 삭제하는 SQL·DAO 메서드 추가, `deleteOrder`가 소프트 삭제 직전 같은 트랜잭션에서 호출(계획 변경 이력은 기존 `history` 계약에 따라 `SALES_DELIVERY_PLAN` 수정/삭제로 기록 — 기존 이력 테스트와 충돌 여부 확인). `countDeliveryReferences`·`countShippedDetails` 가드는 유지한다.
- [ ] **Step 0c:** 단위 테스트(`SalesOrderServiceImplTest.softDeletesOnlyEditableOrders` 등)와 `SalesOrderTenantScopeMapperTest`의 쿼리 이름 목록을 새 구조에 맞게 갱신하고, mock이 가리던 SQL 오류를 격리 DB 통합 테스트로 회귀 검증한다. 결과 문서에 "원인/재현/해결/회귀"를 기록한다.


**Files:** Modify 필요 시 `SalesDeliveryServiceImpl.deleteDelivery/updateDelivery`, `SalesStatementServiceImpl.delete`, 수주 삭제 경로, Mapper(조건 추가); Test `SalesLineStatusFlowPostgresIntegrationTest`(또는 `SalesDeleteGuardFlowPostgresIntegrationTest`).

- [ ] **Step 1: 점검 테스트(현 동작 측정)** — 각 조합을 실제 흐름 데이터로 실행해 결과(차단 여부와 이후 라인 상태)를 기록한다: ① 미사용 계획(분할 포함)이 있는 수주 삭제(Step 0 결정으로 허용), ② 출하 있는 수주 삭제(차단), ③ 계획 있는데 출하 삭제 후 계획 잔량 복원, ④ 활성 명세서가 있는 출하 삭제, ⑤ 마감된 출하 삭제, ⑥ 마감된 출하 상세를 가진 명세서 삭제, ⑦ 명세서 있는 출하 수정(수량 변경), ⑧ 분할 출하 중 일부만 삭제, ⑨ 수주 취소·헤더 `출하완료` 수주의 수정·삭제.
- [ ] **Step 2: RED 확정** — 기대(결정): ④⑤⑥⑦은 409 + 한국어 메시지로 차단(활성 명세서/마감이 걸린 출하·명세서는 하위 단계를 먼저 취소해야 함), ②⑨는 차단, ①은 Step 0 결과대로 허용, ③⑧은 허용 후 상태가 규칙대로 복귀. 현재 차단되지 않는 항목은 실패하는 테스트로 남긴다. 기대는 이 결정이 사양서에 기록된 값이며, 측정 결과가 다르면 사양서 근거로 판단한다(기존 사용자 흐름을 막는 변경이면 결과 문서에 근거와 함께 기록).
- [ ] **Step 3: GREEN** — 차단 가드 최소 구현(출하 삭제/수정 시 `hasActiveStatement`·`revenue_closed_at` 검사 SQL 추가, 명세서 삭제 시 마감 검사). 상태 일관성 테스트로 차단 시 라인 상태 불변 확인.
- [ ] **Step 4:** 이력/댓글 계약 불변 확인(`SalesDeliveryServiceHistoryTest` 등 기존 이력 테스트 통과).

### Task 6: 진행 현황 표시 범위 확인

**Files:** Modify 필요 시 `EgovSalesOrderStatus_SQL`(이미 `line_status`를 반환·필터), 프론트 수주현황 화면 표시.

- [ ] **Step 1:** 수주현황 화면이 `lineStatus`를 이미 표시·필터하는지 `frontend/src/pages/sales/order/status` 코드와 테스트로 확인하고, 상태 필터 옵션이 `SALES_LINE_STATUS` 공통코드를 쓰도록 연결되는지 확인. 이미 충족하면 변경 없이 결과 문서에 기록, 부족하면 최소 수정(별도 사양서 항목, F1-Grid 영향 시 F1-GRID.md 갱신). 수정이 생기면 해당 프론트 테스트 RED→GREEN.

### Task 7: 문서·최종 검증

- [ ] **Step 1:** `docs/plan/20261204/20261204_006_영업라인상태관리_계획서.md`, `docs/spec/20261204/20261204_006_영업라인상태관리_상세사양서.md`(규칙, 호출 지점, 차단 결정, 보정 SQL) 작성, 링크는 날짜 폴더 기준.
- [ ] **Step 2:** `mvn test`(통합 테스트는 환경변수 주입해 격리 DB로 1회 실행, 실행 근거 기록), `javac --release 8` 호환 컴파일, 프론트 변경이 있으면 `npm run build`와 관련 테스트. 실패는 이름과 함께 결과 문서에 기록.
- [ ] **Step 3:** `docs/result/20261204/sales-line-status/result.md` — 흐름별 점검표(조합·결과·보강), 격리 DB 구조 대조(제약 116/FK 42/인덱스 100/컬럼 451), 미확인·한계(업무 DB 미적용, 재계산 규칙 SQL 이중화), 복사용 커밋 제목/내용. `AGENTS.md` 체크리스트 재검증.
- [ ] **Step 4:** 최종 fresh 리뷰 1회(가장 강한 모델), Critical/Important는 한 번의 수정 패스에서 RED→GREEN으로 처리, Minor는 보고.
