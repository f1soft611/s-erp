# 영업 라인 상태 관리 결과

- 작업일: 2026-12-04
- 설계: [design](../../../superpowers/specs/2026-12-04-sales-line-status-design.md) / 계획: [plan](../../../superpowers/plans/2026-12-04-sales-line-status.md), [계획서](../../../plan/20261204/20261204_007_영업라인상태관리_계획서.md) / 사양: [상세사양서](../../../spec/20261204/20261204_007_영업라인상태관리_상세사양서.md)

## 변경 요약
- **라인 상태 재계산 서비스**(`sales/order/status`)와 공통코드 `SALES_LINE_STATUS`(6개, 잠금 Y). 수주 헤더는 `수주등록`↔`출하완료`만 파생. 출하계획·수주수정·출하·명세서·매출마감에서 호출.
- **수주 삭제 복구**: 기존 `deleteOrder`는 존재하지 않는 컬럼(`tb_sales_delivery_plan_hd.sales_order_id`)을 조회해 항상 SQL 오류였다. 출하에 쓰인 계획·출하가 있을 때만 409로 막고, 미사용 계획(자동·분할 포함)은 수주와 함께 정리한다.
- **단계 간 차단 보강**: 명세서·마감된 출하의 수정/삭제, 마감된 명세서의 삭제를 409로 거부(기존에는 통과했다).
- **매출마감 취소 API** `POST /api/v1/sales/revenue-closings/cancel`과 화면 버튼.
- **상태 표시**: 출하·명세서·마감 상세 행에 `detailStatus`, 영업 공통 상태 배지(`sales/shared/SalesStatusBadge.tsx`, 상태별 색 통일), 상태에 따른 삭제 버튼 비활성화와 안내.
- DB: 시드·백필 SQL(`20261204_002`, `_003`)과 롤백·변경이력. 테이블 구조 변경 없음.

## 수주~매출마감 흐름 검증 (격리 DB 실데이터)
격리 DB `s_erp_mcp_test`(127.0.0.1, 비슈퍼유저)에 업무 DB와 같은 구조 24개 테이블을 만들고 실제 서비스·매퍼로 흘려 보냈다(구조 대조에 쓴 건수는 119/43/104/465이며 각 수치의 항목 구분은 이 문서에 기록하지 않았다. 스키마 스크립트는 `backend/src/test/resources/sales-flow/001_schema.sql`).

| 시나리오 | 확인한 상태 | 테스트 |
|---|---|---|
| 단일 라인 전 과정 | 출하계획 → 출하완료 → 명세서발행 → 매출마감, 헤더는 출하완료 | `SalesLineStatusFlowPostgresIntegrationTest` |
| 독립 라인 | 라인별 상태가 서로 영향 없음 | 동일 |
| 분할(계획 분할 → 분할 출하 → 출하별 명세서/마감) | 부분출하 → 출하완료 → 출하별 진행 | 동일 |
| 마감 시 명세서 자동 발행 | 매출마감 | 동일 |
| 출하 삭제 / 수량 축소 | 상태·헤더 복귀 | 동일 |
| 수주 삭제 5종 | 자동 계획 정리, 분할 계획 정리, 출하된 분할 줄 차단, 출하 삭제 후 삭제 가능, 공유 수동 계획 헤더 유지 | `SalesOrderDeleteFlowPostgresIntegrationTest` |
| 차단·취소 10종 | 명세서/마감 출하 삭제·수정 409, 마감 명세서 삭제 409, 명세서 삭제 후 복귀, 분할 부분 삭제 → 부분출하, 출하완료 수주 삭제 409, 마감 취소 3종 | `SalesFlowGuardPostgresIntegrationTest` |
| 백필 SQL = 서비스 규칙 | 상태를 망가뜨린 뒤 SQL 실행 시 서비스 결과로 복원, 재실행 멱등 | `SalesLineStatusBackfillPostgresIntegrationTest` |

## 버그 기록 (회귀 검증 포함)
1. **수주 삭제 항상 실패** — 재현: 수주 등록 후 삭제(`countPlanReferences` SQL 오류). 원인: 계획 헤더에는 수주 연결이 없고 계획 상세에 있다. 해결: `countUsedPlanLines` 등으로 교체. 회귀: `SalesOrderDeleteFlowPostgresIntegrationTest`.
2. **삭제된 출하가 수주 삭제를 막음** — `countDeliveryReferences`가 `use_at='N'` 헤더도 셈. 해결: 사용 중 출하만. 회귀: 위 테스트, 매퍼 테스트 단언 갱신.
3. **명세서·마감된 출하의 수정/삭제와 마감된 명세서 삭제가 통과** — 해결: 서버 가드 추가. 회귀: `SalesFlowGuardPostgresIntegrationTest`.

## 기존 테스트 기대값 변경(의도적)
- `SalesOrderTenantScopeMapperTest`: "삭제된 출하도 수주 삭제를 막는다" → "사용 중 출하만 막는다"(사용자 결정).
- `RevenueClosingMapperTest`: `selectDetails`가 `tb_sales_statement_hd`를 참조하지 않는다는 단언을 해제. 표시용 `detailStatus`만 명세서를 보며 `closingStatus`는 계속 `revenue_closed_at`으로 정한다.
- 마감 화면 테스트: 마감된 행 선택 불가 → 선택 가능(마감 취소를 위해), 전체 선택은 모든 행.

## 검증 결과
- 백엔드 전체 `mvn test`: 2507건, 실패 0, 오류 0, 건너뜀 11, BUILD SUCCESS(격리 DB 환경변수 주입). `pom.xml`이 `<release>8</release>`로 컴파일하며 변경 파일에 Java 9+ API 사용 없음.
- 프론트: `sales-status-badge`, `sales-revenue-closing-page`(18), `revenue-closing-*`, `sales-delivery-page` 등 통과. `tsc -b`는 영업 관련 오류 없음.

## 미확인·한계 (정직하게 기록)
- **업무 DB에는 시드·백필을 적용하지 않았다.** 배포 전 `20261204_002`, `_003` 적용이 필요하다(코드·라인 상태가 비어 있으면 수주현황 상태가 공백).
- **`tests/sales-order-create-page.test.tsx`는 부하 시 6~9건이 타임아웃(10·15초)으로 실패**한다. 이 파일과 수주등록 페이지는 변경하지 않았으나 변경 전 기준선과의 비교는 하지 못했다. 마감 화면의 "중복 마감 방지" 테스트는 부하 시 한 번 실패해 `findByRole`로 안정화했다.
- **삭제 버튼 비활성화(출하·명세서) 전용 화면 테스트는 없다.** 타입체크와 코드 점검만 했다. 브라우저 스크린샷도 없다(격리 DB에 앱 스키마가 없어 화면 구동 불가).
- 마감 취소 화면 흐름 테스트는 구현 뒤에 작성했다(서버 취소·상태 복귀는 통합 테스트로 먼저 작성).
- 알려진 한계: 삭제된 출하가 참조하는 계획 줄은 FK 이력 때문에 수주 삭제 후에도 남는다(업무 DB의 `ck_sales_delivery_dt_source` 제약상 `ORDER` 출하의 계획 연결은 비울 수 없다). 대신 계획 조회·수정은 삭제된 수주의 줄을 제외한다. 계획 삭제는 변경 이력에 기록하지 않는다.

## 최종 리뷰(독립 리뷰어) 처리
Important 4건 중 3건을 RED→GREEN으로 수정했다.
- **수동 계획 수정 불가 회귀**: 한 수주가 전량 출하돼 `출하완료`가 되면 같은 계획의 다른 수주 수정이 409였다. `aSharedManualPlanCanStillBeEditedAfterOneOfItsOrdersWasFullyShipped` RED(409) → GREEN.
- **삭제된 수주의 줄이 공유 계획에 남아 계획 수정 불가(404)**: 삭제된 수주의 줄을 계획 조회에서 제외. `aSharedPlanStaysEditableAfterAnOrderWithAPastDeliveryWasDeleted`. 최초 RED는 "줄이 0개여야 한다"는 다른 단언이었고(그 단언은 DB 제약상 불가능해 폐기), 최종 단언은 GREEN만 확인했다.
- **명세서 삭제 가드의 잠금 누락(마감과 경합 시 무력화)**: 출하 상세를 먼저 `FOR UPDATE`. `deleteLocksTheDeliveryDetailsBeforeCheckingForClosedOnes` 컴파일 RED → GREEN. 실제 동시 실행 재현은 하지 못했고 호출 순서로만 검증했다.

### Rulings (결정 기록)
- **교착 가능성(Important)은 수정하지 않았다.** 출하 수정/삭제는 수주 → 출하 순으로, 명세서 발행·매출마감·마감취소는 출하 → 수주(재계산) 순으로 잠가 동시 실행 시 PostgreSQL이 한쪽을 `40P01`로 중단할 수 있다(사용자는 500). 데이터는 롤백되어 정합성은 유지되고 재시도로 해결된다. 세 경로의 잠금 순서를 통일하는 구조 변경이라 이번 범위에서 제외했다. 틀렸을 때 비용: 동시 작업이 많은 환경에서 간헐적 500. 후속 작업으로 권장.
- 마감 취소 권한은 생성 권한을 재사용한다(사양서에 명시).

### Deferred minors
- 두 수주를 동시에 삭제하면 줄 0개의 활성 계획 헤더가 남을 수 있음.
- `deleteUnreferencedPlanLinesByOrder`가 이미 삭제된 계획의 줄도 물리 삭제함(활성 헤더 조건 없음).
- 출하 수정 시 요청에 새로 넣은 다른 `출하완료` 수주의 줄은 `취소`만 검사함(API 직접 호출).
- 출하 수정/삭제 409 메시지가 마감 상태에서 "명세서를 먼저 삭제"만 안내함(화면 안내는 정확).
- `SalesStatementDAO` Javadoc이 엉뚱한 메서드 위에 붙음.
- 백필 SQL은 취소·삭제 수주의 라인까지 갱신함(Java 재계산은 제외).
- `20261204_002_rollback.sql`은 시드 전부터 있던 `SALES_LINE_STATUS` 그룹도 삭제하고, `003_rollback`은 전 테넌트의 `출하완료` 헤더를 되돌림.
- 구버전 서버와 함께 쓰면 매출마감 조회 응답 검증이 `detailStatus` 부재로 실패함.
- 이전 작업(공통코드 잠금)에서 이월: F1Tree Delete 키가 `isDeleteDisabled`를 우회, 공백이 붙은 `item_code`의 잠긴 항목은 이름 변경 불가.
- 수주 수정 시 라인 삭제(AUTO 모드)의 계획 동기화 동작은 별도 점검하지 않았다.

## 복사용 커밋 제목/내용
- 제목: `feat: 영업 라인 상태 관리와 수주 삭제·마감 취소`
- 내용: 수주 라인 상태 재계산 서비스·공통코드 시드/백필, 수주 삭제 복구(출하에 쓰인 경우만 차단), 명세서·마감 단계 차단 보강, 매출마감 취소, 영업 공통 상태 배지와 삭제 버튼 비활성화
