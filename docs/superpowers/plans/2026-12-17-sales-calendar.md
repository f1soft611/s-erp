# 영업 종합캘린더 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 영업관리 최상위 메뉴 "영업 종합캘린더"에서 출하계획과 수주납기를 달력·업체별 타임라인으로 보고, 출하→거래명세서→매출마감 진행 상태(없음/일부/전체)를 확인하는 조회 전용 화면을 만든다.

**Architecture:** 백엔드에 읽기 전용 통합 조회 API(`/api/v1/sales/calendar`)를 신설한다. SQL이 계획·수주 라인별 집계값(출하합계, 납품 건수, 명세서 연결 건수, 마감 건수)을 가져오고, 서비스가 한 곳(`SalesCalendarStatusRules`)에서 상태 판정·필터·요약을 계산한다. 프론트는 응답 1회를 달력(FullCalendar)·타임라인(MUI Table)·상세 패널이 공유한다.

**Tech Stack:** Spring Boot/eGovFrame(Java 8 호환) + MyBatis(EgovAbstractMapper), PostgreSQL, React 19 + TypeScript + MUI, `@fullcalendar/react|core|daygrid|timegrid|interaction`(MIT), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-sales-calendar-design.md`

## Global Constraints

- 조회 전용. 기존 테이블·API·화면 동작을 바꾸지 않는다. 신규 테이블·컬럼 없음.
- 메뉴명 "영업 종합캘린더", 메뉴 코드 `SALES_CALENDAR`, URL `/sales/calendar`, 영업관리(SALES) 최상위 단독, `sort_order = -1`, 권한은 `SALES_DELIVERY_PLAN_STATUS` 복제.
- 수주납기는 품목 라인(`tb_sales_order_dt.delivery_dt`) 기준. `delivery_dt`가 null인 라인은 제외한다.
- 명세서·매출마감 상태는 `NONE`/`PARTIAL`/`ALL`. 출하 상태는 `PLANNED`/`PARTIAL`/`DONE`, 지연(`late`)은 별도 플래그.
- 지연 = 예정일 < 오늘 이고 출하 상태가 `DONE`이 아님(부분출하 포함). 요약 카드: 전체 = 예정 + 완료, 지연은 예정의 부분집합.
- 데이터 합치기·상태 판정·요약 집계는 백엔드에서만 한다. 프론트는 판정하지 않고 표시만 한다.
- 조회 기간 상한 93일(초과·역전·형식 오류는 400). 날짜는 `yyyy-MM-dd` 문자열로 주고받고 프론트에서 `Date` UTC 변환을 하지 않는다.
- Java 8 호환(`List.of`, `String.isBlank`, `var`, `Stream.toList` 금지). 테넌트는 `LoginVO.getTenantId()`로 항상 제한.
- FullCalendar 무료 패키지만(Premium·Resource Timeline 금지). 새 UI 라이브러리 추가 금지.
- 소스 위치: 프론트 `frontend/src/pages/sales/calendar/`, 백엔드 `egovframework/let/sales/calendar/`, Mapper `mapper/let/sales/calendar/`, 테스트 `src/test/java/.../sales/calendar/`.
- 프론트 공통 규칙: `PageLoadBoundary`+`useInitialLoadState`(첫 조회 서버 연결 실패), `PageMessageSlot`(상단 메시지 1개), 공통 상세 패널에는 댓글·이력 규칙(UI-007/008)이 있으나 이 화면은 새 문서 종류를 만들지 않으므로 `PostDetailPanel`을 쓰지 않는다(자체 읽기 전용 패널).
- 빌드·재기동·테스트는 `scripts/`로. 커밋은 사용자가 요청하기 전에는 만들지 않는다(각 Task 끝은 `git status`로 변경 범위 확인).
- 중앙 DB 적용은 오너만 한다. seed는 스크립트까지만 작성한다.
- 단계가 끝날 때마다 `PROGRESS.md`를 갱신한다.

## Review Focus

- 납품이 0건인 계획: 명세서·마감 `NONE`, 0으로 나누지 않는다 (Task 1).
- 출하합계가 계획수량을 초과: `DONE`, 잔량은 0으로 고정(음수 금지) (Task 1).
- 명세서 상세가 납품 1행에 여러 개이거나 계획이 여러 납품과 조인될 때 수량·건수 중복 집계(팬아웃) 금지 (Task 2).
- 기간 역전·93일 초과·형식 오류는 400, 결과 0건이면 빈 상태 안내 (Task 3, 5).
- `delivery_dt` null 라인 제외, 문자열 날짜가 시간대 때문에 하루 밀리지 않음 (Task 2, 4).

## File Structure

| 파일 | 책임 |
|---|---|
| `backend/.../sales/calendar/domain/model/SalesCalendarSearchVO.java` | 조회 조건 |
| `.../domain/model/SalesCalendarEventVO.java` | 일정 1건(계획/수주납기 공통, `kind`로 구분) |
| `.../domain/model/SalesCalendarSummaryVO.java`, `SalesCalendarResultVO.java` | 요약, 응답(events+summary) |
| `.../domain/model/SalesCalendarLinkedDeliveryVO.java` | 상세의 연결 납품 행 |
| `.../service/impl/SalesCalendarStatusRules.java` | 상태 판정 순수 함수(Clock 주입 가능) |
| `.../domain/repository/SalesCalendarDAO.java` + `mapper/let/sales/calendar/EgovSalesCalendar_SQL_postgresql.xml` | 집계 SQL |
| `.../service/SalesCalendarService.java`, `service/impl/SalesCalendarServiceImpl.java` | 검증·판정·필터·요약 |
| `.../controller/SalesCalendarApiController.java` | `/api/v1/sales/calendar` |
| `frontend/src/pages/sales/calendar/types/salesCalendar.types.ts` | 응답·필터 타입 |
| `.../services/salesCalendar.service.ts` | API 호출 |
| `.../data/salesCalendarView.ts` | 색상 매핑·FullCalendar 이벤트 변환·타임라인 행 구성(순수) |
| `.../hooks/useSalesCalendarData.ts` | 조회 상태·필터·선택 |
| `.../components/*` | 필터, 요약 카드, 달력, 타임라인, 상세 패널 |
| `.../SalesCalendarPage.tsx` | 화면 조립 |

---

### Task 1: 문서 선행 + 상태 판정 규칙(백엔드 순수 로직)

**Files:**
- Create: `docs/directions/20261217/20261217_NNN_영업종합캘린더_작업지시서.md` (채팅으로 받은 지시서 원문 + 대화 확정 사항 요약; NNN은 해당 폴더 다음 번호)
- Create: `docs/plan/20261217/20261217_NNN_영업종합캘린더_계획서.md`, `docs/spec/20261217/20261217_NNN_영업종합캘린더_상세사양서.md` (설계 문서 `docs/superpowers/specs/2026-12-17-sales-calendar-design.md`를 AGENTS.md 규칙 형식으로 옮기고 이 플랜의 Interfaces를 API 계약으로 인용)
- Create: `backend/src/main/java/egovframework/let/sales/calendar/service/impl/SalesCalendarStatusRules.java`
- Test: `backend/src/test/java/egovframework/let/sales/calendar/service/impl/SalesCalendarStatusRulesTest.java`

**Interfaces:**
- Produces (모두 `static`, 패키지 `egovframework.let.sales.calendar.service.impl`):
  - `String shipmentStatus(BigDecimal planned, BigDecimal shipped)` → `"PLANNED"|"PARTIAL"|"DONE"`
  - `boolean isLate(LocalDate eventDate, LocalDate today, String shipmentStatus)`
  - `String triState(int total, int hit)` → `"NONE"|"PARTIAL"|"ALL"`
  - `BigDecimal remaining(BigDecimal planned, BigDecimal shipped)` (0 미만이면 0)
  - `boolean isOrderLineLate(LocalDate dueDate, LocalDate today, BigDecimal orderQty, BigDecimal shippedQty, boolean closedOrCancelled)`

- [ ] **Step 1: 문서 3종을 날짜 폴더에 작성한다.** 사양서에는 설계 문서 4장(상태 규칙)·5장(API)과 아래 Task 3의 응답 필드 표를 그대로 포함한다. 문서 파일명은 `YYYYMMDD_NNN_제목_문서유형.md` 규칙.
- [ ] **Step 2: Write the failing test** — `SalesCalendarStatusRulesTest`에 다음 검증을 JUnit으로 작성:
  - `shipmentStatus(100, 0)=="PLANNED"`, `(100, 60)=="PARTIAL"`, `(100, 100)=="DONE"`, `(100, 130)=="DONE"`(초과), `(0, 0)=="DONE"`이 아니라 계획수량 0은 `PLANNED`(계획수량 0 이하는 `PLANNED`로 고정)
  - `remaining(100, 130)==0`, `remaining(100, 60)==40`
  - `isLate(어제, 오늘, "PLANNED")==true`, `("PARTIAL")==true`, `("DONE")==false`, `(오늘, 오늘, "PLANNED")==false`
  - `triState(0, 0)=="NONE"`(납품 0건), `(3, 0)=="NONE"`, `(3, 1)=="PARTIAL"`, `(3, 3)=="ALL"`
  - `isOrderLineLate(어제, 오늘, 100, 60, false)==true`, 출하 ≥ 수주수량이면 false, `closedOrCancelled=true`면 false
- [ ] **Step 3: Run** `bash scripts/test-backend.sh -Dtest=SalesCalendarStatusRulesTest` — Expected: FAIL(컴파일 오류, 클래스 없음)
- [ ] **Step 4: Implement `SalesCalendarStatusRules`** (final class, private 생성자, Java 8). `BigDecimal` 비교는 `compareTo`.
- [ ] **Step 5: Run** 같은 명령 — Expected: PASS
- [ ] **Step 6: `PROGRESS.md` 갱신, `git status`로 변경 범위 확인(커밋하지 않음)**

---

### Task 2: 집계 SQL(Mapper·DAO·VO)

**Files:**
- Create: `.../sales/calendar/domain/model/SalesCalendarSearchVO.java`, `SalesCalendarEventVO.java`, `SalesCalendarLinkedDeliveryVO.java`
- Create: `.../sales/calendar/domain/repository/SalesCalendarDAO.java`
- Create: `backend/src/main/resources/egovframework/mapper/let/sales/calendar/EgovSalesCalendar_SQL_postgresql.xml`
- Test: `backend/src/test/java/egovframework/let/sales/calendar/mapper/SalesCalendarMapperTest.java`

**Interfaces:**
- Consumes: 기존 `SalesDeliveryPlanMapperTest`의 Mapper 테스트 구성 방식을 따른다. 컬럼 확인 대상: `tb_sales_delivery_plan_dt`, `tb_sales_delivery_plan_hd`(계획번호 컬럼 확인), `tb_sales_delivery_dt`, `tb_sales_statement_dt`, `tb_sales_order_hd/dt`, `tb_customer_info`, `tb_material_info`. 구현 전에 `s-erp-postgresql-readonly` MCP `describe_table`로 계획 헤더·품목 컬럼명을 확인하고 결과 문서에 근거를 남긴다. 기존 `EgovSalesDeliveryPlan_SQL_postgresql.xml`의 `selectPlanStatus`를 조인 방식 참고용으로 읽는다.
- Produces:
  - `SalesCalendarSearchVO`: `Long tenantId; String startDate; String endDate; String include; Long customerId; String itemKeyword; String orderNo; String shipmentStatus; String statementStatus; String closingStatus;` (+getter/setter)
  - `SalesCalendarEventVO`: `String kind("PLAN"|"ORDER_DUE"); Long eventId; String eventDate; String planNo; String orderNo; Long salesOrderId; Long salesOrderDetailId; Long customerId; String customerName; String materialCode; String materialName; String unit; BigDecimal qty; BigDecimal shippedQty; BigDecimal remainingQty; String shipmentStatus; boolean late; String statementStatus; String closingStatus; boolean hasPlan; int deliveryCount; int statementedCount; int closedCount; boolean closedOrCancelled; String remark;` (SQL은 앞 3개 건수 + 합계 + 원값을 채우고 상태 문자열·late·remainingQty는 서비스가 채운다)
  - `SalesCalendarLinkedDeliveryVO`: `Long salesDeliveryDetailId; String deliveryNo; String deliveryDt; BigDecimal deliveryQty; String statementNo; boolean closed;`
  - DAO: `List<SalesCalendarEventVO> selectPlanEvents(SalesCalendarSearchVO)`, `List<SalesCalendarEventVO> selectOrderDueEvents(SalesCalendarSearchVO)`, `SalesCalendarEventVO selectPlanEvent(Map)`, `SalesCalendarEventVO selectOrderDueEvent(Map)`, `List<SalesCalendarLinkedDeliveryVO> selectLinkedDeliveries(Map)`, `List<SalesCalendarEventVO> selectPlansOfOrderLine(Map)` (파라미터 키 `tenantId`, `eventId`)

- [ ] **Step 1: Write the failing test** — `SalesCalendarMapperTest`: 기존 Mapper 테스트처럼 MyBatis 설정을 로드해 다음을 검증(테스트 데이터는 테스트 DB/인메모리 방식이 기존 테스트와 같은 방식일 때만; 같은 방식이 DB 연결을 요구하면 SQL 문자열 정적 검증으로 대체하고 그 사실을 결과 문서에 적는다):
  - `selectPlanEvents`가 명세서 상세 2행이 달린 납품 1건을 가진 계획에서 `deliveryCount==1`, `statementedCount==1`, `shippedQty`가 납품수량 1회분(팬아웃 없음)
  - 납품 0건 계획은 `shippedQty==0`, 세 건수 모두 0
  - `selectOrderDueEvents`가 `delivery_dt is null` 라인을 반환하지 않음, 다른 테넌트 행을 반환하지 않음
- [ ] **Step 2: Run** `bash scripts/test-backend.sh -Dtest=SalesCalendarMapperTest` — Expected: FAIL
- [ ] **Step 3: Write Mapper XML.** 계획 쿼리: `plan_dt BETWEEN startDate AND endDate`, 납품 합계·건수는 `tb_sales_delivery_dt`를 `sales_delivery_plan_detail_id`로 서브쿼리 집계(`SUM`, `COUNT(*)`), 명세서 연결 건수는 `COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM tb_sales_statement_dt s WHERE s.sales_delivery_detail_id = d.sales_delivery_detail_id AND s.tenant_id = d.tenant_id))`, 마감 건수는 `COUNT(*) FILTER (WHERE d.revenue_closed_at IS NOT NULL)`. 조인으로 행이 늘어나지 않도록 EXISTS/서브쿼리만 쓴다. 필터 `customerId`, `itemKeyword`(품목코드·이름 LIKE), `orderNo`는 SQL에서, 상태 필터는 서비스에서 처리. 수주납기 쿼리: `order_dt.delivery_dt` 범위, `delivery_dt IS NOT NULL`, 연결 계획 존재 여부(`hasPlan`)는 `EXISTS`, `closedOrCancelled`는 `line_status`/헤더 `status`의 완료·취소 코드(MCP로 실제 코드값을 확인해 반영). `<![CDATA[ ]]>`·`#{}` 바인딩만 사용(문자열 치환 `${}` 금지).
- [ ] **Step 4: Implement DAO** (`@Repository("salesCalendarDAO")`, `EgovAbstractMapper` 상속, 기존 `SalesDeliveryPlanDAO` 스타일).
- [ ] **Step 5: Run** 같은 명령 — Expected: PASS
- [ ] **Step 6: `git status` 확인(커밋하지 않음)**

---

### Task 3: 서비스·컨트롤러(API 계약)

**Files:**
- Create: `.../sales/calendar/domain/model/SalesCalendarSummaryVO.java`, `SalesCalendarResultVO.java`, `SalesCalendarPlanDetailVO.java`, `SalesCalendarOrderLineDetailVO.java`
- Create: `.../sales/calendar/service/SalesCalendarService.java`, `service/impl/SalesCalendarServiceImpl.java`
- Create: `.../sales/calendar/controller/SalesCalendarApiController.java`
- Test: `backend/src/test/java/egovframework/let/sales/calendar/service/impl/SalesCalendarServiceImplTest.java`, `.../controller/SalesCalendarApiControllerTest.java`

**Interfaces:**
- Consumes: Task 1 `SalesCalendarStatusRules`, Task 2 `SalesCalendarDAO`/VO.
- Produces:
  - `SalesCalendarSummaryVO`: `int totalPlans, scheduledPlans, completedPlans, latePlans, lateOrderLines`
  - `SalesCalendarResultVO`: `List<SalesCalendarEventVO> events; SalesCalendarSummaryVO summary;`
  - `SalesCalendarPlanDetailVO`: `SalesCalendarEventVO event; List<SalesCalendarLinkedDeliveryVO> deliveries;`
  - `SalesCalendarOrderLineDetailVO`: `SalesCalendarEventVO event; List<SalesCalendarEventVO> plans;`
  - `SalesCalendarService`: `SalesCalendarResultVO listEvents(Long tenantId, String userId, SalesCalendarSearchVO search)`, `SalesCalendarPlanDetailVO getPlanDetail(Long tenantId, String userId, Long planDetailId)`, `SalesCalendarOrderLineDetailVO getOrderLineDetail(Long tenantId, String userId, Long orderDetailId)`. 서비스 구현은 `Clock`을 생성자 주입받는다(기본 `Clock.systemDefaultZone()`).
  - API(컨트롤러 `@RequestMapping("/api/v1/sales/calendar")`, 기존 `SalesDeliveryPlanApiController`와 같은 `ResultVO`/`requireAuthenticated` 패턴): `GET /events` → `values.items`가 아니라 `values.events`, `values.summary`; `GET /plans/{planDetailId}` → `values.item`; `GET /order-lines/{orderDetailId}` → `values.item`. 읽기 권한 검사는 기존 영업 조회 컨트롤러 방식(메뉴 READ 권한 필터/인터셉터)을 확인해 같은 방식으로 `SALES_CALENDAR` 메뉴에 적용한다.
  - 필터 규칙: `include` 기본 `PLAN,ORDER_DUE`. `shipmentStatus`는 `PLANNED|PARTIAL|DONE|LATE`(LATE는 `late==true`), 상태 필터는 PLAN 일정에만 적용하고 ORDER_DUE는 `include`·고객·품목·수주번호만 적용.
  - 요약: `include`에 PLAN이 없으면 plan 카운트 0. `scheduledPlans = totalPlans - completedPlans`, `completedPlans = shipmentStatus==DONE`, `latePlans = late==true`, `lateOrderLines`는 ORDER_DUE 중 `late==true`.

- [ ] **Step 1: Write the failing tests** — 서비스 테스트(Mockito로 DAO 목, 고정 `Clock` 2026-12-17):
  - 계획 3건(출하 0/60/100, 계획수량 100, 예정일 어제·오늘·내일)에서 `summary`가 `total=3, scheduled=2, completed=1, late=1`이고 `events[0].late==true`, 부분출하 건은 `PARTIAL`
  - 납품 0건 계획의 `statementStatus=="NONE"`, `closingStatus=="NONE"`; 납품 3건 중 명세서 1건 → `PARTIAL`, 3건 → `ALL`
  - 출하 130/계획 100의 `remainingQty==0`
  - `statementStatus=PARTIAL` 필터가 해당 계획만 남기고 요약도 필터 후 값으로 계산
  - `include=ORDER_DUE`이면 `selectPlanEvents`를 호출하지 않음(`verify never`)
  - `startDate > endDate`, 형식 오류(`2026-13-40`), 93일 초과 → `ResponseStatusException` 400; 정확히 93일은 허용
  - 컨트롤러 테스트: 인증 없음 → 401, 정상 → `events`·`summary` 키 존재, 다른 테넌트 id 요청 시 서비스에 `user.getTenantId()`만 전달됨
- [ ] **Step 2: Run** `bash scripts/test-backend.sh -Dtest='SalesCalendar*Test'` — Expected: FAIL
- [ ] **Step 3: Implement service** (`@Service("salesCalendarService")`; 날짜 파싱은 `LocalDate.parse` + 형식 정규식 검사; `eventDate`는 문자열 유지; 두 쿼리 결과를 합쳐 `eventDate`, `kind`, `eventId` 순 정렬). 상세 조회에서 대상이 없거나 다른 테넌트면 404.
- [ ] **Step 4: Implement controller**
- [ ] **Step 5: Run** 같은 명령 — Expected: PASS
- [ ] **Step 6: Java 8 호환 확인** — `javac --release 8`(AGENTS의 백엔드 규칙)으로 변경 운영 코드 컴파일, 결과를 결과 문서에 기록. `bash scripts/build-backend.sh` 성공 확인.
- [ ] **Step 7: `git status` 확인(커밋하지 않음)**

---

### Task 4: 프론트 의존성·타입·서비스·순수 변환 로직

**Files:**
- Modify: `frontend/package.json`, `frontend/package-lock.json` (FullCalendar 5개 패키지)
- Create: `frontend/src/pages/sales/calendar/types/salesCalendar.types.ts`, `services/salesCalendar.service.ts`, `data/salesCalendarView.ts`
- Test: `frontend/tests/sales-calendar-view.test.ts`, `frontend/tests/sales-calendar-api.test.ts`

**Interfaces:**
- Produces (types): `SalesCalendarKind = 'PLAN'|'ORDER_DUE'`; `ShipmentStatus = 'PLANNED'|'PARTIAL'|'DONE'`; `TriState = 'NONE'|'PARTIAL'|'ALL'`; `SalesCalendarEvent`(Task 2 `SalesCalendarEventVO`와 같은 필드명, 수량은 `string | number`로 받아 기존 `apiGetWithExactDecimals` 관례 확인); `SalesCalendarSummary`; `SalesCalendarFilters { startDate; endDate; includePlan: boolean; includeOrderDue: boolean; customerId?: number; itemKeyword: string; orderNo: string; shipmentStatus: ''|ShipmentStatus|'LATE'; statementStatus: ''|TriState; closingStatus: ''|TriState }`.
- Produces (service): `fetchSalesCalendarEvents(filters: SalesCalendarFilters): Promise<{ events: SalesCalendarEvent[]; summary: SalesCalendarSummary }>`, `fetchPlanDetail(id: number)`, `fetchOrderLineDetail(id: number)`, `defaultSalesCalendarFilters(date = new Date()): SalesCalendarFilters`(당월 1일~말일, 로컬 날짜 문자열), `validSalesCalendarPeriod(filters): string | null`(오류 문구 또는 null, 93일 초과·역전 검사). 호출은 `shared/services/apiClient`의 기존 함수(`deliveryplan` 서비스의 방식 참고)로 `/api/v1/sales/calendar/events`.
- Produces (data): `eventColor(e: SalesCalendarEvent): { bg: string; fg: string; outlined: boolean }`(지연 빨강 > 마감 ALL 회색 > 명세서 ALL 보라 > DONE 초록 > PARTIAL 노랑 > 계획 파랑; ORDER_DUE는 `outlined: true`), `toFullCalendarEvents(events): EventInput[]`(`start`는 `eventDate` 문자열 그대로, `allDay: true`, `extendedProps: { source }`), `buildTimelineRows(events, days: string[]): { customerKey: string; customerName: string; planCount: number; planQty: number; cells: Record<string, SalesCalendarEvent[]> }[]`, `buildDailyTotals(events, days): Record<string, number>`(PLAN 수량만 합산), `daysBetween(start: string, end: string): string[]`(문자열 기반, `Date` UTC 변환 금지).

- [ ] **Step 1: 설치 전 확인** — `npm view @fullcalendar/react peerDependencies`로 React 19 지원 버전을 확인하고 지원 버전으로 5개 패키지(`@fullcalendar/react`, `core`, `daygrid`, `timegrid`, `interaction`)를 같은 버전으로 설치한다(`cd`를 쓰지 않고 `npm --prefix D:/f1soft/dev/react/S-ERP/frontend install ...`). 라이선스가 MIT인지 `package.json`의 license로 확인해 결과 문서에 기록.
- [ ] **Step 2: Write the failing tests** — `sales-calendar-view.test.ts`: `eventColor` 우선순위 표 전체, ORDER_DUE `outlined==true`, `daysBetween('2026-12-30','2027-01-02')`가 4일(월·연 경계), `toFullCalendarEvents`의 `start`가 입력 문자열과 동일(시간대 무변환), 같은 날·같은 고객 2건이 `cells`에 2건으로 쌓임, `buildDailyTotals`가 ORDER_DUE를 합산하지 않음. `sales-calendar-api.test.ts`: `validSalesCalendarPeriod`가 역전·94일·형식 오류에 문구 반환, 93일 null, `fetchSalesCalendarEvents`가 `includePlan=false,includeOrderDue=true`일 때 `include=ORDER_DUE`를 쿼리에 보냄, 빈 필터 값은 쿼리에서 생략.
- [ ] **Step 3: Run** `bash scripts/test-frontend.sh tests/sales-calendar-view.test.ts tests/sales-calendar-api.test.ts` — Expected: FAIL (모듈 없음)
- [ ] **Step 4: Implement** types/service/data (위 시그니처 그대로).
- [ ] **Step 5: Run** 같은 명령 — Expected: PASS
- [ ] **Step 6: `git status` 확인(커밋하지 않음)**

---

### Task 5: 조회 훅·검색 조건·요약 카드·페이지 골격

**Files:**
- Create: `.../calendar/hooks/useSalesCalendarData.ts`, `components/SalesCalendarFilters.tsx`, `components/SalesCalendarSummaryCards.tsx`, `SalesCalendarPage.tsx`
- Test: `frontend/tests/sales-calendar-page.test.tsx`

**Interfaces:**
- Consumes: Task 4 전부.
- Produces: `useSalesCalendarData(): { filters; setFilters; appliedFilters; search(): void; reset(): void; events; summary; loading; error: string | null; selected: SalesCalendarEvent | null; select(e: SalesCalendarEvent | null): void; view: 'calendar'|'timeline'; setView(v): void; loadState }` — 탭 전환은 재조회하지 않는다. 검색(조회) 버튼·기간 이동에서만 호출.
- Produces: `SalesCalendarPage`(props는 `SalesDeliveryPlanStatusPage`와 동일한 `selectedModule, currentMenuName, content, breadcrumbItems, selectedMenuPermissions`), named export `SalesCalendarPage`.

- [ ] **Step 1: 기준 화면 확인** — 같은 업무 동종 화면 `SalesDeliveryPlanStatusPage.tsx`의 제목 영역·검색 영역(`PageSearchArea` 등)·상단 메시지·여백을 읽고 같은 공통 컴포넌트를 쓴다. 기준 화면을 결과 문서에 명시.
- [ ] **Step 2: Write the failing test** — `sales-calendar-page.test.tsx`(`salesCalendar.service`를 `vi.mock`, 픽스처는 테스트 파일 안에서만 정의):
  - 첫 로드에 `fetchSalesCalendarEvents`가 정확히 1번 호출되고 요약 카드 숫자(전체·예정·완료·지연)가 응답 `summary` 값 그대로 표시
  - "수주납기" 체크 해제 후 조회 → 호출 인자 `includeOrderDue=false`이고 납기 지연 카드가 사라짐
  - 달력↔타임라인 탭을 3번 전환해도 호출 횟수 증가 없음
  - 기간을 94일로 입력 후 조회 → 호출하지 않고 검증 문구 표시
  - 응답 `events=[]` → 빈 상태 안내 문구, API 거부(일반 오류) → 상단 메시지, 첫 조회 `ApiNetworkError` → 본문 연결 실패 화면
  - 초기화 버튼이 당월 기본값으로 복원하고 다시 조회
- [ ] **Step 3: Run** `bash scripts/test-frontend.sh tests/sales-calendar-page.test.tsx` — Expected: FAIL
- [ ] **Step 4: Implement** 훅(중복 클릭 방지: `loading` 중 `search()` 무시; 응답 경합은 마지막 요청만 반영), 필터·카드 컴포넌트, 페이지 조립(`PageLoadBoundary`, `useInitialLoadState`, `PageMessageSlot`). 본문 탭 영역은 이 Task에서 `data-testid="sales-calendar-body"` 자리표시로 두고 Task 6·7에서 채운다.
- [ ] **Step 5: Run** 같은 명령 — Expected: PASS
- [ ] **Step 6: `git status` 확인(커밋하지 않음)**

---

### Task 6: 달력 뷰(FullCalendar)

**Files:**
- Create: `.../calendar/components/SalesCalendarCalendarView.tsx`
- Modify: `SalesCalendarPage.tsx`
- Test: `frontend/tests/sales-calendar-calendar-view.test.tsx`

**Interfaces:**
- Consumes: Task 4 `toFullCalendarEvents`, `eventColor`; Task 5 훅.
- Produces: `SalesCalendarCalendarView({ events, rangeStart, rangeEnd, onSelect, onRangeChange }: { events: SalesCalendarEvent[]; rangeStart: string; rangeEnd: string; onSelect(e: SalesCalendarEvent): void; onRangeChange(start: string, end: string): void })`. 월/주/일 전환 버튼, 이전/다음/오늘, 한국어 로케일, `dayMaxEvents`로 "+N건 더보기", 날짜 셀에 건수 뱃지, 일정 표시 = `출하처 품목 수량 상태`, ORDER_DUE는 `◆` 접두 + 테두리 스타일, 범례.

- [ ] **Step 1: Write the failing test** — jsdom에서 FullCalendar가 렌더되도록 `@fullcalendar/react` 렌더 후:
  - 월간 기본 렌더에 `events` 3건의 제목 텍스트가 보이고, ORDER_DUE 제목에 `◆`
  - "주"/"일" 버튼 클릭 시 `fc-timeGridWeek-view`/`fc-timeGridDay-view` 클래스가 나타남
  - 이전/다음/오늘 클릭 시 `onRangeChange`가 새 월의 시작·끝 문자열로 호출됨
  - 일정 클릭 시 `onSelect`가 해당 이벤트 객체로 호출됨
  - 같은 날 12건 → "더보기" 링크가 나타나고 모든 12건이 DOM에 동시에 렌더되지 않음
- [ ] **Step 2: Run** `bash scripts/test-frontend.sh tests/sales-calendar-calendar-view.test.tsx` — Expected: FAIL
- [ ] **Step 3: Implement** — `plugins=[dayGridPlugin, timeGridPlugin, interactionPlugin]`, `datesSet`에서 `onRangeChange`(문자열은 로컬 날짜 포맷 유틸 사용), 이벤트 색은 `eventColor`, `eventContent` 렌더로 제목 구성. 기간 이동으로 범위가 현재 조회 범위를 벗어나면 훅의 `search()`가 새 범위로 1회 조회(93일 이내인 월 단위만 이동 가능).
- [ ] **Step 4: 페이지에 연결** — 탭이 `calendar`일 때만 마운트.
- [ ] **Step 5: Run** 같은 명령 + Task 5 테스트 재실행 — Expected: PASS
- [ ] **Step 6: `git status` 확인(커밋하지 않음)**

---

### Task 7: 업체별 타임라인 뷰

**Files:**
- Create: `.../calendar/components/SalesCalendarTimelineView.tsx`
- Modify: `SalesCalendarPage.tsx`
- Test: `frontend/tests/sales-calendar-timeline-view.test.tsx`

**Interfaces:**
- Consumes: Task 4 `buildTimelineRows`, `buildDailyTotals`, `daysBetween`, `eventColor`.
- Produces: `SalesCalendarTimelineView({ events, startDate, endDate, onSelect }: { events: SalesCalendarEvent[]; startDate: string; endDate: string; onSelect(e: SalesCalendarEvent): void })` — MUI `Table`(sticky 첫 열), 날짜 헤더(요일, 주말·오늘 강조), 셀 안 일정 세로 적재, 하단 "일자별 출하계획 합계" 행(ORDER_DUE 제외), 가로 스크롤 컨테이너.

- [ ] **Step 1: Write the failing test**:
  - 고객 2곳·일정 4건에서 행 2개, 첫 열에 `건수 / 수량` 표시(PLAN만 집계)
  - 같은 고객·같은 날 2건이 같은 셀에 2개 렌더
  - 합계 행 값이 PLAN 수량 합이고 ORDER_DUE 수량은 더하지 않음
  - 막대 클릭 시 `onSelect` 호출, 키보드(Enter) 활성화 가능(`role="button"`)
  - 기간 31일일 때 날짜 열 31개, 컨테이너가 `overflow-x: auto`
  - 고객 200곳·일정 2,000건 렌더가 2초 이내(성능 회귀 가드, `performance.now()`)
- [ ] **Step 2: Run** `bash scripts/test-frontend.sh tests/sales-calendar-timeline-view.test.tsx` — Expected: FAIL
- [ ] **Step 3: Implement.** 행·셀 구성은 `buildTimelineRows`가 하고 컴포넌트는 표시만 한다. 고객 행이 100개를 넘으면 `useMemo`로 행 계산을 고정하고 셀 컴포넌트를 `React.memo`로 감싼다.
- [ ] **Step 4: 페이지에 연결** — 탭이 `timeline`일 때만 마운트.
- [ ] **Step 5: Run** 같은 명령 — Expected: PASS
- [ ] **Step 6: `git status` 확인(커밋하지 않음)**

---

### Task 8: 상세 패널

**Files:**
- Create: `.../calendar/components/SalesCalendarDetailPanel.tsx`
- Modify: `SalesCalendarPage.tsx`, `hooks/useSalesCalendarData.ts`(선택 시 상세 조회)
- Test: `frontend/tests/sales-calendar-detail-panel.test.tsx`

**Interfaces:**
- Consumes: Task 4 `fetchPlanDetail`, `fetchOrderLineDetail`; Task 3 응답 필드.
- Produces: `SalesCalendarDetailPanel({ event, onClose }: { event: SalesCalendarEvent; onClose(): void })`. PLAN: 4단계 진행 바(계획/출하/명세서/마감, 각 `없음·일부·전체` 문구), 항목(계획번호, 수주번호, 출하처, 품목, 예정일, 예정수량, 실제출하수량·최근 출하일, 명세서·마감 상태, 비고), 연결 납품 목록. ORDER_DUE: 수주번호/라인, 납기, 수주수량, 출하누계, 잔량, 연결 출하계획 목록, `hasPlan==false`이면 "출하계획 미등록". 오류는 패널 안 `Alert`로만 표시.
- 이동 버튼(수주·출하등록·출하계획·거래명세서·매출마감): 기존 메뉴 URL로 이동하는 링크. 사용자의 접근 가능 메뉴를 알 수 있는 기존 훅/컨텍스트를 `AppRouter`·`DashboardContent`에서 찾아 그 권한이 있는 대상만 노출하고, 알 수 있는 방법이 없으면 버튼을 숨기고 그 사실을 결과 문서에 기록한다(임의로 권한 API를 만들지 않는다).

- [ ] **Step 1: Write the failing test**:
  - PLAN `PARTIAL`(60/100) 선택 시 진행 바에 "출하 60/100", 명세서 "없음", 마감 "없음"
  - 명세서 `PARTIAL`, 마감 `ALL` 조합이 각각 올바른 문구로 표시(두 상태가 서로 영향 주지 않음)
  - ORDER_DUE 지연 건에서 잔량 40, 연결 계획 2건 목록, `hasPlan=false` 건에서 "출하계획 미등록"
  - 상세 API가 거부되면 패널 안에만 오류가 보이고 페이지 상단 메시지는 생기지 않음
  - 닫기 버튼이 `onClose` 호출, 다른 일정을 연속 선택하면 이전 요청 결과가 덮어쓰지 않음
- [ ] **Step 2: Run** `bash scripts/test-frontend.sh tests/sales-calendar-detail-panel.test.tsx` — Expected: FAIL
- [ ] **Step 3: Implement** (읽기 전용, 댓글·이력 섹션 없음 — Global Constraints의 사유).
- [ ] **Step 4: Run** 같은 명령 + Task 5~7 테스트 전체 — Expected: PASS
- [ ] **Step 5: `git status` 확인(커밋하지 않음)**

---

### Task 9: 메뉴 연결 + 메뉴 seed

**Files:**
- Modify: `frontend/src/pages/dashboard/components/dashboardPages.ts`(`SalesCalendarPage` lazyPage 추가), `frontend/src/pages/dashboard/components/DashboardContent.tsx`(sales 모듈 분기 추가), `frontend/src/pages/dashboard/services/dashboardData.ts`(`calendar` 페이지 메타)
- Create: `docs/database/20261217/20261217_NNN_seed_sales_calendar_menu.sql`, `..._rollback.sql`, `..._change_sales_calendar_menu.md` 및 `backend/DATABASE/20261217/` 동일 사본
- Test: `frontend/tests/sales-calendar-routing.test.tsx`

**Interfaces:**
- Consumes: Task 5 `SalesCalendarPage`.
- Produces: page key 규칙을 먼저 확인한다(`/sales/delivery-plan/delivery-plan-status`는 key `delivery-plan-status`, 단독 최상위 `/sales/order`류 URL은 어떤 key가 되는지 `AppRouter.tsx`·`DashboardContent.tsx`에서 확인). `/sales/calendar`가 `currentPageKey === 'calendar'`로 해석되도록 기존 규칙을 따르고, 해석 규칙을 바꾸지 않는다. 안 맞으면 규칙을 고치지 말고 결과 문서에 기록하고 사용자에게 보고한다.

- [ ] **Step 1: Write the failing test** — `/sales/calendar`로 진입하면 `SalesCalendarPage`가 렌더되고, 기존 `/sales/delivery-plan/delivery-plan-status`는 여전히 `SalesDeliveryPlanStatusPage`를 렌더(회귀).
- [ ] **Step 2: Run** `bash scripts/test-frontend.sh tests/sales-calendar-routing.test.tsx` — Expected: FAIL
- [ ] **Step 3: Implement 연결** (위 3개 파일 수정; 다른 분기 변경 금지).
- [ ] **Step 4: Run** 같은 명령 — Expected: PASS
- [ ] **Step 5: seed SQL 작성** — `docs/database/20261210/20261210_1602_seed_production_order_menu.sql` 형식을 따른다: `BEGIN; SET LOCAL lock_timeout`, 선행 조건 확인(`SALES_DELIVERY_PLAN_STATUS` 존재), `tb_menu`에 `SALES_CALENDAR`(`parent_menu_id NULL`, 같은 모듈·테넌트, `menu_url '/sales/calendar'`, `sort_order -1`, `menu_nm '영업 종합캘린더'`, `menu_dc` 한 줄 설명, `ON CONFLICT (tenant_id, menu_code) DO NOTHING`) 삽입, `tb_role_menu_permission`을 `SALES_DELIVERY_PLAN_STATUS`에서 복제(`ON CONFLICT DO NOTHING`), 확인용 SELECT는 주석. rollback은 권한 행 → 메뉴 행 삭제. 변경 이력 `.md`에 날짜·내용·대상 테이블·영향 범위·롤백 방법. `db-schema.md`는 스키마 변경이 없으므로 갱신하지 않고 그 사유를 이력에 적는다.
- [ ] **Step 6: 읽기 전용 MCP로 사전 확인** — `s-erp-postgresql-readonly`에서 `tb_menu`(`SALES_DELIVERY_PLAN_STATUS`)·`tb_role_menu_permission`(해당 menu_id의 role·permission 행)을 조회해 복제될 행을 결과 문서에 기록한다. **적용·접속 시도는 하지 않는다**(오너가 중앙 DB에 적용).
- [ ] **Step 7: 사용자에게 seed 스크립트 경로를 보여 주고 적용은 오너 몫임을 알린다.** `git status` 확인(커밋하지 않음)

---

### Task 10: 통합 검증·결과 문서

**Files:**
- Create: `docs/result/20261217/sales-calendar/` 결과 문서(`20261217_NNN_영업종합캘린더_결과.md`)와 `screenshots/`(영문 소문자·하이픈 파일명)
- Modify: `PROGRESS.md`

- [ ] **Step 1: 백엔드 전체 검증** — `bash scripts/test-backend.sh` 전체 Expected: PASS(기존 테스트 회귀 없음), `bash scripts/build-backend.sh` 성공.
- [ ] **Step 2: 프론트 전체 검증** — `bash scripts/test-frontend.sh`, `bash scripts/build-frontend.sh`, `npm --prefix D:/f1soft/dev/react/S-ERP/frontend run ci:rules` Expected: 모두 통과(신규 위반 0).
- [ ] **Step 3: 실제 브라우저 확인** — `127.0.0.1:4173`(`--strictPort`)에서 메뉴 seed가 적용된 환경이 아니면 URL `/sales/calendar`로 직접 진입. 월/주/일, 탭 전환, 수주납기 토글, 상세 패널, 지연·부분출하·명세서 일부·마감 일부 사례(MCP 읽기 전용으로 실제 데이터에 있는 조합을 먼저 조회해 사용; 없으면 그 사실을 기록), 375/768/1280px 스크린샷을 `screenshots/`에 저장. 서버를 직접 띄웠으면 종료하고 포트 해제를 확인.
- [ ] **Step 4: 요구사항 추적표** — 지시서 11장 완료 기준과 대화 확정 사항(3단계 상태, 수주납기 라인 기준, 백엔드 통합, 메뉴 위치)을 각각 테스트 이름 또는 수동 검증 근거에 연결한 표를 결과 문서에 둔다. 미확인 항목(seed 미적용으로 메뉴 진입 확인 불가 등)은 미확인으로 적는다.
- [ ] **Step 5: 결과 문서에 복사용 커밋 제목·내용 기록**(커밋은 만들지 않음), DB MCP 확인 근거, Java 8 호환 검증 범위, 대체 근거·미확인 사항을 적는다. `PROGRESS.md` 갱신.
- [ ] **Step 6: 시각 보조 서버 정리** — `bash "C:/Users/socra/.claude/plugins/cache/superpowers-marketplace/superpowers/7.0.2/skills/brainstorming/scripts/stop-server.sh" D:/f1soft/dev/react/S-ERP/.superpowers/brainstorm/1903-1797465228`

---

## Self-Review 결과

- **Spec coverage:** 메뉴·seed(T9), 수주납기 라인(T2,T3), 3단계 상태(T1,T3), 백엔드 통합 API(T3), 달력(T6)·타임라인(T7)·상세(T8), 요약 카드·검색(T5), 지연·부분출하·팬아웃·기간 검증(T1~T3), 문서·결과·스크린샷(T1,T10), Java 8(T3), 무료 FullCalendar(T4,T6). 설계 10장 구현 중 확인 항목: 명세서 취소 상태 — `tb_sales_statement_hd`에 상태 컬럼이 없음을 MCP로 확인했으므로 "명세서 존재 = 발행"으로 판정(T2), 완료·취소 코드값(T2), 라우팅 key(T9), 성능(T7).
- **Type consistency:** `SalesCalendarEventVO` ↔ `SalesCalendarEvent` 필드명 동일, `SalesCalendarStatusRules` 5개 함수명은 T1 정의 그대로 T3에서 사용, `fetchSalesCalendarEvents`/`SalesCalendarFilters`는 T4 정의 그대로 T5·T6에서 사용.
- **Proportion:** 설계 문서 대비 과하지 않게 시그니처·테스트 단언 중심으로 작성. 구현 본문은 적지 않았다.
