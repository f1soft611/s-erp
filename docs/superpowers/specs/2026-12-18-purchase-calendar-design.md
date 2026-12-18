# 구매 종합캘린더 설계

- 작성일: 2026-12-18
- 지시서: [20261218_001_구매종합캘린더_작업지시서.md](../../directions/20261218/20261218_001_구매종합캘린더_작업지시서.md)
- 참고 구현(읽기 전용, 수정하지 않음): `frontend/src/pages/sales/calendar/**`, `backend/.../sales/calendar/**`

## 1. 목표 / 비목표

**목표**
- 발주 1건(상세 라인 단위)이 가입고·검사·입고·매입마감까지 어디까지 진행됐는지 달력/타임라인/상세패널로 조회한다.
- 기존 발주/가입고/검사/입고 등록·현황 화면, 테이블, API는 전혀 변경하지 않는다(순수 조회 전용 신규 화면).
- 품목별 타임라인에서 품목 선택 시 재고 서브패널(현재고·창고별 재고·최근 입출고·미입고 발주)을 보여준다. 재고 모듈(hmkim 담당)이 2026-12-08 main 병합·운영 반영 완료됐고, 여기서는 `tb_stock_onhand`/`tb_stock_ledger`를 **읽기만** 하므로(쓰기는 `StockLedgerService`만 허용) 더 이상 대기할 이유가 없다.

**비목표(이번 범위 제외)**
- 발주 등록/가입고 등록 등 쓰기 동작 — 이 화면에서는 어떤 문서도 생성·수정하지 않는다(재고 포함 모든 조회는 읽기 전용).

## 2. 이벤트 모델

영업 캘린더는 `kind`(PLAN/ORDER_DUE) 두 종류였지만, 구매는 발주에 선행하는 별도 계획 문서가 없다. 따라서:

- **일정 1건 = 발주상세(`tb_purchase_order_dt`) 1행.** kind 분기 없음.
- **이벤트 날짜 = 발주상세 납기일(`delivery_dt`).**
- 취소 라인(`status='CANCELED'`)은 제외(기존 현황 화면과 동일 원칙).

```
PurchaseCalendarEventVO
  purchaseOrderId, purchaseOrderDetailId, orderNo, orderDt
  eventDate(=deliveryDt), supplierId, supplierName, ordererName
  materialId, materialCode, materialName, materialSpec, unit
  orderQty, arrivedQty, inspectPassQty, receivedQty, closedQty   // 원값, 상태는 서비스가 계산
  onhandQty   // 현재고 합계(tb_stock_onhand, 영업 이벤트의 onhandQty와 동일한 서브쿼리 패턴)
  inspectAt('Y'/'N')
  late  // 서비스가 계산
  remark
```

## 3. 진행 5단계 판정 규칙

새 클래스 `PurchaseCalendarStatusRules`(영업의 `SalesCalendarStatusRules`와 동일 위치·성격: 부작용 없는 순수 판정, 기준일은 호출자가 주입)에 모은다.

| 단계 | 판정 | 비고 |
|---|---|---|
| 발주완료 | 항상 `done` | 라인이 존재하면 발주는 끝난 것 |
| 가입고완료 | `arrivedQty`(유효 가입고 합 − 불합격분, 발주현황 `PurchaseOrderStatusRow.arrivedQty`와 동일 공식) 기준 0=none, 0~`orderQty`=partial, ≥`orderQty`=done | |
| 검사완료 | `inspectAt='N'`이면 가입고완료 시점에 **자동 done** (상태 칩 문구만 "무검사"로 오버라이드). `inspectAt='Y'`면 연결 검사 합격수량 합계로 none/partial/done | 원 안 ✓ 표시는 동일, 라벨만 다름 |
| 입고완료 | 가입고에 연결된 유효 입고수량 합계로 none/partial/done | |
| 매입마감완료 | 연결된 유효 입고 중 `closingMonth`(매입마감월)가 채워진 비율로 none/partial/done | `PurchaseReceiptStatusRow.closingMonth` 재사용 |

- **지연(late)**: 납기일이 오늘보다 이전이고 입고완료가 아니면 지연(영업 `isLate`와 동일 패턴). 매입마감 지연 여부는 별도로 판정하지 않는다(마감대기 요약카드로 충분).
- 단계별 상태 칩 표시(원 안 ✓/번호, 하단 완료/진행 중/대기 텍스트)는 영업 `SalesCalendarDetailPanel`의 `Stages` 컴포넌트 구조를 그대로 참고해 구매 쪽에 독립 구현한다(영업 파일은 import하지 않는다). 검사 단계만 `displayOverride` 같은 필드로 "무검사" 텍스트를 끼워 넣을 수 있게 한다.

## 4. 요약 카드 (5개)

| 카드 | 정의 |
|---|---|
| 총발주 | 조회 기간 내 발주상세 라인 수 |
| 입고완료 | 입고완료 단계가 done인 라인 수 |
| 검사대기 | 가입고완료(done/partial)이면서 검사완료가 아직 done이 아닌 라인 수 |
| 지연발주 | late=true 라인 수 |
| 마감대기 | 입고완료는 done이지만 매입마감완료가 done이 아닌 라인 수 |

## 5. 화면 구성

- 레이아웃은 영업과 동일: `PageHeader` + `PageSearchArea`(기간/구매처/품목/발주번호/진행상태) + 요약카드 5개 + 탭 3개(달력/구매처별 타임라인/품목별 타임라인).
- **캘린더 칩**: 발주번호·구매처·품목·5단계 진행바 축약 표시, 지연 라인 강조.
- **상세 우측 패널**(`PostDetailPanel` 재사용):
  - 작성자(아바타·이름) + 등록일시, 태그(지연 등) — 영업 `SalesCalendarDetailHeader` 패턴 참고
  - 정보카드: 발주수량 / 가입고수량 / 잔량 등 (영업의 "총수량/출하수량/잔량" 카드와 동일 레이아웃)
  - "발주~마감 진행 현황" 박스: `STEP n/5` + 원형 단계 칩 5개 + 연결선
  - **연결문서 목록**: 가입고/검사/입고 각각 "연결된 OO가 없습니다" 경고 또는 번호·일자·수량 테이블(영업 `SalesCalendarDetailTable` 패턴)
  - **댓글·이력**: 연결문서 목록에서 항목을 클릭하면 그 문서(`PURCHASE_ARRIVAL`/`QUALITY_INSPECTION`/`PURCHASE_RECEIPT`) 기준으로 `OwnerCommentsSection`/`ChangeHistoryPanel`이 전환된다. 기본 선택값은 가장 진행된 단계의 문서 1건(미연결이면 `PURCHASE_ORDER` 발주 자체). 같은 단계에 여러 건이 걸리면(예: 분할 입고 2건) 그중 일자가 가장 늦은 1건을 기본값으로 삼는다. `CommentOwner` enum에 4종 모두 이미 등록돼 있어 백엔드 추가는 불필요.
  - **권한**: 전환 대상 문서의 원본 메뉴(발주현황/가입고현황/검사현황/입고현황) 읽기 권한이 없으면 해당 문서로는 전환하지 않고 목록에서 비활성 표시(영업 댓글·이력 작업지시서의 숨김 원칙과 동일 취지).
- **품목별 타임라인**: 품목을 선택하면 영업 `SalesCalendarStockSection`과 동일한 레이아웃의 재고 서브패널을 연다.
  - 현재고 합계, 창고별 재고(`tb_stock_onhand` 창고 단위 집계)
  - 최근 입고 N건: `tb_stock_ledger`에서 `ioType='PURCHASE_RECEIPT'` 최근 항목(일자·수량·입고번호)
  - 최근 출고 N건: `ioType='PURCHASE_OUTBOUND'` 최근 항목(일자·수량·출고번호)
  - 미입고 발주: 같은 품목의 다른 발주상세 라인 중 입고완료가 아닌 건(발주번호·납기일·발주수량·가입고수량·잔량) — 영업의 `incoming`과 동일한 모양이나 원본은 구매발주 자신이다.
  - 전부 **읽기 전용 조회**이며 `StockLedgerService`는 호출하지 않는다(쓰기 동작이 없으므로).

## 6. API

- `GET /api/v1/materials/calendar/events?startDate&endDate&...` — 목록 + 요약(summary)
- `GET /api/v1/materials/calendar/order-lines/{purchaseOrderDetailId}` — 상세 + 작성자 + 연결 가입고/검사/입고 목록
- `GET /api/v1/materials/calendar/items/{materialId}/stock` — 품목 재고 서브패널(현재고·창고별 재고·최근 입출고·미입고 발주), 영업의 `/items/{id}/stock`과 동일 계약 형태

집계 SQL은 발주→가입고(`order_no`로 연결)→검사(가입고 연결)→입고(가입고 연결) 순 서브쿼리 체인이 필요하다. 영업 매퍼의 "서브쿼리/EXISTS로 연결해 조인 팬아웃 방지" 원칙을 그대로 따른다(가입고·검사·입고 각각을 발주상세 ID로 GROUP BY한 서브쿼리를 LEFT JOIN).

## 7. 소스 위치 / 영향 범위

- 프론트: `frontend/src/pages/materials/calendar/**` 신규.
- 백엔드: `backend/.../materials/calendar/**` 신규.
- 기존 발주/가입고/검사/입고 코드·테이블·API 변경 없음. DB 스키마 변경 없음(메뉴 seed만).

## 8. 리스크 / 미해결

- 검사·입고 집계가 가입고를 경유하는 다단 체인이라 SQL 복잡도가 영업보다 높다 — 구현 단계에서 발주상세 ID 기준 CTE/서브쿼리로 단계별 분리해 검증한다.
- 연결문서 전환 UX(목록에서 클릭 → 댓글/이력 대상 변경)는 신규 패턴이라 기존 화면에 선례가 없다. 상세 패널 내 로딩/에러 처리를 영업과 동일하게(단일 스피너, 실패 시 해당 섹션만 표시) 유지한다.
- 재고는 (창고, Location, 품목, LOT) 단위로 쌓이므로 "창고별 재고"는 Location을 합쳐 창고 단위로만 보여준다. `tb_stock_ledger`의 `ioType` 필터(`PURCHASE_RECEIPT`/`PURCHASE_OUTBOUND`)가 실제 컬럼명·값과 일치하는지 구현 단계에서 `StockStatusServiceImpl`·관련 Mapper로 재확인한다(이 설계는 메모 기준 추정치).
