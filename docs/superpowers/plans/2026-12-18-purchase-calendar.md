# 구매 종합캘린더 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 발주상세 1건을 일정 1건으로 보고 발주완료→가입고완료→검사완료→입고완료→매입마감완료 5단계 진행 상태를 달력/구매처별 타임라인/품목별 타임라인으로 조회하는 신규 읽기 전용 화면(`/materials/purchase-calendar`)을 만든다.

**Architecture:** 영업 종합캘린더(`sales/calendar`)와 동일한 레이어 구조(Controller→Service→DAO/Mapper, 프론트 Page→Hook→Service→타입)를 그대로 복제하되, 이벤트 kind 분기 없이 발주상세 단일 종류로 단순화한다. 가입고/검사/입고 집계는 전부 `purchase_order_detail_id`를 공통 FK로 쓰는 서브쿼리 체인(LEFT JOIN, 팬아웃 없음)으로 만든다.

**Tech Stack:** Spring(eGovFrame) + MyBatis + PostgreSQL(백엔드, Maven, Java 8 호환), React 19 + TypeScript + MUI + FullCalendar(프론트, Vite + Vitest).

**Spec:** [2026-12-18-purchase-calendar-design.md](../specs/2026-12-18-purchase-calendar-design.md) (지시서: [20261218_001_구매종합캘린더_작업지시서.md](../../directions/20261218/20261218_001_구매종합캘린더_작업지시서.md), 계획서: [20261218_001_구매종합캘린더_계획서.md](../../plan/20261218/20261218_001_구매종합캘린더_계획서.md))

## Global Constraints

- 테넌트는 항상 로그인 사용자(`LoginVO.getTenantId()`)에서만 정한다. `SearchVO`에 클라이언트가 보낸 tenantId가 있어도 서비스가 덮어쓴다(영업 캘린더와 동일 패턴).
- 가입고·검사·입고 집계는 메인 FROM에 직접 JOIN하지 않고 `purchase_order_detail_id`로 GROUP BY한 서브쿼리를 LEFT JOIN한다(조인 팬아웃 금지). 모든 조인 테이블에 `tenant_id` 스코프를 명시한다.
- 백엔드는 Java 8 API만 사용한다(`pom.xml`의 `<release>8</release>`가 컴파일 시점에 강제하고, `npm run ci:rules`의 `JAVA8-001`이 대표 패턴을 추가 검사한다). `List.of`, `var`, `record`, `.isBlank()` 등 금지.
- 재고 조회(`tb_stock_onhand`, `tb_stock_ledger`)는 **읽기 전용 SELECT만** 한다. 어떤 경우에도 `StockLedgerService`를 호출하거나 두 테이블에 직접 쓰기 쿼리를 내지 않는다(이 화면은 문서를 하나도 생성·수정하지 않는다).
- 영업 캘린더 소스(`backend/.../sales/calendar/**`, `frontend/src/pages/sales/calendar/**`)는 **참고만 하고 절대 수정하지 않는다**(타 담당자 개발 중).
- 사용자 노출 텍스트(라벨·메시지·placeholder)는 전부 한국어.
- 메뉴 URL은 `/sales/calendar`와 겹치지 않도록 **`/materials/purchase-calendar`**(pageKey=`purchase-calendar`)로 정한다. 대시보드의 `pageKey`는 URL 마지막 세그먼트를 그대로 쓰므로(`frontend/src/pages/dashboard/services/menuService.ts`), `/materials/calendar`를 쓰면 영업 캘린더와 `pageKey='calendar'`가 겹쳐 `dashboardData.ts`의 `pageContentMap.calendar` 항목(제목·설명)을 공유하게 된다 — 이 계획에서 겹치지 않는 URL로 확정했다. 프론트 소스 폴더도 URL과 맞춰 `frontend/src/pages/materials/purchase-calendar/`로 둔다(스펙 문서의 `materials/calendar/**` 표기보다 이 계획이 우선한다).
- 조회 기간 제한은 영업과 동일하게 최대 93일(`PurchaseCalendarServiceImpl.MAX_PERIOD_DAYS = 93`)로 둔다.
- F1Grid는 쓰지 않는다(영업 캘린더와 동일하게 손으로 짠 MUI Table/CSS Grid). storageKey 규칙 해당 없음.
- 브라우저 확인은 375/768/1280/1920px 4개 폭에서 한다(최종 검증 단계, Task 17).

---

## 참고용 확정 테이블/컬럼 (리서치로 확인 완료, 추측 아님)

```
tb_purchase_order_hd   (PK purchase_order_id)               order_no, order_dt, supplier_id, orderer_id, use_at, tenant_id
tb_purchase_order_dt   (PK purchase_order_detail_id, FK purchase_order_id)
                        line_no, material_id, warehouse_id, order_qty, unit_price, delivery_dt,
                        inspect_at('Y'/'N'), receipt_close_at('Y'/'N'), remark, tenant_id

tb_purchase_arrival_hd (PK purchase_arrival_id)              arrival_no, arrival_dt, supplier_id, receiver_id, use_at, tenant_id
tb_purchase_arrival_dt (PK purchase_arrival_detail_id, FK purchase_arrival_id, FK purchase_order_detail_id)
                        line_no, material_id, arrival_qty, inspect_at('Y'/'N'), manufacture_dt, expire_dt, lot_no, tenant_id

tb_quality_inspection_hd (PK quality_inspection_id)          inspection_no, inspection_dt, inspector_id, use_at, remark, created_by, tenant_id
tb_quality_inspection_dt (PK quality_inspection_detail_id, FK quality_inspection_id,
                           FK purchase_order_detail_id, FK purchase_arrival_detail_id)
                        line_no, arrival_no(텍스트), material_id, pass_qty, fail_qty, remark, tenant_id

tb_purchase_receipt_hd (PK purchase_receipt_id)              receipt_no, receipt_dt, supplier_id, receiver_id, use_at, created_by, tenant_id
tb_purchase_receipt_dt (PK purchase_receipt_detail_id, FK purchase_receipt_id,
                         FK purchase_order_detail_id, FK purchase_arrival_detail_id, FK quality_inspection_detail_id)
                        line_no, arrival_no(텍스트), inspection_no(텍스트), closing_month(NULL=미마감),
                        material_id, receipt_qty, manufacture_dt, expire_dt, lot_no, tenant_id

tb_stock_onhand (PK stock_onhand_id) tenant_id, warehouse_id, location_code, material_id, lot_id, stock_qty
tb_stock_ledger (PK stock_ledger_id) tenant_id, posting_dt, io_type, io_sign(smallint), io_qty, warehouse_id,
                 location_code, material_id, lot_id, source_type, source_id, source_detail_id, source_no, reverse_ledger_id
  - io_type CHECK: OPENING/PURCHASE_RECEIPT/PURCHASE_OUTBOUND/TRANSFER_IN/TRANSFER_OUT/ADJUST_IN/ADJUST_OUT/RETURN_OUT/SALES_DELIVERY
  - PURCHASE_RECEIPT는 io_sign=1(증가) 확인됨. PURCHASE_OUTBOUND는 감소 계열이라 io_sign=-1로 조회한다.

tb_customer_info(공급처명), tb_material_info(품목), tb_user(담당자명), tb_warehouse(창고명), tb_login_account(프로필이미지)
  — 정확한 JOIN 조건은 아래 각 Task에서 "복사" 대상 기존 매퍼 파일을 명시했다(이름이 비슷한 컬럼을 추측하지 않는다).
```

---

### Task 1: 백엔드 — 상태 판정 규칙 (순수 로직)

**Files:**
- Create: `backend/src/main/java/egovframework/let/materials/calendar/service/impl/PurchaseCalendarStatusRules.java`
- Test: `backend/src/test/java/egovframework/let/materials/calendar/service/impl/PurchaseCalendarStatusRulesTest.java`

**Interfaces:**
- Produces: `PurchaseCalendarStatusRules.{DONE,PARTIAL,NONE}` 상수(String), `arrivalStatus(BigDecimal orderQty, BigDecimal arrivedQty): String`, `inspectionStatus(boolean inspectRequired, String arrivalStatus, BigDecimal arrivedQty, BigDecimal passQty): String`, `receiptStatus(BigDecimal orderQty, BigDecimal receivedQty): String`, `closingStatus(int receiptCount, int closedCount): String`, `remaining(BigDecimal orderQty, BigDecimal arrivedQty): BigDecimal`, `isLate(LocalDate deliveryDt, LocalDate today, String receiptStatus): boolean`. 이후 Task(Service)가 이 메서드들을 그대로 호출한다.

- [ ] **Step 1: 실패하는 테스트 작성**

```java
package egovframework.let.materials.calendar.service.impl;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.junit.jupiter.api.Test;

class PurchaseCalendarStatusRulesTest {

    @Test
    void arrivalStatus_순수_none_partial_done_경계값() {
        assertThat(PurchaseCalendarStatusRules.arrivalStatus(new BigDecimal("100"), BigDecimal.ZERO))
                .isEqualTo(PurchaseCalendarStatusRules.NONE);
        assertThat(PurchaseCalendarStatusRules.arrivalStatus(new BigDecimal("100"), new BigDecimal("40")))
                .isEqualTo(PurchaseCalendarStatusRules.PARTIAL);
        assertThat(PurchaseCalendarStatusRules.arrivalStatus(new BigDecimal("100"), new BigDecimal("100")))
                .isEqualTo(PurchaseCalendarStatusRules.DONE);
        // 초과 가입고도 완료로 본다.
        assertThat(PurchaseCalendarStatusRules.arrivalStatus(new BigDecimal("100"), new BigDecimal("120")))
                .isEqualTo(PurchaseCalendarStatusRules.DONE);
        // null은 0으로 본다.
        assertThat(PurchaseCalendarStatusRules.arrivalStatus(new BigDecimal("100"), null))
                .isEqualTo(PurchaseCalendarStatusRules.NONE);
    }

    @Test
    void inspectionStatus_무검사_라인은_가입고_상태를_그대로_따른다() {
        assertThat(PurchaseCalendarStatusRules.inspectionStatus(false, PurchaseCalendarStatusRules.NONE, BigDecimal.ZERO, BigDecimal.ZERO))
                .isEqualTo(PurchaseCalendarStatusRules.NONE);
        assertThat(PurchaseCalendarStatusRules.inspectionStatus(false, PurchaseCalendarStatusRules.PARTIAL, new BigDecimal("40"), BigDecimal.ZERO))
                .isEqualTo(PurchaseCalendarStatusRules.PARTIAL);
        assertThat(PurchaseCalendarStatusRules.inspectionStatus(false, PurchaseCalendarStatusRules.DONE, new BigDecimal("100"), BigDecimal.ZERO))
                .isEqualTo(PurchaseCalendarStatusRules.DONE);
    }

    @Test
    void inspectionStatus_검사필요_라인은_합격수량_기준() {
        assertThat(PurchaseCalendarStatusRules.inspectionStatus(true, PurchaseCalendarStatusRules.DONE, new BigDecimal("100"), BigDecimal.ZERO))
                .isEqualTo(PurchaseCalendarStatusRules.NONE);
        assertThat(PurchaseCalendarStatusRules.inspectionStatus(true, PurchaseCalendarStatusRules.DONE, new BigDecimal("100"), new BigDecimal("60")))
                .isEqualTo(PurchaseCalendarStatusRules.PARTIAL);
        assertThat(PurchaseCalendarStatusRules.inspectionStatus(true, PurchaseCalendarStatusRules.DONE, new BigDecimal("100"), new BigDecimal("100")))
                .isEqualTo(PurchaseCalendarStatusRules.DONE);
    }

    @Test
    void receiptStatus_closingStatus_remaining_isLate() {
        assertThat(PurchaseCalendarStatusRules.receiptStatus(new BigDecimal("100"), new BigDecimal("100")))
                .isEqualTo(PurchaseCalendarStatusRules.DONE);
        assertThat(PurchaseCalendarStatusRules.closingStatus(0, 0)).isEqualTo(PurchaseCalendarStatusRules.NONE);
        assertThat(PurchaseCalendarStatusRules.closingStatus(2, 1)).isEqualTo(PurchaseCalendarStatusRules.PARTIAL);
        assertThat(PurchaseCalendarStatusRules.closingStatus(2, 2)).isEqualTo(PurchaseCalendarStatusRules.DONE);
        assertThat(PurchaseCalendarStatusRules.remaining(new BigDecimal("100"), new BigDecimal("120")))
                .isEqualByComparingTo(BigDecimal.ZERO);

        LocalDate today = LocalDate.of(2026, 12, 18);
        assertThat(PurchaseCalendarStatusRules.isLate(LocalDate.of(2026, 12, 17), today, PurchaseCalendarStatusRules.PARTIAL)).isTrue();
        assertThat(PurchaseCalendarStatusRules.isLate(LocalDate.of(2026, 12, 18), today, PurchaseCalendarStatusRules.PARTIAL)).isFalse();
        assertThat(PurchaseCalendarStatusRules.isLate(LocalDate.of(2026, 12, 17), today, PurchaseCalendarStatusRules.DONE)).isFalse();
        assertThat(PurchaseCalendarStatusRules.isLate(null, today, PurchaseCalendarStatusRules.NONE)).isFalse();
    }
}
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `scripts/test-backend.sh 'PurchaseCalendarStatusRulesTest'`
Expected: FAIL (컴파일 에러 — `PurchaseCalendarStatusRules` 클래스 없음)

- [ ] **Step 3: 최소 구현 작성**

```java
package egovframework.let.materials.calendar.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 구매 종합캘린더 5단계(발주완료·가입고완료·검사완료·입고완료·매입마감완료) 판정 규칙.
 * 전부 부작용 없는 정적 메서드이고 기준일(today)은 호출자가 넘긴다.
 */
final class PurchaseCalendarStatusRules {
    static final String DONE = "DONE";
    static final String PARTIAL = "PARTIAL";
    static final String NONE = "NONE";

    private PurchaseCalendarStatusRules() {
    }

    /** 가입고완료: 0=none, 0~발주수량=partial, 발주수량 이상(초과 포함)=done. */
    static String arrivalStatus(BigDecimal orderQty, BigDecimal arrivedQty) {
        BigDecimal order = nz(orderQty);
        BigDecimal arrived = nz(arrivedQty);
        if (arrived.signum() <= 0) {
            return NONE;
        }
        return arrived.compareTo(order) >= 0 ? DONE : PARTIAL;
    }

    /**
     * 검사완료: 무검사(inspectRequired=false) 라인은 검사 자체가 없으므로 가입고 상태를 그대로 따른다
     * (화면에서는 done일 때만 라벨을 "완료" 대신 "무검사"로 바꿔 보여준다 — 그 표시 로직은 프론트 담당).
     * 검사 필요 라인은 가입고수량 대비 합격수량 비율로 판정한다.
     */
    static String inspectionStatus(boolean inspectRequired, String arrivalStatus, BigDecimal arrivedQty, BigDecimal passQty) {
        if (!inspectRequired) {
            return arrivalStatus;
        }
        BigDecimal arrived = nz(arrivedQty);
        BigDecimal pass = nz(passQty);
        if (pass.signum() <= 0) {
            return NONE;
        }
        return pass.compareTo(arrived) >= 0 ? DONE : PARTIAL;
    }

    /** 입고완료: 0=none, 0~발주수량=partial, 발주수량 이상=done. */
    static String receiptStatus(BigDecimal orderQty, BigDecimal receivedQty) {
        BigDecimal order = nz(orderQty);
        BigDecimal received = nz(receivedQty);
        if (received.signum() <= 0) {
            return NONE;
        }
        return received.compareTo(order) >= 0 ? DONE : PARTIAL;
    }

    /** 매입마감완료: 연결된 입고 건수 대비 마감된 건수 비율. 입고 0건이면 항상 none(0으로 나누지 않는다). */
    static String closingStatus(int receiptCount, int closedCount) {
        if (receiptCount <= 0 || closedCount <= 0) {
            return NONE;
        }
        return closedCount >= receiptCount ? DONE : PARTIAL;
    }

    /** 잔량은 음수가 될 수 없다(초과 가입고는 0). */
    static BigDecimal remaining(BigDecimal orderQty, BigDecimal arrivedQty) {
        BigDecimal left = nz(orderQty).subtract(nz(arrivedQty));
        return left.signum() < 0 ? BigDecimal.ZERO : left;
    }

    /** 지연: 납기일이 오늘보다 앞서고 입고완료가 아니면 지연(부분입고 포함). 오늘 납기는 지연이 아니다. */
    static boolean isLate(LocalDate deliveryDt, LocalDate today, String receiptStatus) {
        return deliveryDt != null && deliveryDt.isBefore(today) && !DONE.equals(receiptStatus);
    }

    private static BigDecimal nz(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `scripts/test-backend.sh 'PurchaseCalendarStatusRulesTest'`
Expected: PASS (4 tests)

- [ ] **Step 5: 커밋**

```bash
git add backend/src/main/java/egovframework/let/materials/calendar/service/impl/PurchaseCalendarStatusRules.java backend/src/test/java/egovframework/let/materials/calendar/service/impl/PurchaseCalendarStatusRulesTest.java
git commit -m "feat(materials-calendar): add purchase calendar 5-stage status rules"
```

---

### Task 2: 백엔드 — 도메인 모델(VO) 전체

**Files:**
- Create: `backend/src/main/java/egovframework/let/materials/calendar/domain/model/PurchaseCalendarSearchVO.java`
- Create: `backend/src/main/java/egovframework/let/materials/calendar/domain/model/PurchaseCalendarEventVO.java`
- Create: `backend/src/main/java/egovframework/let/materials/calendar/domain/model/PurchaseCalendarSummaryVO.java`
- Create: `backend/src/main/java/egovframework/let/materials/calendar/domain/model/PurchaseCalendarResultVO.java`
- Create: `backend/src/main/java/egovframework/let/materials/calendar/domain/model/PurchaseCalendarAuthorVO.java`
- Create: `backend/src/main/java/egovframework/let/materials/calendar/domain/model/PurchaseCalendarLinkedArrivalVO.java`
- Create: `backend/src/main/java/egovframework/let/materials/calendar/domain/model/PurchaseCalendarLinkedInspectionVO.java`
- Create: `backend/src/main/java/egovframework/let/materials/calendar/domain/model/PurchaseCalendarLinkedReceiptVO.java`
- Create: `backend/src/main/java/egovframework/let/materials/calendar/domain/model/PurchaseCalendarOrderLineDetailVO.java`
- Create: `backend/src/main/java/egovframework/let/materials/calendar/domain/model/PurchaseCalendarStockWarehouseVO.java`
- Create: `backend/src/main/java/egovframework/let/materials/calendar/domain/model/PurchaseCalendarStockMovementVO.java`
- Create: `backend/src/main/java/egovframework/let/materials/calendar/domain/model/PurchaseCalendarIncomingOrderVO.java`
- Create: `backend/src/main/java/egovframework/let/materials/calendar/domain/model/PurchaseCalendarItemStockVO.java`

VO는 순수 데이터 홀더라 TDD 대상이 아니다(뒤 Task들의 컴파일 의존성). Lombok `@Getter @Setter`를 영업 VO와 동일하게 쓴다.

**Interfaces:**
- Produces: 아래 전체 필드 목록 그대로. Task 3(Mapper)·Task 4(Service)·Task 5(Controller)가 이 필드명을 그대로 참조한다.

- [ ] **Step 1: 전체 VO 작성**

`PurchaseCalendarSearchVO.java`:
```java
package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;

import lombok.Getter;
import lombok.Setter;

/** 구매 종합캘린더 조회 조건. tenantId는 서비스가 로그인 사용자 값으로 항상 덮어쓴다(요청 값 무시). */
@Getter
@Setter
public class PurchaseCalendarSearchVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long tenantId;
    private String startDate;
    private String endDate;
    private String keyword;
    private String supplierKeyword;
    private String itemKeyword;
    private String orderNo;
    /** '' 전체, RECEIVED 입고완료, INSPECT_WAITING 검사대기, LATE 지연, CLOSING_PENDING 마감대기 */
    private String progressFilter;
}
```

`PurchaseCalendarEventVO.java`:
```java
package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

/**
 * 일정 1건 = 발주상세 1행. SQL은 원값과 건수만 채우고, 4개 상태 문자열·remainQty·late는
 * 서비스가 PurchaseCalendarStatusRules로 채운다.
 */
@Getter
@Setter
public class PurchaseCalendarEventVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long purchaseOrderId;
    private Long purchaseOrderDetailId;
    private String orderNo;
    private String orderDt;
    private String eventDate;
    private Long supplierId;
    private String supplierName;
    private String ordererName;
    private Long materialId;
    private String materialCode;
    private String materialName;
    private String materialSpec;
    private String unit;
    private BigDecimal orderQty;
    private BigDecimal onhandQty;
    private String inspectAt;
    private BigDecimal arrivedQty;
    private BigDecimal inspectPassQty;
    private BigDecimal inspectFailQty;
    private BigDecimal receivedQty;
    private int receiptCount;
    private int closedCount;
    private BigDecimal remainQty;
    private String arrivalStatus;
    private String inspectionStatus;
    private String receiptStatus;
    private String closingStatus;
    private boolean late;
    private String remark;
}
```

`PurchaseCalendarSummaryVO.java`:
```java
package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarSummaryVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private int totalOrders;
    private int receivedCount;
    private int inspectWaitingCount;
    private int lateCount;
    private int closingWaitingCount;
}
```

`PurchaseCalendarResultVO.java`:
```java
package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarResultVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private List<PurchaseCalendarEventVO> events;
    private PurchaseCalendarSummaryVO summary;
}
```

`PurchaseCalendarAuthorVO.java`:
```java
package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;

import lombok.Getter;
import lombok.Setter;

/** 상세 패널 머리글에 표시하는 발주 헤더 작성자. */
@Getter
@Setter
public class PurchaseCalendarAuthorVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private String createdBy;
    private String createdByName;
    private String createdByProfileImage;
    /** yyyy-MM-dd HH:mm */
    private String createdAt;
}
```

`PurchaseCalendarLinkedArrivalVO.java`:
```java
package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarLinkedArrivalVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long purchaseArrivalId;
    private Long purchaseArrivalDetailId;
    private String arrivalNo;
    private String arrivalDt;
    private BigDecimal arrivalQty;
    private String inspectAt;
}
```

`PurchaseCalendarLinkedInspectionVO.java`:
```java
package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarLinkedInspectionVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long qualityInspectionId;
    private Long qualityInspectionDetailId;
    private String inspectionNo;
    private String inspectionDt;
    private BigDecimal passQty;
    private BigDecimal failQty;
}
```

`PurchaseCalendarLinkedReceiptVO.java`:
```java
package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarLinkedReceiptVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long purchaseReceiptId;
    private Long purchaseReceiptDetailId;
    private String receiptNo;
    private String receiptDt;
    private BigDecimal receiptQty;
    /** YYYY-MM, 미마감이면 null */
    private String closingMonth;
}
```

`PurchaseCalendarOrderLineDetailVO.java`:
```java
package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarOrderLineDetailVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private PurchaseCalendarEventVO event;
    private PurchaseCalendarAuthorVO author;
    private List<PurchaseCalendarLinkedArrivalVO> linkedArrivals;
    private List<PurchaseCalendarLinkedInspectionVO> linkedInspections;
    private List<PurchaseCalendarLinkedReceiptVO> linkedReceipts;
}
```

`PurchaseCalendarStockWarehouseVO.java`:
```java
package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarStockWarehouseVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private String warehouseName;
    private BigDecimal stockQty;
}
```

`PurchaseCalendarStockMovementVO.java`:
```java
package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarStockMovementVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private String postingDt;
    private BigDecimal qty;
    private String sourceNo;
}
```

`PurchaseCalendarIncomingOrderVO.java`:
```java
package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarIncomingOrderVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private String orderNo;
    private String deliveryDt;
    private BigDecimal orderQty;
    private BigDecimal receivedQty;
    private BigDecimal remainingQty;
}
```

`PurchaseCalendarItemStockVO.java`:
```java
package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarItemStockVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long materialId;
    private BigDecimal onhandQty;
    private List<PurchaseCalendarStockWarehouseVO> warehouses;
    private List<PurchaseCalendarStockMovementVO> recentReceipts;
    private List<PurchaseCalendarStockMovementVO> recentOutbound;
    private List<PurchaseCalendarIncomingOrderVO> incoming;
}
```

- [ ] **Step 2: 컴파일 확인**

Run: `scripts/build-backend.sh`
Expected: BUILD SUCCESS (아직 아무것도 참조하지 않으므로 컴파일만 통과하면 됨)

- [ ] **Step 3: 커밋**

```bash
git add backend/src/main/java/egovframework/let/materials/calendar/domain/model/
git commit -m "feat(materials-calendar): add purchase calendar domain VOs"
```

---

### Task 3: 백엔드 — Mapper XML + DAO + 계약 테스트

**Files:**
- Create: `backend/src/main/resources/egovframework/mapper/let/materials/calendar/EgovPurchaseCalendar_SQL_postgresql.xml`
- Create: `backend/src/main/java/egovframework/let/materials/calendar/domain/repository/PurchaseCalendarDAO.java`
- Test: `backend/src/test/java/egovframework/let/materials/calendar/mapper/PurchaseCalendarMapperTest.java`

**Interfaces:**
- Consumes: Task 2의 VO 전체.
- Produces: `PurchaseCalendarDAO`(아래 메서드 시그니처 그대로) — Task 4(Service)가 그대로 호출한다.

**중요(정확도를 위한 지침):** 공급처명(`supplierName`)·담당자명(`ordererName`/`receiverName`/`inspectorName`)·품목 표시 컬럼(`materialCode`/`materialName`/`materialSpec`/`unit`)·창고명 JOIN 조건은 추측하지 말고 아래 기존 매퍼 파일에서 **그대로 복사**한다:
- 공급처·담당자·품목 JOIN: `backend/src/main/resources/egovframework/mapper/let/materials/order/status/EgovPurchaseOrderStatus_SQL_postgresql.xml` (발주현황 매퍼)의 `tb_customer_info`/`tb_user`/`tb_material_info` JOIN 조각을 그대로 가져온다.
- 작성자(프로필·이름·등록일시) JOIN: 영업 캘린더 매퍼(`backend/src/main/resources/egovframework/mapper/let/sales/calendar/EgovSalesCalendar_SQL_postgresql.xml`)의 `selectOrderAuthor`에서 `tb_login_account`/`tb_user` JOIN 조각을 그대로 가져오되 `tb_sales_order_hd`를 `tb_purchase_order_hd`로 바꾼다.

- [ ] **Step 1: 실패하는 계약 테스트 작성**

영업 캘린더의 `SalesCalendarMapperTest.java`와 같은 방식(DB 연결 없이 MyBatis `XMLMapperBuilder`로 XML을 파싱해 바인딩된 SQL 문자열을 검사)으로 작성한다. 그 파일을 열어 테스트 셋업 보일러플레이트(Configuration 생성 부분)를 그대로 복사하고 아래 테스트 바디로 교체한다.

```java
package egovframework.let.materials.calendar.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.Reader;
import java.util.HashMap;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.mapping.BoundSql;
import org.apache.ibatis.mapping.MappedStatement;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import egovframework.let.materials.calendar.domain.model.PurchaseCalendarSearchVO;

/** SalesCalendarMapperTest와 같은 방식: DB 없이 XML을 파싱해 바인딩된 SQL 문자열 계약만 검사한다. */
class PurchaseCalendarMapperTest {
    private static final String RESOURCE =
            "egovframework/mapper/let/materials/calendar/EgovPurchaseCalendar_SQL_postgresql.xml";
    private Configuration configuration;

    @BeforeEach
    void setUp() throws Exception {
        configuration = new Configuration();
        try (Reader reader = Resources.getResourceAsReader(RESOURCE)) {
            new XMLMapperBuilder(reader, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
    }

    private String boundSql(String statementId, Object param) {
        MappedStatement statement = configuration.getMappedStatement("PurchaseCalendarDAO." + statementId);
        BoundSql boundSql = statement.getBoundSql(param);
        return boundSql.getSql();
    }

    @Test
    void selectEvents는_테넌트_스코프와_팬아웃없는_서브쿼리_집계를_쓴다() {
        PurchaseCalendarSearchVO search = new PurchaseCalendarSearchVO();
        search.setTenantId(1L);
        search.setStartDate("2026-12-01");
        search.setEndDate("2026-12-31");
        String sql = boundSql("selectEvents", search);

        assertThat(sql).contains("tb_purchase_order_dt").contains("tb_purchase_order_hd");
        assertThat(sql).contains("tenant_id");
        // 가입고/검사/입고 집계는 메인 FROM에 직접 JOIN하지 않고 서브쿼리로만 연결한다(팬아웃 방지).
        assertThat(sql).doesNotContain("JOIN tb_purchase_arrival_dt ad\n");
        assertThat(sql).contains("GROUP BY").contains("purchase_order_detail_id");
        // SQL 인젝션 취약 ${} 미사용.
        assertThat(sql).doesNotContain("${");
    }

    @Test
    void selectEvents는_가입고수량_공식이_발주현황과_동일하다() {
        PurchaseCalendarSearchVO search = new PurchaseCalendarSearchVO();
        search.setTenantId(1L);
        search.setStartDate("2026-12-01");
        search.setEndDate("2026-12-31");
        String sql = boundSql("selectEvents", search);

        assertThat(sql).contains("SUM(ad.arrival_qty)");
        assertThat(sql).contains("tb_quality_inspection_dt fd");
        assertThat(sql).contains("SUM(fd.fail_qty)");
    }

    @Test
    void selectLinkedReceipts는_closing_month로_마감여부를_판정한다() {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", 1L);
        params.put("eventId", 10L);
        String sql = boundSql("selectLinkedReceipts", params);

        assertThat(sql).contains("closing_month");
        assertThat(sql).contains("purchase_order_detail_id");
    }

    @Test
    void selectRecentMovements는_역분개_행을_제외한다() {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", 1L);
        params.put("materialId", 1L);
        params.put("ioType", "PURCHASE_RECEIPT");
        params.put("ioSign", (short) 1);
        params.put("limit", 5);
        String sql = boundSql("selectRecentMovements", params);

        assertThat(sql).contains("tb_stock_ledger");
        assertThat(sql).contains("reverse_ledger_id IS NULL");
        assertThat(sql).doesNotContain("${");
    }
}
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `scripts/test-backend.sh 'PurchaseCalendarMapperTest'`
Expected: FAIL (리소스 `egovframework/mapper/let/materials/calendar/EgovPurchaseCalendar_SQL_postgresql.xml` 없음)

- [ ] **Step 3: Mapper XML 작성**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE mapper PUBLIC "-//mybatis.org//DTD Mapper 3.0//EN" "http://mybatis.org/dtd/mybatis-3-mapper.dtd">
<!-- 구매 종합캘린더(읽기 전용). 일정 1건 = 발주상세 1행. 가입고·검사·입고·마감 집계는
     purchase_order_detail_id로 GROUP BY한 서브쿼리만 LEFT JOIN한다(조인 팬아웃 금지). -->
<mapper namespace="PurchaseCalendarDAO">

    <!-- 가입고 집계: 유효 가입고 합 - 유효 수입검사 불합격 합(발주현황 arrivedQty와 동일 공식) -->
    <sql id="arrivalAgg">
        LEFT JOIN (
            SELECT ad.purchase_order_detail_id AS purchase_order_detail_id,
                   SUM(ad.arrival_qty) - COALESCE((
                       SELECT SUM(fd.fail_qty) FROM tb_quality_inspection_dt fd
                       JOIN tb_quality_inspection_hd ih
                         ON ih.quality_inspection_id = fd.quality_inspection_id
                        AND ih.tenant_id = fd.tenant_id
                       WHERE fd.purchase_order_detail_id = ad.purchase_order_detail_id
                         AND ih.tenant_id = #{tenantId, jdbcType=BIGINT}
                         AND ih.use_at = 'Y'
                   ), 0) AS arrived_qty
              FROM tb_purchase_arrival_dt ad
              JOIN tb_purchase_arrival_hd ah
                ON ah.purchase_arrival_id = ad.purchase_arrival_id
               AND ah.tenant_id = ad.tenant_id
             WHERE ah.tenant_id = #{tenantId, jdbcType=BIGINT}
               AND ah.use_at = 'Y'
             GROUP BY ad.purchase_order_detail_id
        ) arr ON arr.purchase_order_detail_id = od.purchase_order_detail_id
    </sql>

    <!-- 검사 집계: 발주상세에 연결된 전체 검사상세의 합격·불합격 합 -->
    <sql id="inspectAgg">
        LEFT JOIN (
            SELECT fd.purchase_order_detail_id AS purchase_order_detail_id,
                   SUM(fd.pass_qty) AS pass_qty,
                   SUM(fd.fail_qty) AS fail_qty
              FROM tb_quality_inspection_dt fd
              JOIN tb_quality_inspection_hd ih
                ON ih.quality_inspection_id = fd.quality_inspection_id
               AND ih.tenant_id = fd.tenant_id
             WHERE ih.tenant_id = #{tenantId, jdbcType=BIGINT}
               AND ih.use_at = 'Y'
             GROUP BY fd.purchase_order_detail_id
        ) insp ON insp.purchase_order_detail_id = od.purchase_order_detail_id
    </sql>

    <!-- 입고·마감 집계: 유효 입고 합과, 그중 매입마감(closing_month 채워짐) 건수·수량 -->
    <sql id="receiptAgg">
        LEFT JOIN (
            SELECT rd.purchase_order_detail_id AS purchase_order_detail_id,
                   SUM(rd.receipt_qty) AS received_qty,
                   COUNT(*) AS receipt_count,
                   COUNT(*) FILTER (WHERE rd.closing_month IS NOT NULL) AS closed_count
              FROM tb_purchase_receipt_dt rd
              JOIN tb_purchase_receipt_hd rh
                ON rh.purchase_receipt_id = rd.purchase_receipt_id
               AND rh.tenant_id = rd.tenant_id
             WHERE rh.tenant_id = #{tenantId, jdbcType=BIGINT}
               AND rh.use_at = 'Y'
             GROUP BY rd.purchase_order_detail_id
        ) rcpt ON rcpt.purchase_order_detail_id = od.purchase_order_detail_id
    </sql>

    <!--
      TODO(구현자, Task 3 Step 3에서 반드시 채울 것): 아래 eventSelect의 공급처명(c)·담당자명(u)·품목(m) JOIN은
      EgovPurchaseOrderStatus_SQL_postgresql.xml의 selectOrderStatusList에서 쓰는 JOIN 조각을 그대로 복사해
      ON 조건을 맞춘다(추측 금지). 아래는 그 JOIN들이 들어갈 자리의 뼈대다.
    -->
    <sql id="eventSelect">
        SELECT od.purchase_order_detail_id AS purchaseOrderDetailId,
               oh.purchase_order_id AS purchaseOrderId,
               oh.order_no AS orderNo,
               to_char(oh.order_dt, 'YYYY-MM-DD') AS orderDt,
               to_char(od.delivery_dt, 'YYYY-MM-DD') AS eventDate,
               oh.supplier_id AS supplierId,
               c.customer_name AS supplierName,
               u.user_nm AS ordererName,
               od.material_id AS materialId,
               m.material_code AS materialCode,
               m.material_name AS materialName,
               m.material_spec AS materialSpec,
               m.unit AS unit,
               od.order_qty AS orderQty,
               od.inspect_at AS inspectAt,
               (SELECT COALESCE(SUM(oh2.stock_qty), 0) FROM tb_stock_onhand oh2
                 WHERE oh2.tenant_id = od.tenant_id AND oh2.material_id = od.material_id) AS onhandQty,
               COALESCE(arr.arrived_qty, 0) AS arrivedQty,
               COALESCE(insp.pass_qty, 0) AS inspectPassQty,
               COALESCE(insp.fail_qty, 0) AS inspectFailQty,
               COALESCE(rcpt.received_qty, 0) AS receivedQty,
               COALESCE(rcpt.receipt_count, 0) AS receiptCount,
               COALESCE(rcpt.closed_count, 0) AS closedCount,
               GREATEST(od.order_qty - COALESCE(arr.arrived_qty, 0), 0) AS remainQty,
               od.remark AS remark
          FROM tb_purchase_order_dt od
          JOIN tb_purchase_order_hd oh
            ON oh.purchase_order_id = od.purchase_order_id
           AND oh.tenant_id = od.tenant_id
          JOIN tb_customer_info c
            ON c.customer_id = oh.supplier_id
           AND c.tenant_id = oh.tenant_id
          JOIN tb_material_info m
            ON m.material_id = od.material_id
           AND m.tenant_id = od.tenant_id
          LEFT JOIN tb_user u
            ON u.user_id = oh.orderer_id
           AND u.tenant_id = oh.tenant_id
          <include refid="arrivalAgg"/>
          <include refid="inspectAgg"/>
          <include refid="receiptAgg"/>
         WHERE od.tenant_id = #{tenantId, jdbcType=BIGINT}
           AND oh.use_at = 'Y'
           AND od.delivery_dt IS NOT NULL
    </sql>

    <sql id="searchFilters">
        <if test="supplierKeyword != null and supplierKeyword != ''">
          AND (c.customer_name ILIKE '%' || #{supplierKeyword} || '%'
               OR c.customer_code ILIKE '%' || #{supplierKeyword} || '%')
        </if>
        <if test="itemKeyword != null and itemKeyword != ''">
          AND (m.material_code ILIKE '%' || #{itemKeyword} || '%'
               OR m.material_name ILIKE '%' || #{itemKeyword} || '%')
        </if>
        <if test="orderNo != null and orderNo != ''">
          AND oh.order_no ILIKE '%' || #{orderNo} || '%'
        </if>
        <if test="keyword != null and keyword != ''">
          AND (c.customer_name ILIKE '%' || #{keyword} || '%'
               OR m.material_name ILIKE '%' || #{keyword} || '%'
               OR m.material_code ILIKE '%' || #{keyword} || '%'
               OR oh.order_no ILIKE '%' || #{keyword} || '%')
        </if>
    </sql>

    <select id="selectEvents"
            parameterType="egovframework.let.materials.calendar.domain.model.PurchaseCalendarSearchVO"
            resultType="egovframework.let.materials.calendar.domain.model.PurchaseCalendarEventVO">
        <include refid="eventSelect"/>
          AND od.delivery_dt BETWEEN CAST(#{startDate} AS DATE) AND CAST(#{endDate} AS DATE)
        <include refid="searchFilters"/>
        ORDER BY od.delivery_dt, c.customer_name, od.purchase_order_detail_id
    </select>

    <select id="selectEvent" parameterType="map"
            resultType="egovframework.let.materials.calendar.domain.model.PurchaseCalendarEventVO">
        <include refid="eventSelect"/>
          AND od.purchase_order_detail_id = #{eventId, jdbcType=BIGINT}
    </select>

    <!--
      TODO(구현자): 작성자 조회는 영업 캘린더 selectOrderAuthor의 tb_login_account/tb_user JOIN을
      그대로 복사하고 tb_sales_order_hd -> tb_purchase_order_hd, sales_order_id -> purchase_order_id로 바꾼다.
    -->
    <select id="selectOrderAuthor" parameterType="map"
            resultType="egovframework.let.materials.calendar.domain.model.PurchaseCalendarAuthorVO">
        SELECT oh.created_by AS createdBy,
               u.user_nm AS createdByName,
               la.profile_image AS createdByProfileImage,
               to_char(oh.created_at, 'YYYY-MM-DD HH24:MI') AS createdAt
          FROM tb_purchase_order_hd oh
          LEFT JOIN tb_login_account la
            ON la.login_code = oh.created_by
           AND la.tenant_id = oh.tenant_id
          LEFT JOIN tb_user u
            ON u.login_id = la.login_id
           AND u.tenant_id = la.tenant_id
         WHERE oh.purchase_order_id = #{documentId, jdbcType=BIGINT}
           AND oh.tenant_id = #{tenantId, jdbcType=BIGINT}
           AND oh.use_at = 'Y'
    </select>

    <select id="selectLinkedArrivals" parameterType="map"
            resultType="egovframework.let.materials.calendar.domain.model.PurchaseCalendarLinkedArrivalVO">
        SELECT ad.purchase_arrival_id AS purchaseArrivalId,
               ad.purchase_arrival_detail_id AS purchaseArrivalDetailId,
               ah.arrival_no AS arrivalNo,
               to_char(ah.arrival_dt, 'YYYY-MM-DD') AS arrivalDt,
               ad.arrival_qty AS arrivalQty,
               ad.inspect_at AS inspectAt
          FROM tb_purchase_arrival_dt ad
          JOIN tb_purchase_arrival_hd ah
            ON ah.purchase_arrival_id = ad.purchase_arrival_id
           AND ah.tenant_id = ad.tenant_id
         WHERE ad.tenant_id = #{tenantId, jdbcType=BIGINT}
           AND ad.purchase_order_detail_id = #{eventId, jdbcType=BIGINT}
           AND ah.use_at = 'Y'
         ORDER BY ah.arrival_dt, ad.purchase_arrival_detail_id
    </select>

    <select id="selectLinkedInspections" parameterType="map"
            resultType="egovframework.let.materials.calendar.domain.model.PurchaseCalendarLinkedInspectionVO">
        SELECT idt.quality_inspection_id AS qualityInspectionId,
               idt.quality_inspection_detail_id AS qualityInspectionDetailId,
               ih.inspection_no AS inspectionNo,
               to_char(ih.inspection_dt, 'YYYY-MM-DD') AS inspectionDt,
               idt.pass_qty AS passQty,
               idt.fail_qty AS failQty
          FROM tb_quality_inspection_dt idt
          JOIN tb_quality_inspection_hd ih
            ON ih.quality_inspection_id = idt.quality_inspection_id
           AND ih.tenant_id = idt.tenant_id
         WHERE idt.tenant_id = #{tenantId, jdbcType=BIGINT}
           AND idt.purchase_order_detail_id = #{eventId, jdbcType=BIGINT}
           AND ih.use_at = 'Y'
         ORDER BY ih.inspection_dt, idt.quality_inspection_detail_id
    </select>

    <select id="selectLinkedReceipts" parameterType="map"
            resultType="egovframework.let.materials.calendar.domain.model.PurchaseCalendarLinkedReceiptVO">
        SELECT rd.purchase_receipt_id AS purchaseReceiptId,
               rd.purchase_receipt_detail_id AS purchaseReceiptDetailId,
               rh.receipt_no AS receiptNo,
               to_char(rh.receipt_dt, 'YYYY-MM-DD') AS receiptDt,
               rd.receipt_qty AS receiptQty,
               rd.closing_month AS closingMonth
          FROM tb_purchase_receipt_dt rd
          JOIN tb_purchase_receipt_hd rh
            ON rh.purchase_receipt_id = rd.purchase_receipt_id
           AND rh.tenant_id = rd.tenant_id
         WHERE rd.tenant_id = #{tenantId, jdbcType=BIGINT}
           AND rd.purchase_order_detail_id = #{eventId, jdbcType=BIGINT}
           AND rh.use_at = 'Y'
         ORDER BY rh.receipt_dt, rd.purchase_receipt_detail_id
    </select>

    <!-- 품목 재고 상태(상세 패널 재고 서브패널). 영업 캘린더 selectOnhandByWarehouse와 동일 쿼리(읽기 전용). -->
    <select id="selectOnhandByWarehouse" parameterType="map"
            resultType="egovframework.let.materials.calendar.domain.model.PurchaseCalendarStockWarehouseVO">
        SELECT w.warehouse_name AS warehouseName,
               SUM(o.stock_qty) AS stockQty
          FROM tb_stock_onhand o
          JOIN tb_warehouse w
            ON w.warehouse_id = o.warehouse_id
           AND w.tenant_id = o.tenant_id
         WHERE o.tenant_id = #{tenantId, jdbcType=BIGINT}
           AND o.material_id = #{materialId, jdbcType=BIGINT}
         GROUP BY w.warehouse_id, w.warehouse_name
        HAVING SUM(o.stock_qty) != 0
         ORDER BY w.warehouse_name
    </select>

    <!-- 되돌림 행과, 되돌려진 원본 행은 제외한다(영업 캘린더 selectRecentMovements와 동일). -->
    <select id="selectRecentMovements" parameterType="map"
            resultType="egovframework.let.materials.calendar.domain.model.PurchaseCalendarStockMovementVO">
        SELECT to_char(l.posting_dt, 'YYYY-MM-DD') AS postingDt,
               l.io_qty AS qty,
               l.source_no AS sourceNo
          FROM tb_stock_ledger l
         WHERE l.tenant_id = #{tenantId, jdbcType=BIGINT}
           AND l.material_id = #{materialId, jdbcType=BIGINT}
           AND l.io_type = #{ioType, jdbcType=VARCHAR}
           AND l.io_sign = #{ioSign, jdbcType=SMALLINT}
           AND l.reverse_ledger_id IS NULL
           AND NOT EXISTS (SELECT 1 FROM tb_stock_ledger r WHERE r.reverse_ledger_id = l.stock_ledger_id
                              AND r.tenant_id = l.tenant_id)
         ORDER BY l.posting_dt DESC, l.stock_ledger_id DESC
         LIMIT #{limit, jdbcType=INTEGER}
    </select>

    <!-- 같은 품목의 다른(미입고) 발주상세: 발주현황의 receipt_close_at='N' 기준과 동일 -->
    <select id="selectIncomingOrders" parameterType="map"
            resultType="egovframework.let.materials.calendar.domain.model.PurchaseCalendarIncomingOrderVO">
        SELECT oh.order_no AS orderNo,
               to_char(od.delivery_dt, 'YYYY-MM-DD') AS deliveryDt,
               od.order_qty AS orderQty,
               COALESCE(SUM(rd.receipt_qty), 0) AS receivedQty,
               od.order_qty - COALESCE(SUM(rd.receipt_qty), 0) AS remainingQty
          FROM tb_purchase_order_dt od
          JOIN tb_purchase_order_hd oh
            ON oh.purchase_order_id = od.purchase_order_id
           AND oh.tenant_id = od.tenant_id
          LEFT JOIN (tb_purchase_receipt_dt rd
                     JOIN tb_purchase_receipt_hd rh
                       ON rh.purchase_receipt_id = rd.purchase_receipt_id
                      AND rh.tenant_id = rd.tenant_id
                      AND rh.use_at = 'Y')
            ON rd.purchase_order_detail_id = od.purchase_order_detail_id
           AND rd.tenant_id = od.tenant_id
         WHERE od.tenant_id = #{tenantId, jdbcType=BIGINT}
           AND od.material_id = #{materialId, jdbcType=BIGINT}
           AND oh.use_at = 'Y'
           AND od.receipt_close_at = 'N'
         GROUP BY oh.order_no, od.delivery_dt, od.order_qty, od.purchase_order_detail_id
        HAVING od.order_qty - COALESCE(SUM(rd.receipt_qty), 0) &gt; 0
         ORDER BY od.delivery_dt, od.purchase_order_detail_id
         LIMIT 10
    </select>
</mapper>
```

삭제할 것: 위 XML 안의 두 `<!-- TODO(구현자...) -->` 주석은 Step 3을 끝내면서(공급처·담당자·품목 JOIN, 작성자 JOIN을 실제 파일에서 복사해 넣은 뒤) 반드시 지운다. 지우지 않고 다음 Step으로 넘어가지 않는다.

- [ ] **Step 4: DAO 인터페이스 작성**

```java
package egovframework.let.materials.calendar.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.mapper.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.materials.calendar.domain.model.PurchaseCalendarAuthorVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarEventVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarIncomingOrderVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarLinkedArrivalVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarLinkedInspectionVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarLinkedReceiptVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarSearchVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarStockMovementVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarStockWarehouseVO;

@Repository
public class PurchaseCalendarDAO extends EgovAbstractMapper {

    public List<PurchaseCalendarEventVO> selectEvents(PurchaseCalendarSearchVO search) throws Exception {
        return selectList("PurchaseCalendarDAO.selectEvents", search);
    }

    public PurchaseCalendarEventVO selectEvent(Map<String, Object> params) throws Exception {
        return (PurchaseCalendarEventVO) selectOne("PurchaseCalendarDAO.selectEvent", params);
    }

    public PurchaseCalendarAuthorVO selectOrderAuthor(Map<String, Object> params) throws Exception {
        return (PurchaseCalendarAuthorVO) selectOne("PurchaseCalendarDAO.selectOrderAuthor", params);
    }

    public List<PurchaseCalendarLinkedArrivalVO> selectLinkedArrivals(Map<String, Object> params) throws Exception {
        return selectList("PurchaseCalendarDAO.selectLinkedArrivals", params);
    }

    public List<PurchaseCalendarLinkedInspectionVO> selectLinkedInspections(Map<String, Object> params) throws Exception {
        return selectList("PurchaseCalendarDAO.selectLinkedInspections", params);
    }

    public List<PurchaseCalendarLinkedReceiptVO> selectLinkedReceipts(Map<String, Object> params) throws Exception {
        return selectList("PurchaseCalendarDAO.selectLinkedReceipts", params);
    }

    public List<PurchaseCalendarStockWarehouseVO> selectOnhandByWarehouse(Map<String, Object> params) throws Exception {
        return selectList("PurchaseCalendarDAO.selectOnhandByWarehouse", params);
    }

    public List<PurchaseCalendarStockMovementVO> selectRecentMovements(Map<String, Object> params) throws Exception {
        return selectList("PurchaseCalendarDAO.selectRecentMovements", params);
    }

    public List<PurchaseCalendarIncomingOrderVO> selectIncomingOrders(Map<String, Object> params) throws Exception {
        return selectList("PurchaseCalendarDAO.selectIncomingOrders", params);
    }
}
```

- [ ] **Step 5: 테스트 통과 확인**

Run: `scripts/test-backend.sh 'PurchaseCalendarMapperTest'`
Expected: PASS (4 tests). 실패하면 먼저 `EgovPurchaseOrderStatus_SQL_postgresql.xml`과 실제 컬럼명을 다시 대조한다(특히 `oh.orderer_id`→`tb_user` JOIN 키는 발주현황 매퍼의 실제 조건으로 바꿔야 할 수 있다).

- [ ] **Step 6: 커밋**

```bash
git add backend/src/main/resources/egovframework/mapper/let/materials/calendar/ backend/src/main/java/egovframework/let/materials/calendar/domain/repository/ backend/src/test/java/egovframework/let/materials/calendar/mapper/
git commit -m "feat(materials-calendar): add purchase calendar mapper and DAO"
```

---

### Task 4: 백엔드 — Service 인터페이스/구현 + 테스트

**Files:**
- Create: `backend/src/main/java/egovframework/let/materials/calendar/service/PurchaseCalendarService.java`
- Create: `backend/src/main/java/egovframework/let/materials/calendar/service/impl/PurchaseCalendarServiceImpl.java`
- Test: `backend/src/test/java/egovframework/let/materials/calendar/service/impl/PurchaseCalendarServiceImplTest.java`

**Interfaces:**
- Consumes: `PurchaseCalendarDAO`(Task 3), `PurchaseCalendarStatusRules`(Task 1), Task 2 VO 전체.
- Produces: `PurchaseCalendarService.listEvents(Long tenantId, PurchaseCalendarSearchVO search): PurchaseCalendarResultVO`, `getOrderLineDetail(Long tenantId, Long purchaseOrderDetailId): PurchaseCalendarOrderLineDetailVO`, `getItemStock(Long tenantId, Long materialId): PurchaseCalendarItemStockVO`.존재하지 않는 `purchaseOrderDetailId`는 `ResponseStatusException(HttpStatus.NOT_FOUND)`를 던진다. 기간 검증 실패는 `ResponseStatusException(HttpStatus.BAD_REQUEST)`. Task 5(Controller)가 이 메서드들을 그대로 호출한다.

- [ ] **Step 1: 실패하는 테스트 작성**

```java
package egovframework.let.materials.calendar.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.materials.calendar.domain.model.PurchaseCalendarEventVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarResultVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarSearchVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarStockWarehouseVO;
import egovframework.let.materials.calendar.domain.repository.PurchaseCalendarDAO;

class PurchaseCalendarServiceImplTest {
    private PurchaseCalendarDAO dao;
    private PurchaseCalendarServiceImpl service;

    @BeforeEach
    void setUp() {
        dao = mock(PurchaseCalendarDAO.class);
        Clock fixedClock = Clock.fixed(Instant.parse("2026-12-18T03:00:00Z"), ZoneOffset.UTC);
        service = new PurchaseCalendarServiceImpl(dao, fixedClock);
    }

    private PurchaseCalendarEventVO rawEvent(String eventDate, BigDecimal orderQty, BigDecimal arrivedQty,
            String inspectAt, BigDecimal passQty, BigDecimal failQty, BigDecimal receivedQty,
            int receiptCount, int closedCount) {
        PurchaseCalendarEventVO event = new PurchaseCalendarEventVO();
        event.setPurchaseOrderDetailId(1L);
        event.setEventDate(eventDate);
        event.setOrderQty(orderQty);
        event.setArrivedQty(arrivedQty);
        event.setInspectAt(inspectAt);
        event.setInspectPassQty(passQty);
        event.setInspectFailQty(failQty);
        event.setReceivedQty(receivedQty);
        event.setReceiptCount(receiptCount);
        event.setClosedCount(closedCount);
        return event;
    }

    @Test
    void 테넌트는_요청값이_아니라_로그인_사용자에서만_정한다() throws Exception {
        PurchaseCalendarSearchVO search = new PurchaseCalendarSearchVO();
        search.setTenantId(999L);
        search.setStartDate("2026-12-01");
        search.setEndDate("2026-12-31");
        when(dao.selectEvents(any())).thenReturn(new ArrayList<>());

        service.listEvents(71L, search);

        ArgumentCaptor<PurchaseCalendarSearchVO> captor = ArgumentCaptor.forClass(PurchaseCalendarSearchVO.class);
        verify(dao).selectEvents(captor.capture());
        assertThat(captor.getValue().getTenantId()).isEqualTo(71L);
    }

    @Test
    void 조회기간이_93일을_넘으면_400() {
        PurchaseCalendarSearchVO search = new PurchaseCalendarSearchVO();
        search.setStartDate("2026-01-01");
        search.setEndDate("2026-12-31");

        assertThatThrownBy(() -> service.listEvents(1L, search))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode().value()).isEqualTo(400));
    }

    @Test
    void 무검사_라인은_가입고_부분이면_검사도_부분으로_본다() throws Exception {
        PurchaseCalendarEventVO raw = rawEvent("2026-12-20", new BigDecimal("100"), new BigDecimal("40"),
                "N", BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, 0, 0);
        when(dao.selectEvents(any())).thenReturn(Collections.singletonList(raw));
        PurchaseCalendarSearchVO search = new PurchaseCalendarSearchVO();
        search.setStartDate("2026-12-01");
        search.setEndDate("2026-12-31");

        PurchaseCalendarResultVO result = service.listEvents(1L, search);

        PurchaseCalendarEventVO event = result.getEvents().get(0);
        assertThat(event.getArrivalStatus()).isEqualTo("PARTIAL");
        assertThat(event.getInspectionStatus()).isEqualTo("PARTIAL");
    }

    @Test
    void 요약카드_집계가_상태별_건수와_일치한다() throws Exception {
        PurchaseCalendarEventVO received = rawEvent("2026-12-10", new BigDecimal("10"), new BigDecimal("10"),
                "N", BigDecimal.ZERO, BigDecimal.ZERO, new BigDecimal("10"), 1, 0);
        PurchaseCalendarEventVO late = rawEvent("2026-12-01", new BigDecimal("10"), BigDecimal.ZERO,
                "N", BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, 0, 0);
        List<PurchaseCalendarEventVO> raws = new ArrayList<>();
        raws.add(received);
        raws.add(late);
        when(dao.selectEvents(any())).thenReturn(raws);
        PurchaseCalendarSearchVO search = new PurchaseCalendarSearchVO();
        search.setStartDate("2026-12-01");
        search.setEndDate("2026-12-31");

        PurchaseCalendarResultVO result = service.listEvents(1L, search);

        assertThat(result.getSummary().getTotalOrders()).isEqualTo(2);
        assertThat(result.getSummary().getReceivedCount()).isEqualTo(1);
        assertThat(result.getSummary().getLateCount()).isEqualTo(1);
        assertThat(result.getSummary().getClosingWaitingCount()).isEqualTo(1);
    }

    @Test
    void 존재하지_않는_발주상세_상세조회는_404() throws Exception {
        when(dao.selectEvent(anyMap())).thenReturn(null);

        assertThatThrownBy(() -> service.getOrderLineDetail(1L, 999L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode().value()).isEqualTo(404));
    }

    @Test
    void 품목재고는_창고별_재고합계를_현재고로_쓴다() throws Exception {
        PurchaseCalendarStockWarehouseVO w1 = new PurchaseCalendarStockWarehouseVO();
        w1.setWarehouseName("1창고");
        w1.setStockQty(new BigDecimal("200"));
        PurchaseCalendarStockWarehouseVO w2 = new PurchaseCalendarStockWarehouseVO();
        w2.setWarehouseName("2창고");
        w2.setStockQty(new BigDecimal("120"));
        when(dao.selectOnhandByWarehouse(anyMap())).thenReturn(java.util.Arrays.asList(w1, w2));
        when(dao.selectRecentMovements(anyMap())).thenReturn(new ArrayList<>());
        when(dao.selectIncomingOrders(anyMap())).thenReturn(new ArrayList<>());

        var stock = service.getItemStock(1L, 5L);

        assertThat(stock.getOnhandQty()).isEqualByComparingTo(new BigDecimal("320"));
        ArgumentCaptor<Map> captor = ArgumentCaptor.forClass(Map.class);
        verify(dao, org.mockito.Mockito.times(2)).selectRecentMovements(captor.capture());
        assertThat(captor.getAllValues().get(0).get("ioType")).isEqualTo("PURCHASE_RECEIPT");
        assertThat(captor.getAllValues().get(1).get("ioType")).isEqualTo("PURCHASE_OUTBOUND");
    }
}
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `scripts/test-backend.sh 'PurchaseCalendarServiceImplTest'`
Expected: FAIL (컴파일 에러 — `PurchaseCalendarService`/`PurchaseCalendarServiceImpl` 없음)

- [ ] **Step 3: Service 인터페이스 작성**

```java
package egovframework.let.materials.calendar.service;

import egovframework.let.materials.calendar.domain.model.PurchaseCalendarItemStockVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarOrderLineDetailVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarResultVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarSearchVO;

public interface PurchaseCalendarService {
    PurchaseCalendarResultVO listEvents(Long tenantId, PurchaseCalendarSearchVO search) throws Exception;

    PurchaseCalendarOrderLineDetailVO getOrderLineDetail(Long tenantId, Long purchaseOrderDetailId) throws Exception;

    PurchaseCalendarItemStockVO getItemStock(Long tenantId, Long materialId) throws Exception;
}
```

- [ ] **Step 4: Service 구현 작성**

```java
package egovframework.let.materials.calendar.service.impl;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.materials.calendar.domain.model.PurchaseCalendarEventVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarItemStockVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarOrderLineDetailVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarResultVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarSearchVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarStockWarehouseVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarSummaryVO;
import egovframework.let.materials.calendar.domain.repository.PurchaseCalendarDAO;
import egovframework.let.materials.calendar.service.PurchaseCalendarService;

@Service
public class PurchaseCalendarServiceImpl implements PurchaseCalendarService {
    static final int MAX_PERIOD_DAYS = 93;
    private static final int RECENT_MOVEMENT_LIMIT = 5;

    private final PurchaseCalendarDAO dao;
    private final Clock clock;

    @Autowired
    public PurchaseCalendarServiceImpl(PurchaseCalendarDAO dao) {
        this(dao, Clock.systemDefaultZone());
    }

    PurchaseCalendarServiceImpl(PurchaseCalendarDAO dao, Clock clock) {
        this.dao = dao;
        this.clock = clock;
    }

    @Override
    public PurchaseCalendarResultVO listEvents(Long tenantId, PurchaseCalendarSearchVO search) throws Exception {
        LocalDate start = parseDate(search.getStartDate(), "조회 시작일");
        LocalDate end = parseDate(search.getEndDate(), "조회 종료일");
        if (start.isAfter(end)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "조회 기간의 시작일과 종료일을 확인해 주세요.");
        }
        if (ChronoUnit.DAYS.between(start, end) + 1 > MAX_PERIOD_DAYS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "조회 기간은 최대 " + MAX_PERIOD_DAYS + "일까지 가능합니다.");
        }
        // 테넌트는 요청 값이 아니라 로그인 사용자에서만 정한다.
        search.setTenantId(tenantId);

        List<PurchaseCalendarEventVO> events = dao.selectEvents(search);
        LocalDate today = LocalDate.now(clock);
        for (PurchaseCalendarEventVO event : events) {
            applyStatus(event, today);
        }
        events = filterByProgress(events, search.getProgressFilter());

        PurchaseCalendarResultVO result = new PurchaseCalendarResultVO();
        result.setEvents(events);
        result.setSummary(buildSummary(events));
        return result;
    }

    @Override
    public PurchaseCalendarOrderLineDetailVO getOrderLineDetail(Long tenantId, Long purchaseOrderDetailId) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("eventId", purchaseOrderDetailId);

        PurchaseCalendarEventVO event = dao.selectEvent(params);
        if (event == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "발주 상세를 찾을 수 없습니다.");
        }
        applyStatus(event, LocalDate.now(clock));

        Map<String, Object> authorParams = new HashMap<>();
        authorParams.put("tenantId", tenantId);
        authorParams.put("documentId", event.getPurchaseOrderId());

        PurchaseCalendarOrderLineDetailVO detail = new PurchaseCalendarOrderLineDetailVO();
        detail.setEvent(event);
        detail.setAuthor(dao.selectOrderAuthor(authorParams));
        detail.setLinkedArrivals(dao.selectLinkedArrivals(params));
        detail.setLinkedInspections(dao.selectLinkedInspections(params));
        detail.setLinkedReceipts(dao.selectLinkedReceipts(params));
        return detail;
    }

    @Override
    public PurchaseCalendarItemStockVO getItemStock(Long tenantId, Long materialId) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("materialId", materialId);

        List<PurchaseCalendarStockWarehouseVO> warehouses = dao.selectOnhandByWarehouse(params);
        BigDecimal onhandQty = BigDecimal.ZERO;
        for (PurchaseCalendarStockWarehouseVO warehouse : warehouses) {
            onhandQty = onhandQty.add(warehouse.getStockQty());
        }

        Map<String, Object> receiptParams = new HashMap<>(params);
        receiptParams.put("ioType", "PURCHASE_RECEIPT");
        receiptParams.put("ioSign", (short) 1);
        receiptParams.put("limit", RECENT_MOVEMENT_LIMIT);

        Map<String, Object> outboundParams = new HashMap<>(params);
        outboundParams.put("ioType", "PURCHASE_OUTBOUND");
        outboundParams.put("ioSign", (short) -1);
        outboundParams.put("limit", RECENT_MOVEMENT_LIMIT);

        PurchaseCalendarItemStockVO stock = new PurchaseCalendarItemStockVO();
        stock.setMaterialId(materialId);
        stock.setOnhandQty(onhandQty);
        stock.setWarehouses(warehouses);
        stock.setRecentReceipts(dao.selectRecentMovements(receiptParams));
        stock.setRecentOutbound(dao.selectRecentMovements(outboundParams));
        stock.setIncoming(dao.selectIncomingOrders(params));
        return stock;
    }

    private void applyStatus(PurchaseCalendarEventVO event, LocalDate today) {
        String arrivalStatus = PurchaseCalendarStatusRules.arrivalStatus(event.getOrderQty(), event.getArrivedQty());
        boolean inspectRequired = "Y".equals(event.getInspectAt());
        String inspectionStatus = PurchaseCalendarStatusRules.inspectionStatus(
                inspectRequired, arrivalStatus, event.getArrivedQty(), event.getInspectPassQty());
        String receiptStatus = PurchaseCalendarStatusRules.receiptStatus(event.getOrderQty(), event.getReceivedQty());
        String closingStatus = PurchaseCalendarStatusRules.closingStatus(event.getReceiptCount(), event.getClosedCount());
        LocalDate deliveryDt = parseDateOrNull(event.getEventDate());

        event.setArrivalStatus(arrivalStatus);
        event.setInspectionStatus(inspectionStatus);
        event.setReceiptStatus(receiptStatus);
        event.setClosingStatus(closingStatus);
        event.setRemainQty(PurchaseCalendarStatusRules.remaining(event.getOrderQty(), event.getArrivedQty()));
        event.setLate(PurchaseCalendarStatusRules.isLate(deliveryDt, today, receiptStatus));
    }

    private List<PurchaseCalendarEventVO> filterByProgress(List<PurchaseCalendarEventVO> events, String progressFilter) {
        if (!StringUtils.hasText(progressFilter)) {
            return events;
        }
        List<PurchaseCalendarEventVO> filtered = new ArrayList<>();
        for (PurchaseCalendarEventVO event : events) {
            if (matchesProgress(event, progressFilter)) {
                filtered.add(event);
            }
        }
        return filtered;
    }

    private boolean matchesProgress(PurchaseCalendarEventVO event, String progressFilter) {
        switch (progressFilter) {
            case "RECEIVED":
                return "DONE".equals(event.getReceiptStatus());
            case "INSPECT_WAITING":
                return !"NONE".equals(event.getArrivalStatus()) && !"DONE".equals(event.getInspectionStatus());
            case "LATE":
                return event.isLate();
            case "CLOSING_PENDING":
                return "DONE".equals(event.getReceiptStatus()) && !"DONE".equals(event.getClosingStatus());
            default:
                return true;
        }
    }

    private PurchaseCalendarSummaryVO buildSummary(List<PurchaseCalendarEventVO> events) {
        PurchaseCalendarSummaryVO summary = new PurchaseCalendarSummaryVO();
        summary.setTotalOrders(events.size());
        int received = 0;
        int inspectWaiting = 0;
        int late = 0;
        int closingWaiting = 0;
        for (PurchaseCalendarEventVO event : events) {
            if ("DONE".equals(event.getReceiptStatus())) {
                received++;
            }
            if (!"NONE".equals(event.getArrivalStatus()) && !"DONE".equals(event.getInspectionStatus())) {
                inspectWaiting++;
            }
            if (event.isLate()) {
                late++;
            }
            if ("DONE".equals(event.getReceiptStatus()) && !"DONE".equals(event.getClosingStatus())) {
                closingWaiting++;
            }
        }
        summary.setReceivedCount(received);
        summary.setInspectWaitingCount(inspectWaiting);
        summary.setLateCount(late);
        summary.setClosingWaitingCount(closingWaiting);
        return summary;
    }

    private LocalDate parseDate(String value, String label) {
        LocalDate parsed = parseDateOrNull(value);
        if (parsed == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " 형식을 확인해 주세요.");
        }
        return parsed;
    }

    private LocalDate parseDateOrNull(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        try {
            return LocalDate.parse(value);
        } catch (Exception cause) {
            return null;
        }
    }
}
```

- [ ] **Step 5: 테스트 통과 확인**

Run: `scripts/test-backend.sh 'PurchaseCalendarServiceImplTest'`
Expected: PASS (6 tests)

- [ ] **Step 6: 커밋**

```bash
git add backend/src/main/java/egovframework/let/materials/calendar/service/ backend/src/test/java/egovframework/let/materials/calendar/service/
git commit -m "feat(materials-calendar): add purchase calendar service"
```

---

### Task 5: 백엔드 — Controller + 테스트

**Files:**
- Create: `backend/src/main/java/egovframework/let/materials/calendar/controller/PurchaseCalendarApiController.java`
- Test: `backend/src/test/java/egovframework/let/materials/calendar/controller/PurchaseCalendarApiControllerTest.java`

**Interfaces:**
- Consumes: `PurchaseCalendarService`(Task 4).
- Produces: `GET /api/v1/materials/calendar/events`, `GET /api/v1/materials/calendar/order-lines/{purchaseOrderDetailId}`, `GET /api/v1/materials/calendar/items/{materialId}/stock` — Task 6(프론트 service)가 이 경로를 그대로 호출한다.

영업 캘린더(`SalesCalendarApiControllerTest`)와 같은 방식(standalone MockMvc + `LoginVO`를 가로채는 커스텀 `HandlerMethodArgumentResolver`)으로 작성한다. 그 파일의 인증 모킹 보일러플레이트(`loginUserResolver()` 메서드)를 그대로 복사한다.

- [ ] **Step 1: 실패하는 테스트 작성**

```java
package egovframework.let.materials.calendar.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import egovframework.com.cmm.LoginVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarResultVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarSummaryVO;
import egovframework.let.materials.calendar.service.PurchaseCalendarService;

/** SalesCalendarApiControllerTest와 같은 방식: standalone MockMvc + LoginVO 인자 가로채기, DB 연결 없음. */
class PurchaseCalendarApiControllerTest {
    private PurchaseCalendarService service;
    private LoginVO user;

    @BeforeEach
    void setUp() {
        service = mock(PurchaseCalendarService.class);
        user = new LoginVO();
        user.setId("tester");
        user.setTenantId(71L);
    }

    private MockMvc mockMvc() {
        return MockMvcBuilders.standaloneSetup(new PurchaseCalendarApiController(service))
                .setCustomArgumentResolvers(TestLoginUserResolver.loginUserResolver(() -> user))
                .build();
    }

    @Test
    void events는_서비스_결과를_그대로_반환한다() throws Exception {
        PurchaseCalendarResultVO resultVo = new PurchaseCalendarResultVO();
        resultVo.setEvents(new java.util.ArrayList<>());
        resultVo.setSummary(new PurchaseCalendarSummaryVO());
        when(service.listEvents(eq(71L), any())).thenReturn(resultVo);

        mockMvc().perform(get("/api/v1/materials/calendar/events")
                        .param("startDate", "2026-12-01").param("endDate", "2026-12-31"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.events").isArray());
    }

    @Test
    void 인증_안_된_요청은_401이고_서비스를_호출하지_않는다() throws Exception {
        user = null;

        mockMvc().perform(get("/api/v1/materials/calendar/events")
                        .param("startDate", "2026-12-01").param("endDate", "2026-12-31"))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(service);
    }

    @Test
    void order_lines_상세조회는_pathVariable을_그대로_서비스에_넘긴다() throws Exception {
        when(service.getOrderLineDetail(eq(71L), eq(42L)))
                .thenReturn(new egovframework.let.materials.calendar.domain.model.PurchaseCalendarOrderLineDetailVO());

        mockMvc().perform(get("/api/v1/materials/calendar/order-lines/42"))
                .andExpect(status().isOk());
    }

    @Test
    void items_stock_조회는_materialId를_그대로_서비스에_넘긴다() throws Exception {
        when(service.getItemStock(eq(71L), eq(5L)))
                .thenReturn(new egovframework.let.materials.calendar.domain.model.PurchaseCalendarItemStockVO());

        mockMvc().perform(get("/api/v1/materials/calendar/items/5/stock"))
                .andExpect(status().isOk());
    }
}
```

참고: `TestLoginUserResolver.loginUserResolver(...)`는 `SalesCalendarApiControllerTest`가 테스트 클래스 안에 private으로 직접 선언한 `HandlerMethodArgumentResolver`다(공용 유틸로 분리돼 있지 않다). 이 Step에서는 그 파일을 열어 그 private 구현을 **그대로 이 테스트 클래스 안에 복사**해 넣는다(별도 `TestLoginUserResolver` 클래스를 새로 만들지 않는다 — 위 코드의 `TestLoginUserResolver.loginUserResolver(...)` 호출부는 그 복사해 온 로컬 구현으로 바꿔 쓴다).

- [ ] **Step 2: 테스트 실패 확인**

Run: `scripts/test-backend.sh 'PurchaseCalendarApiControllerTest'`
Expected: FAIL (컴파일 에러 — `PurchaseCalendarApiController` 없음)

- [ ] **Step 3: Controller 구현 작성**

```java
package egovframework.let.materials.calendar.controller;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarSearchVO;
import egovframework.let.materials.calendar.service.PurchaseCalendarService;
import lombok.RequiredArgsConstructor;

/** 구매 종합캘린더(읽기 전용). 인증 방식은 기존 구매 조회 API(발주현황 등)와 같다. */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/materials/calendar")
public class PurchaseCalendarApiController {
    private final ResultVoHelper resultVoHelper;
    private final PurchaseCalendarService purchaseCalendarService;

    @GetMapping("/events")
    public ResultVO listEvents(@ModelAttribute PurchaseCalendarSearchVO search,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        return resultVoHelper.buildFromMap(
                java.util.Collections.singletonMap("events", purchaseCalendarService.listEvents(user.getTenantId(), search)),
                true, "");
    }

    @GetMapping("/order-lines/{purchaseOrderDetailId}")
    public ResultVO getOrderLine(@PathVariable Long purchaseOrderDetailId,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        return resultVoHelper.buildFromMap(
                java.util.Collections.singletonMap("item",
                        purchaseCalendarService.getOrderLineDetail(user.getTenantId(), purchaseOrderDetailId)),
                true, "");
    }

    @GetMapping("/items/{materialId}/stock")
    public ResultVO getItemStock(@PathVariable Long materialId,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        return resultVoHelper.buildFromMap(
                java.util.Collections.singletonMap("item",
                        purchaseCalendarService.getItemStock(user.getTenantId(), materialId)),
                true, "");
    }

    private void requireAuthenticated(LoginVO user) {
        if (user == null || user.getTenantId() == null || user.getTenantId() < 1L
                || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }
}
```

**주의(구현자 확인 필요):** `ResultVoHelper.buildFromMap(...)`의 정확한 메서드 시그니처와 응답 JSON 키(`result.events` vs 다른 키)는 `SalesCalendarApiController.java`의 실제 호출부를 열어 그대로 맞춘다(이 Step의 코드는 그 구조를 재현한 것이며, 시그니처가 다르면 실제 파일 기준으로 고친다). `ResultVoHelper`가 생성자 주입 빈이 아니라 정적 유틸이면 `@RequiredArgsConstructor`의 해당 필드를 제거한다.

- [ ] **Step 4: 테스트 통과 확인**

Run: `scripts/test-backend.sh 'PurchaseCalendarApiControllerTest'`
Expected: PASS (4 tests)

- [ ] **Step 5: 백엔드 전체 재확인**

Run: `scripts/test-backend.sh` (전체) 그리고 `scripts/build-backend.sh`
Expected: 둘 다 성공. 새 테스트 4개 파일(상태규칙/매퍼/서비스/컨트롤러) 포함 전체 그린.

- [ ] **Step 6: 커밋**

```bash
git add backend/src/main/java/egovframework/let/materials/calendar/controller/ backend/src/test/java/egovframework/let/materials/calendar/controller/
git commit -m "feat(materials-calendar): add purchase calendar controller"
```

백엔드는 여기까지다(Task 1~5). 이후 Task 6부터는 프론트엔드(`frontend/src/pages/materials/purchase-calendar/`)다.

---

### Task 6: 프론트 — 타입 + API 서비스

**Files:**
- Create: `frontend/src/pages/materials/purchase-calendar/types/purchaseCalendar.types.ts`
- Create: `frontend/src/pages/materials/purchase-calendar/services/purchaseCalendar.service.ts`
- Test: `frontend/tests/purchase-calendar-api.test.ts`

**Interfaces:**
- Produces: 아래 전체 타입, `fetchPurchaseCalendarEvents(filters, signal?): Promise<PurchaseCalendarResult>`, `fetchOrderLineDetail(purchaseOrderDetailId, signal?): Promise<PurchaseCalendarOrderLineDetail>`, `fetchItemStock(materialId, signal?): Promise<PurchaseCalendarItemStock>`, `defaultPurchaseCalendarFilters(date?): PurchaseCalendarFilters`, `validatePurchaseCalendarFilters(filters): string | null`, `focusDateOf(start, end): string`, `PURCHASE_CALENDAR_MAX_DAYS`. 이후 모든 프론트 Task가 이 타입/함수를 그대로 쓴다.

- [ ] **Step 1: 타입 작성**

```ts
// frontend/src/pages/materials/purchase-calendar/types/purchaseCalendar.types.ts
import type { MenuPermission, ModuleItem, PageContent } from '../../../dashboard/types/dashboard';

export type ProgressStep = 'NONE' | 'PARTIAL' | 'DONE';
export type PurchaseCalendarView = 'calendar' | 'supplier-timeline' | 'item-timeline';

/** 서버가 판정한 일정 1건(발주상세). 프론트는 판정하지 않고 표시만 한다. */
export interface PurchaseCalendarEvent {
  purchaseOrderId: number;
  purchaseOrderDetailId: number;
  orderNo: string;
  orderDt: string;
  /** yyyy-MM-dd(납기일). Date로 변환하지 않고 문자열 그대로 쓴다. */
  eventDate: string;
  supplierId: number;
  supplierName: string;
  ordererName: string | null;
  materialId: number;
  materialCode: string;
  materialName: string;
  materialSpec: string | null;
  unit: string | null;
  orderQty: string | number;
  onhandQty: string | number;
  inspectAt: 'Y' | 'N';
  arrivedQty: string | number;
  inspectPassQty: string | number;
  inspectFailQty: string | number;
  receivedQty: string | number;
  receiptCount: number;
  closedCount: number;
  remainQty: string | number;
  arrivalStatus: ProgressStep;
  inspectionStatus: ProgressStep;
  receiptStatus: ProgressStep;
  closingStatus: ProgressStep;
  late: boolean;
  remark: string | null;
}

export interface PurchaseCalendarSummary {
  totalOrders: number;
  receivedCount: number;
  inspectWaitingCount: number;
  lateCount: number;
  closingWaitingCount: number;
}

export interface PurchaseCalendarFilters {
  startDate: string;
  endDate: string;
  keyword: string;
  supplierKeyword: string;
  itemKeyword: string;
  orderNo: string;
  progressFilter: '' | 'RECEIVED' | 'INSPECT_WAITING' | 'LATE' | 'CLOSING_PENDING';
}

export interface PurchaseCalendarResult {
  events: PurchaseCalendarEvent[];
  summary: PurchaseCalendarSummary;
}

/** 상세 패널 머리글에 표시하는 발주 헤더 작성자. */
export interface PurchaseCalendarAuthor {
  createdBy?: string | null;
  createdByName?: string | null;
  createdByProfileImage?: string | null;
  /** yyyy-MM-dd HH:mm */
  createdAt?: string | null;
}

export interface PurchaseCalendarLinkedArrival {
  purchaseArrivalId: number;
  purchaseArrivalDetailId: number;
  arrivalNo: string;
  arrivalDt: string;
  arrivalQty: string | number;
  inspectAt: 'Y' | 'N';
}

export interface PurchaseCalendarLinkedInspection {
  qualityInspectionId: number;
  qualityInspectionDetailId: number;
  inspectionNo: string;
  inspectionDt: string;
  passQty: string | number;
  failQty: string | number;
}

export interface PurchaseCalendarLinkedReceipt {
  purchaseReceiptId: number;
  purchaseReceiptDetailId: number;
  receiptNo: string;
  receiptDt: string;
  receiptQty: string | number;
  /** YYYY-MM, 미마감이면 null */
  closingMonth: string | null;
}

export interface PurchaseCalendarOrderLineDetail {
  event: PurchaseCalendarEvent;
  author?: PurchaseCalendarAuthor | null;
  linkedArrivals: PurchaseCalendarLinkedArrival[];
  linkedInspections: PurchaseCalendarLinkedInspection[];
  linkedReceipts: PurchaseCalendarLinkedReceipt[];
}

export interface PurchaseCalendarStockWarehouse { warehouseName: string; stockQty: string | number }
export interface PurchaseCalendarStockMovement { postingDt: string; qty: string | number; sourceNo: string | null }
export interface PurchaseCalendarIncomingOrder {
  orderNo: string;
  deliveryDt: string;
  orderQty: string | number;
  receivedQty: string | number;
  remainingQty: string | number;
}
export interface PurchaseCalendarItemStock {
  materialId: number;
  onhandQty: string | number;
  warehouses: PurchaseCalendarStockWarehouse[];
  recentReceipts: PurchaseCalendarStockMovement[];
  recentOutbound: PurchaseCalendarStockMovement[];
  incoming: PurchaseCalendarIncomingOrder[];
}

export type PurchaseCalendarPageProps = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems: string[];
  selectedMenuPermissions?: MenuPermission;
};
```

- [ ] **Step 2: 실패하는 서비스 테스트 작성**

```ts
// frontend/tests/purchase-calendar-api.test.ts
import { describe, expect, it } from 'vitest';
import {
  defaultPurchaseCalendarFilters, PURCHASE_CALENDAR_MAX_DAYS, validatePurchaseCalendarFilters,
} from '../src/pages/materials/purchase-calendar/services/purchaseCalendar.service';

describe('purchaseCalendar.service', () => {
  it('기본 필터는 이번 달 1일을 포함하는 전체 격자를 조회 기간으로 잡는다', () => {
    const filters = defaultPurchaseCalendarFilters(new Date(2026, 11, 18)); // 2026-12-18
    expect(filters.startDate <= '2026-12-01').toBe(true);
    expect(filters.endDate >= '2026-12-31').toBe(true);
    expect(filters.progressFilter).toBe('');
  });

  it('시작일이 종료일보다 늦으면 오류 문구를 돌려준다', () => {
    const filters = { ...defaultPurchaseCalendarFilters(), startDate: '2026-12-20', endDate: '2026-12-01' };
    expect(validatePurchaseCalendarFilters(filters)).toMatch(/확인/);
  });

  it(`조회 기간이 ${PURCHASE_CALENDAR_MAX_DAYS}일을 넘으면 오류 문구를 돌려준다`, () => {
    const filters = { ...defaultPurchaseCalendarFilters(), startDate: '2026-01-01', endDate: '2026-12-31' };
    expect(validatePurchaseCalendarFilters(filters)).toMatch(new RegExp(`${PURCHASE_CALENDAR_MAX_DAYS}일`));
  });

  it('정상 범위는 오류가 없다', () => {
    const filters = { ...defaultPurchaseCalendarFilters(), startDate: '2026-12-01', endDate: '2026-12-31' };
    expect(validatePurchaseCalendarFilters(filters)).toBeNull();
  });
});
```

- [ ] **Step 3: 테스트 실패 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-api.test.ts`
Expected: FAIL (모듈 없음)

- [ ] **Step 4: 서비스 구현 작성**

```ts
// frontend/src/pages/materials/purchase-calendar/services/purchaseCalendar.service.ts
import { apiGetWithExactDecimals } from '../../../../shared/services/apiClient';
import type {
  PurchaseCalendarFilters, PurchaseCalendarItemStock, PurchaseCalendarOrderLineDetail, PurchaseCalendarResult,
} from '../types/purchaseCalendar.types';

const PATH = '/api/v1/materials/calendar';
const DECIMAL_FIELDS = [
  'orderQty', 'arrivedQty', 'inspectPassQty', 'inspectFailQty', 'receivedQty', 'remainQty', 'onhandQty',
  'stockQty', 'qty', 'remainingQty', 'arrivalQty', 'passQty', 'failQty', 'receiptQty',
] as const;
/** 서버(PurchaseCalendarServiceImpl.MAX_PERIOD_DAYS)와 같은 값. */
export const PURCHASE_CALENDAR_MAX_DAYS = 93;
const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** yyyy-MM-dd 문자열을 UTC 자정 기준 일수로 바꾼다. 형식·달력 오류면 null. 시간대·DST 영향이 없다. */
function utcDay(value: string): number | null {
  if (!DATE_FORMAT.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null;
  return ms / 86400000;
}

/** 달력이 처음 열 날짜: 조회 기간의 가운데 날. */
export function focusDateOf(startDate: string, endDate: string): string {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  return localDate(new Date((start.getTime() + end.getTime()) / 2));
}

export function defaultPurchaseCalendarFilters(date = new Date()): PurchaseCalendarFilters {
  return {
    // 월 보기 격자는 앞뒤 달 날짜까지 보여 주므로 처음부터 격자 전체(일요일 시작~토요일 끝)를 조회한다.
    startDate: localDate(new Date(date.getFullYear(), date.getMonth(), 1 - new Date(date.getFullYear(), date.getMonth(), 1).getDay())),
    endDate: localDate(new Date(date.getFullYear(), date.getMonth() + 1, 6 - new Date(date.getFullYear(), date.getMonth() + 1, 0).getDay())),
    keyword: '',
    supplierKeyword: '',
    itemKeyword: '',
    orderNo: '',
    progressFilter: '',
  };
}

/** 기간 오류 문구, 정상이면 null. */
export function validPurchaseCalendarPeriod(filters: Pick<PurchaseCalendarFilters, 'startDate' | 'endDate'>): string | null {
  const from = utcDay(filters.startDate);
  const to = utcDay(filters.endDate);
  if (from === null || to === null || from > to) return '조회 기간의 시작일과 종료일을 확인해 주세요.';
  if (to - from + 1 > PURCHASE_CALENDAR_MAX_DAYS) return `조회 기간은 최대 ${PURCHASE_CALENDAR_MAX_DAYS}일까지 가능합니다.`;
  return null;
}

export function validatePurchaseCalendarFilters(filters: PurchaseCalendarFilters): string | null {
  return validPurchaseCalendarPeriod(filters);
}

function toQuery(filters: PurchaseCalendarFilters) {
  const params = new URLSearchParams();
  params.set('startDate', filters.startDate);
  params.set('endDate', filters.endDate);
  const text: Array<[string, string]> = [
    ['keyword', filters.keyword], ['supplierKeyword', filters.supplierKeyword],
    ['itemKeyword', filters.itemKeyword], ['orderNo', filters.orderNo], ['progressFilter', filters.progressFilter],
  ];
  text.forEach(([key, value]) => { if (value.trim()) params.set(key, value.trim()); });
  return params;
}

export async function fetchPurchaseCalendarEvents(filters: PurchaseCalendarFilters, signal?: AbortSignal): Promise<PurchaseCalendarResult> {
  const invalid = validatePurchaseCalendarFilters(filters);
  if (invalid) throw new Error(invalid);
  const response = await apiGetWithExactDecimals<Partial<PurchaseCalendarResult>>(`${PATH}/events?${toQuery(filters)}`, DECIMAL_FIELDS, signal);
  if (!Array.isArray(response.events) || !response.summary) throw new Error('구매 종합캘린더 응답을 확인해 주세요.');
  return { events: response.events, summary: response.summary };
}

export async function fetchOrderLineDetail(purchaseOrderDetailId: number, signal?: AbortSignal): Promise<PurchaseCalendarOrderLineDetail> {
  const response = await apiGetWithExactDecimals<{ item?: PurchaseCalendarOrderLineDetail }>(`${PATH}/order-lines/${purchaseOrderDetailId}`, DECIMAL_FIELDS, signal);
  if (!response.item?.event) throw new Error('발주 상세 응답을 확인해 주세요.');
  return response.item;
}

export async function fetchItemStock(materialId: number, signal?: AbortSignal): Promise<PurchaseCalendarItemStock> {
  const response = await apiGetWithExactDecimals<{ item?: PurchaseCalendarItemStock }>(`${PATH}/items/${materialId}/stock`, DECIMAL_FIELDS, signal);
  if (!response.item) throw new Error('품목 재고 응답을 확인해 주세요.');
  return response.item;
}
```

**주의(구현자 확인 필요):** `apiGetWithExactDecimals`의 실제 시그니처는 `frontend/src/shared/services/apiClient.ts`와 `salesCalendar.service.ts`의 호출부를 열어 그대로 맞춘다(영업 쪽과 동일해야 함).

- [ ] **Step 5: 테스트 통과 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-api.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 6: 커밋**

```bash
git add frontend/src/pages/materials/purchase-calendar/types/ frontend/src/pages/materials/purchase-calendar/services/ frontend/tests/purchase-calendar-api.test.ts
git commit -m "feat(materials-calendar): add purchase calendar types and api service"
```

---

### Task 7: 프론트 — 진행단계·검색조건·댓글이력 대상 로직

**Files:**
- Create: `frontend/src/pages/materials/purchase-calendar/data/purchaseCalendarStages.ts`
- Create: `frontend/src/pages/materials/purchase-calendar/data/purchaseCalendarSearch.ts`
- Create: `frontend/src/pages/materials/purchase-calendar/data/purchaseCalendarComments.ts`
- Test: `frontend/tests/purchase-calendar-stages.test.ts`
- Test: `frontend/tests/purchase-calendar-search.test.ts`
- Test: `frontend/tests/purchase-calendar-comment-target.test.ts`

**Interfaces:**
- Consumes: `PurchaseCalendarEvent`, `PurchaseCalendarOrderLineDetail`(Task 6), `MenuTreeNode`(shared).
- Produces: `progress(event): Array<{label, state, displayOverride?}>`, `stageView(steps)`, `PURCHASE_CALENDAR_SEARCH_FIELDS`, `filtersToSearchValues`, `searchValuesToFilters`, `resolveDefaultCommentTarget(detail, tree)`, `canReadCommentTarget(docType, tree)`. Task 14·15·16이 이 전부를 그대로 쓴다.

- [ ] **Step 1: 실패하는 테스트 3개 작성**

```ts
// frontend/tests/purchase-calendar-stages.test.ts
import { describe, expect, it } from 'vitest';
import { progress, stageView } from '../src/pages/materials/purchase-calendar/data/purchaseCalendarStages';
import type { PurchaseCalendarEvent } from '../src/pages/materials/purchase-calendar/types/purchaseCalendar.types';

function event(overrides: Partial<PurchaseCalendarEvent>): PurchaseCalendarEvent {
  return {
    purchaseOrderId: 1, purchaseOrderDetailId: 1, orderNo: 'PO-1', orderDt: '2026-12-01', eventDate: '2026-12-20',
    supplierId: 1, supplierName: '거래처', ordererName: null, materialId: 1, materialCode: 'M1', materialName: '품목',
    materialSpec: null, unit: 'EA', orderQty: 100, onhandQty: 0, inspectAt: 'Y', arrivedQty: 0,
    inspectPassQty: 0, inspectFailQty: 0, receivedQty: 0, receiptCount: 0, closedCount: 0, remainQty: 100,
    arrivalStatus: 'NONE', inspectionStatus: 'NONE', receiptStatus: 'NONE', closingStatus: 'NONE',
    late: false, remark: null, ...overrides,
  };
}

describe('purchaseCalendarStages', () => {
  it('5단계 라벨 순서는 발주-가입고-검사-입고-마감이다', () => {
    const steps = progress(event({}));
    expect(steps.map((s) => s.label)).toEqual(['발주', '가입고', '검사', '입고', '마감']);
    expect(steps[0].state).toBe('done');
  });

  it('무검사 라인이 가입고완료면 검사 단계 라벨을 무검사로 바꾼다', () => {
    const steps = progress(event({ inspectAt: 'N', arrivalStatus: 'DONE', inspectionStatus: 'DONE' }));
    expect(steps[2].state).toBe('done');
    expect(steps[2].displayOverride).toBe('무검사');
  });

  it('무검사 라인이 가입고 일부면 검사 단계는 무검사 라벨을 쓰지 않는다(아직 완료가 아니므로)', () => {
    const steps = progress(event({ inspectAt: 'N', arrivalStatus: 'PARTIAL', inspectionStatus: 'PARTIAL' }));
    expect(steps[2].displayOverride).toBeUndefined();
  });

  it('검사필요 라인은 무검사 라벨을 쓰지 않는다', () => {
    const steps = progress(event({ inspectAt: 'Y', arrivalStatus: 'DONE', inspectionStatus: 'DONE' }));
    expect(steps[2].displayOverride).toBeUndefined();
  });

  it('stageView는 일부 진행 중인 마지막 단계를 현재 단계로 본다', () => {
    const steps = progress(event({ arrivalStatus: 'DONE', inspectionStatus: 'PARTIAL' }));
    const { current, doneCount } = stageView(steps);
    expect(current).toBe(2);
    expect(doneCount).toBe(2);
  });
});
```

```ts
// frontend/tests/purchase-calendar-search.test.ts
import { describe, expect, it } from 'vitest';
import {
  filtersToSearchValues, PURCHASE_CALENDAR_SEARCH_FIELDS, searchValuesToFilters,
} from '../src/pages/materials/purchase-calendar/data/purchaseCalendarSearch';
import { defaultPurchaseCalendarFilters } from '../src/pages/materials/purchase-calendar/services/purchaseCalendar.service';

describe('purchaseCalendarSearch', () => {
  it('필드 목록에 진행상태 select가 있고 5개 선택지(전체 포함)를 가진다', () => {
    const progressField = PURCHASE_CALENDAR_SEARCH_FIELDS.find((f) => f.field === 'progressFilter');
    expect(progressField?.type).toBe('select');
    expect(progressField?.options?.map((o) => o.value)).toEqual(['', 'RECEIVED', 'INSPECT_WAITING', 'LATE', 'CLOSING_PENDING']);
  });

  it('filtersToSearchValues -> searchValuesToFilters 왕복은 원래 값을 보존한다', () => {
    const filters = { ...defaultPurchaseCalendarFilters(), supplierKeyword: '거래처', itemKeyword: '품목', orderNo: 'PO-1', progressFilter: 'LATE' as const };
    const values = filtersToSearchValues(filters);
    const back = searchValuesToFilters(values);
    expect(back.supplierKeyword).toBe('거래처');
    expect(back.itemKeyword).toBe('품목');
    expect(back.orderNo).toBe('PO-1');
    expect(back.progressFilter).toBe('LATE');
    expect(back.startDate).toBe(filters.startDate);
    expect(back.endDate).toBe(filters.endDate);
  });
});
```

```ts
// frontend/tests/purchase-calendar-comment-target.test.ts
import { describe, expect, it } from 'vitest';
import {
  resolveDefaultCommentTarget,
} from '../src/pages/materials/purchase-calendar/data/purchaseCalendarComments';
import type { PurchaseCalendarOrderLineDetail } from '../src/pages/materials/purchase-calendar/types/purchaseCalendar.types';
import type { MenuTreeNode } from '../src/shared/types/dashboard';

function tree(paths: string[]): MenuTreeNode[] {
  return paths.map((path, index) => ({ id: `m${index}`, label: path, path, permissions: { read: true } } as MenuTreeNode));
}

function detail(overrides: Partial<PurchaseCalendarOrderLineDetail>): PurchaseCalendarOrderLineDetail {
  return {
    event: { purchaseOrderId: 1 } as PurchaseCalendarOrderLineDetail['event'],
    linkedArrivals: [], linkedInspections: [], linkedReceipts: [], ...overrides,
  };
}

describe('purchaseCalendarComments', () => {
  it('연결된 입고가 있으면 입고 문서를 기본값으로 쓴다', () => {
    const d = detail({
      linkedReceipts: [
        { purchaseReceiptId: 10, purchaseReceiptDetailId: 1, receiptNo: 'R-1', receiptDt: '2026-12-10', receiptQty: 5, closingMonth: null },
        { purchaseReceiptId: 11, purchaseReceiptDetailId: 2, receiptNo: 'R-2', receiptDt: '2026-12-15', receiptQty: 5, closingMonth: null },
      ],
    });
    const target = resolveDefaultCommentTarget(d, tree(['/materials/receipt/receipt-status']));
    expect(target).toEqual({ docType: 'PURCHASE_RECEIPT', docId: 11 }); // 일자가 더 늦은 R-2
  });

  it('연결 문서가 없으면 발주 자체를 기본값으로 쓴다', () => {
    const target = resolveDefaultCommentTarget(detail({}), tree(['/materials/order/order-status']));
    expect(target).toEqual({ docType: 'PURCHASE_ORDER', docId: 1 });
  });

  it('가장 진행된 문서의 읽기 권한이 없으면 그 다음으로 진행된 문서로 내려간다', () => {
    const d = detail({
      linkedArrivals: [{ purchaseArrivalId: 5, purchaseArrivalDetailId: 1, arrivalNo: 'A-1', arrivalDt: '2026-12-05', arrivalQty: 10, inspectAt: 'N' }],
      linkedReceipts: [{ purchaseReceiptId: 10, purchaseReceiptDetailId: 1, receiptNo: 'R-1', receiptDt: '2026-12-10', receiptQty: 5, closingMonth: null }],
    });
    // 입고현황 메뉴만 권한이 없다.
    const limitedTree = tree(['/materials/arrival/arrival-status']);
    const target = resolveDefaultCommentTarget(d, limitedTree);
    expect(target).toEqual({ docType: 'PURCHASE_ARRIVAL', docId: 5 });
  });

  it('아무 문서도 읽기 권한이 없으면 null(섹션 숨김)', () => {
    expect(resolveDefaultCommentTarget(detail({}), [])).toBeNull();
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-stages.test.ts tests/purchase-calendar-search.test.ts tests/purchase-calendar-comment-target.test.ts`
Expected: FAIL (모듈 없음)

- [ ] **Step 3: `purchaseCalendarStages.ts` 구현**

```ts
// frontend/src/pages/materials/purchase-calendar/data/purchaseCalendarStages.ts
import type { PurchaseCalendarEvent, ProgressStep } from '../types/purchaseCalendar.types';

export type StepState = 'done' | 'partial' | 'none';
export type StageDisplay = 'done' | 'active' | 'wait';

function toStep(value: ProgressStep): StepState {
  return value === 'DONE' ? 'done' : value === 'PARTIAL' ? 'partial' : 'none';
}

/** 발주 → 가입고 → 검사 → 입고 → 마감. 발주는 일정이 있으면 항상 완료다. */
export function progress(event: PurchaseCalendarEvent): Array<{ label: string; state: StepState; displayOverride?: string }> {
  const arrival = toStep(event.arrivalStatus);
  const inspection = toStep(event.inspectionStatus);
  // 무검사 라인은 검사 자체가 없다. 가입고 상태를 그대로 따르되(서버가 이미 그렇게 내려줌),
  // 칩에 "완료" 대신 "무검사"를 보여줄 수 있도록 표시만 오버라이드한다.
  const inspectDisplayOverride = event.inspectAt === 'N' && inspection === 'done' ? '무검사' : undefined;
  return [
    { label: '발주', state: 'done' },
    { label: '가입고', state: arrival },
    { label: '검사', state: inspection, displayOverride: inspectDisplayOverride },
    { label: '입고', state: toStep(event.receiptStatus) },
    { label: '마감', state: toStep(event.closingStatus) },
  ];
}

/** 단계별 표시 상태와 현재 위치. 일부 진행 중인 마지막 단계가 현재이고, 없으면 완료 다음 단계가 현재다. */
export function stageView(steps: Array<{ state: StepState }>) {
  let current = -1;
  steps.forEach((step, index) => { if (step.state === 'partial') current = index; });
  if (current < 0) current = steps.findIndex((step) => step.state === 'none');
  const display: StageDisplay[] = steps.map((step, index) => (step.state === 'done' ? 'done' : index === current || step.state === 'partial' ? 'active' : 'wait'));
  return { current: current < 0 ? steps.length - 1 : current, display, doneCount: steps.filter((step) => step.state === 'done').length };
}
```

- [ ] **Step 4: `purchaseCalendarSearch.ts` 구현**

```ts
// frontend/src/pages/materials/purchase-calendar/data/purchaseCalendarSearch.ts
import type { PageSearchField, PageSearchFieldValue } from '../../../../shared/components/page-search/searchFields';
import type { PurchaseCalendarFilters } from '../types/purchaseCalendar.types';

type SearchValues = Record<string, PageSearchFieldValue>;

export const PURCHASE_CALENDAR_SEARCH_FIELDS: PageSearchField[] = [
  { field: 'period', label: '납기 기준 기간', type: 'date', required: true, searchSpan: 2 },
  { field: 'supplierKeyword', label: '구매처', type: 'text', searchSpan: 1 },
  { field: 'itemKeyword', label: '품목', type: 'text', searchSpan: 1 },
  { field: 'orderNo', label: '발주번호', type: 'text', searchSpan: 1 },
  {
    field: 'progressFilter', label: '진행 상태', type: 'select', searchSpan: 1,
    options: [
      { value: '', label: '전체' }, { value: 'RECEIVED', label: '입고완료' },
      { value: 'INSPECT_WAITING', label: '검사대기' }, { value: 'LATE', label: '지연' },
      { value: 'CLOSING_PENDING', label: '마감대기' },
    ],
  },
];

export function filtersToSearchValues(filters: PurchaseCalendarFilters): SearchValues {
  return {
    period: { from: filters.startDate, to: filters.endDate },
    supplierKeyword: filters.supplierKeyword,
    itemKeyword: filters.itemKeyword,
    orderNo: filters.orderNo,
    progressFilter: filters.progressFilter,
  };
}

const text = (value: PageSearchFieldValue | undefined) => (typeof value === 'string' ? value.trim() : '');

export function searchValuesToFilters(values: SearchValues): PurchaseCalendarFilters {
  const period = values.period;
  const range = typeof period === 'object' && period ? period : {};
  return {
    startDate: range.from ?? '',
    endDate: range.to ?? '',
    // 통합검색(keyword)은 상세 검색 영역이 아니라 상단 빠른 검색 입력창이 관리한다(영업 캘린더와 동일).
    keyword: '',
    supplierKeyword: text(values.supplierKeyword),
    itemKeyword: text(values.itemKeyword),
    orderNo: text(values.orderNo),
    progressFilter: text(values.progressFilter) as PurchaseCalendarFilters['progressFilter'],
  };
}
```

- [ ] **Step 5: `purchaseCalendarComments.ts` 구현**

```ts
// frontend/src/pages/materials/purchase-calendar/data/purchaseCalendarComments.ts
import type { MenuTreeNode } from '../../../../shared/types/dashboard';
import type { PurchaseCalendarOrderLineDetail } from '../types/purchaseCalendar.types';

export type PurchaseCalendarDocType = 'PURCHASE_ORDER' | 'PURCHASE_ARRIVAL' | 'QUALITY_INSPECTION' | 'PURCHASE_RECEIPT';
export type PurchaseCalendarCommentTarget = { docType: PurchaseCalendarDocType; docId: number };

/** 서버 CommentOwner enum의 menuPath와 같다(backend CommentOwner.java 기준). */
export const COMMENT_TARGET_MENU_PATH: Record<PurchaseCalendarDocType, string> = {
  PURCHASE_ORDER: '/materials/order/order-status',
  PURCHASE_ARRIVAL: '/materials/arrival/arrival-status',
  QUALITY_INSPECTION: '/quality/inspect/inspect-status',
  PURCHASE_RECEIPT: '/materials/receipt/receipt-status',
};

export function canReadCommentTarget(docType: PurchaseCalendarDocType, tree: MenuTreeNode[]): boolean {
  return canReadMenu(tree, COMMENT_TARGET_MENU_PATH[docType]);
}

function canReadMenu(tree: MenuTreeNode[], path: string): boolean {
  return tree.some((node) => (node.path === path ? node.permissions?.read === true : canReadMenu(node.children ?? [], path)));
}

function latestBy<T>(rows: T[], dateOf: (row: T) => string): T {
  return rows.reduce((latest, row) => (dateOf(row) >= dateOf(latest) ? row : latest));
}

/**
 * 상세 패널의 댓글·변경이력 기본 대상. 가장 진행된 단계의 문서를 고르되(같은 단계 여러 건이면 일자가 가장 늦은 것),
 * 그 문서의 원본 메뉴 읽기 권한이 없으면 한 단계씩 낮춰 가며 다시 고른다. 아무 것도 권한이 없으면 null(섹션 숨김).
 */
export function resolveDefaultCommentTarget(detail: PurchaseCalendarOrderLineDetail, tree: MenuTreeNode[]): PurchaseCalendarCommentTarget | null {
  const candidates: PurchaseCalendarCommentTarget[] = [];
  if (detail.linkedReceipts.length > 0) {
    candidates.push({ docType: 'PURCHASE_RECEIPT', docId: latestBy(detail.linkedReceipts, (r) => r.receiptDt).purchaseReceiptId });
  }
  if (detail.linkedInspections.length > 0) {
    candidates.push({ docType: 'QUALITY_INSPECTION', docId: latestBy(detail.linkedInspections, (r) => r.inspectionDt).qualityInspectionId });
  }
  if (detail.linkedArrivals.length > 0) {
    candidates.push({ docType: 'PURCHASE_ARRIVAL', docId: latestBy(detail.linkedArrivals, (r) => r.arrivalDt).purchaseArrivalId });
  }
  candidates.push({ docType: 'PURCHASE_ORDER', docId: detail.event.purchaseOrderId });

  return candidates.find((candidate) => canReadCommentTarget(candidate.docType, tree)) ?? null;
}
```

- [ ] **Step 6: 테스트 통과 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-stages.test.ts tests/purchase-calendar-search.test.ts tests/purchase-calendar-comment-target.test.ts`
Expected: PASS (전체)

- [ ] **Step 7: 커밋**

```bash
git add frontend/src/pages/materials/purchase-calendar/data/purchaseCalendarStages.ts frontend/src/pages/materials/purchase-calendar/data/purchaseCalendarSearch.ts frontend/src/pages/materials/purchase-calendar/data/purchaseCalendarComments.ts frontend/tests/purchase-calendar-stages.test.ts frontend/tests/purchase-calendar-search.test.ts frontend/tests/purchase-calendar-comment-target.test.ts
git commit -m "feat(materials-calendar): add stage progress, search fields, comment target resolution"
```

---

### Task 8: 프론트 — 표시 포맷·색상·타임라인 행 계산

**Files:**
- Create: `frontend/src/pages/materials/purchase-calendar/data/purchaseCalendarView.ts`
- Test: `frontend/tests/purchase-calendar-view.test.ts`

**Interfaces:**
- Consumes: `PurchaseCalendarEvent`(Task 6).
- Produces: `COLOR`, `eventColor(event)`, `formatQty(value)`, `chipText(event)`, `eventTitle(event)`, `toFullCalendarEvents(events)`, `daysBetween(start,end)`, `buildDailyTotals(events,days)`, `buildSupplierTimelineRows(events,days)`, `buildItemTimelineRows(events,days)`. Task 10·11·12가 이 전부를 그대로 쓴다.

**범위 메모:** 영업의 품목별 타임라인에 있던 "예상 재고" 투영 행은 이번 범위에서 뺀다(채팅에서 확정: 구매 품목별 타임라인은 발주 이벤트를 품목 축으로 그룹핑만 한다). 재고 수치 자체는 Task 14의 재고 서브패널에서 보여준다.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
// frontend/tests/purchase-calendar-view.test.ts
import { describe, expect, it } from 'vitest';
import {
  buildDailyTotals, buildItemTimelineRows, buildSupplierTimelineRows, chipText, daysBetween, eventColor, formatQty,
} from '../src/pages/materials/purchase-calendar/data/purchaseCalendarView';
import type { PurchaseCalendarEvent } from '../src/pages/materials/purchase-calendar/types/purchaseCalendar.types';

function event(overrides: Partial<PurchaseCalendarEvent>): PurchaseCalendarEvent {
  return {
    purchaseOrderId: 1, purchaseOrderDetailId: 1, orderNo: 'PO-1', orderDt: '2026-12-01', eventDate: '2026-12-10',
    supplierId: 1, supplierName: '거래처A', ordererName: null, materialId: 1, materialCode: 'M1', materialName: '품목A',
    materialSpec: null, unit: 'EA', orderQty: 100, onhandQty: 50, inspectAt: 'Y', arrivedQty: 0,
    inspectPassQty: 0, inspectFailQty: 0, receivedQty: 0, receiptCount: 0, closedCount: 0, remainQty: 100,
    arrivalStatus: 'NONE', inspectionStatus: 'NONE', receiptStatus: 'NONE', closingStatus: 'NONE',
    late: false, remark: null, ...overrides,
  };
}

describe('purchaseCalendarView', () => {
  it('formatQty는 천단위 구분기호를 붙인다', () => {
    expect(formatQty(1234)).toBe('1,234');
    expect(formatQty('0')).toBe('0');
  });

  it('daysBetween은 시작~끝(포함) 날짜 문자열을 돌려준다', () => {
    expect(daysBetween('2026-12-01', '2026-12-03')).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
  });

  it('eventColor 우선순위: 지연 > 마감완료 > 입고완료 > 진행중 > 대기(다섯 색이 모두 다르다)', () => {
    const late = eventColor(event({ late: true, closingStatus: 'DONE' }));
    const closed = eventColor(event({ closingStatus: 'DONE' }));
    const done = eventColor(event({ receiptStatus: 'DONE' }));
    const partial = eventColor(event({ arrivalStatus: 'PARTIAL' }));
    const planned = eventColor(event({}));
    const distinct = new Set([late.bg, closed.bg, done.bg, partial.bg, planned.bg]);
    expect(distinct.size).toBe(5);
  });

  it('chipText는 부분입고면 입고/발주 수량을 같이 보여준다', () => {
    expect(chipText(event({ arrivalStatus: 'PARTIAL', receivedQty: 40, orderQty: 100 }))).toContain('40');
    expect(chipText(event({ arrivalStatus: 'PARTIAL', receivedQty: 40, orderQty: 100 }))).toContain('100');
  });

  it('buildDailyTotals는 일자별 발주수량 합계를 낸다', () => {
    const days = ['2026-12-10', '2026-12-11'];
    const totals = buildDailyTotals([event({ eventDate: '2026-12-10', orderQty: 30 }), event({ eventDate: '2026-12-10', orderQty: 20 })], days);
    expect(totals['2026-12-10']).toBe(50);
    expect(totals['2026-12-11']).toBe(0);
  });

  it('buildSupplierTimelineRows는 구매처별로 행을 묶는다', () => {
    const days = ['2026-12-10'];
    const rows = buildSupplierTimelineRows(
      [event({ supplierId: 1, supplierName: '거래처A' }), event({ supplierId: 2, supplierName: '거래처B' })], days,
    );
    expect(rows.map((r) => r.supplierName).sort()).toEqual(['거래처A', '거래처B']);
  });

  it('buildItemTimelineRows는 품목별로 행을 묶고 현재고를 함께 보여준다', () => {
    const days = ['2026-12-10'];
    const rows = buildItemTimelineRows([event({ materialId: 9, materialName: '품목Z', onhandQty: 77 })], days);
    expect(rows[0].materialName).toBe('품목Z');
    expect(rows[0].onhandQty).toBe(77);
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-view.test.ts`
Expected: FAIL (모듈 없음)

- [ ] **Step 3: 구현 작성**

```ts
// frontend/src/pages/materials/purchase-calendar/data/purchaseCalendarView.ts
import type { EventInput } from '@fullcalendar/core';
import type { PurchaseCalendarEvent } from '../types/purchaseCalendar.types';

export interface EventColor { bg: string; fg: string }

export const COLOR = {
  late: '#c62828', closed: '#546e7a', done: '#2e7d32', partial: '#f9a825', planned: '#1976d2',
} as const;

/** 색상 우선순위: 지연 > 매입마감완료 > 입고완료 > 진행 중(가입고~검사) > 발주완료(대기). */
export function eventColor(event: PurchaseCalendarEvent): EventColor {
  let bg: string = COLOR.planned;
  if (event.late) bg = COLOR.late;
  else if (event.closingStatus === 'DONE') bg = COLOR.closed;
  else if (event.receiptStatus === 'DONE') bg = COLOR.done;
  else if (event.arrivalStatus !== 'NONE' || event.receiptStatus === 'PARTIAL') bg = COLOR.partial;
  return { bg, fg: bg === COLOR.partial ? '#222' : '#fff' };
}

export function formatQty(value: string | number | null | undefined): string {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n.toLocaleString('ko-KR', { maximumFractionDigits: 6 }) : String(value);
}

/** 칩에 붙는 수량 문구. 부분입고는 입고/발주 수량을, 그 외는 발주수량을 보여준다. */
export function chipText(event: PurchaseCalendarEvent): string {
  if (event.receiptStatus === 'PARTIAL') return `${formatQty(event.receivedQty)}/${formatQty(event.orderQty)}`;
  return formatQty(event.orderQty);
}

export function eventTitle(event: PurchaseCalendarEvent): string {
  return `${event.supplierName} ${event.materialName} ${chipText(event)}`;
}

/** start는 서버의 yyyy-MM-dd 문자열을 그대로 쓴다(Date 변환 시 시간대로 하루 밀리는 것을 방지). */
export function toFullCalendarEvents(events: PurchaseCalendarEvent[]): EventInput[] {
  return events.map((event) => {
    const color = eventColor(event);
    return {
      id: String(event.purchaseOrderDetailId),
      title: eventTitle(event),
      start: event.eventDate,
      allDay: true,
      backgroundColor: color.bg,
      borderColor: color.bg,
      textColor: color.fg,
      extendedProps: { source: event },
    };
  });
}

/** start~end(포함)의 날짜 문자열 목록. UTC 자정 기준 계산이라 시간대·DST 영향이 없다. */
export function daysBetween(start: string, end: string): string[] {
  const parse = (value: string) => { const [y, m, d] = value.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const result: string[] = [];
  for (let ms = parse(start); ms <= parse(end); ms += 86400000) result.push(new Date(ms).toISOString().slice(0, 10));
  return result;
}

export interface SupplierTimelineRow {
  supplierKey: string;
  supplierName: string;
  orderCount: number;
  orderQty: number;
  cells: Record<string, PurchaseCalendarEvent[]>;
}

/** 구매처별 행. 조회 날짜 범위 밖 일정은 셀에 넣지 않는다. */
export function buildSupplierTimelineRows(events: PurchaseCalendarEvent[], days: string[]): SupplierTimelineRow[] {
  const inRange = new Set(days);
  const rows = new Map<string, SupplierTimelineRow>();
  for (const event of events) {
    if (!inRange.has(event.eventDate)) continue;
    const key = String(event.supplierId);
    let row = rows.get(key);
    if (!row) { row = { supplierKey: key, supplierName: event.supplierName, orderCount: 0, orderQty: 0, cells: {} }; rows.set(key, row); }
    (row.cells[event.eventDate] ??= []).push(event);
    row.orderCount += 1;
    row.orderQty += Number(event.orderQty);
  }
  return Array.from(rows.values()).sort((a, b) => a.supplierName.localeCompare(b.supplierName, 'ko'));
}

/** 일자별 발주수량 합계. */
export function buildDailyTotals(events: PurchaseCalendarEvent[], days: string[]): Record<string, number> {
  const totals: Record<string, number> = {};
  days.forEach((day) => { totals[day] = 0; });
  for (const event of events) {
    if (event.eventDate in totals) totals[event.eventDate] += Number(event.orderQty);
  }
  return totals;
}

export interface ItemTimelineRow {
  materialKey: string;
  materialCode: string;
  materialName: string;
  onhandQty: number;
  orderCount: number;
  orderQty: number;
  cells: Record<string, PurchaseCalendarEvent[]>;
}

/** 품목별 행. 발주 이벤트를 품목 축으로 그룹핑만 한다(재고 예상치 투영은 하지 않는다 — 재고는 상세의 재고 서브패널에서 본다). */
export function buildItemTimelineRows(events: PurchaseCalendarEvent[], days: string[]): ItemTimelineRow[] {
  const inRange = new Set(days);
  const rows = new Map<string, ItemTimelineRow>();
  for (const event of events) {
    if (!inRange.has(event.eventDate)) continue;
    const key = String(event.materialId);
    let row = rows.get(key);
    if (!row) {
      row = { materialKey: key, materialCode: event.materialCode, materialName: event.materialName, onhandQty: Number(event.onhandQty ?? 0), orderCount: 0, orderQty: 0, cells: {} };
      rows.set(key, row);
    }
    (row.cells[event.eventDate] ??= []).push(event);
    row.orderCount += 1;
    row.orderQty += Number(event.orderQty);
  }
  return Array.from(rows.values()).sort((a, b) => a.materialName.localeCompare(b.materialName, 'ko'));
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-view.test.ts`
Expected: PASS (7 tests)

- [ ] **Step 5: 커밋**

```bash
git add frontend/src/pages/materials/purchase-calendar/data/purchaseCalendarView.ts frontend/tests/purchase-calendar-view.test.ts
git commit -m "feat(materials-calendar): add view formatting and timeline row builders"
```

---

### Task 9: 프론트 — 조회 훅

**Files:**
- Create: `frontend/src/pages/materials/purchase-calendar/hooks/usePurchaseCalendarData.ts`
- Create: `frontend/src/pages/materials/purchase-calendar/hooks/useScrollToToday.ts`
- Test: `frontend/tests/purchase-calendar-data-hook.test.ts`

**Interfaces:**
- Consumes: `fetchPurchaseCalendarEvents`, `defaultPurchaseCalendarFilters`, `validatePurchaseCalendarFilters`(Task 6), `useInitialLoadState`(shared).
- Produces: `usePurchaseCalendarData()` 반환 객체 `{ filters, events, summary, loading, loaded, error, setError, searchCount, selected, select, view, setView, search, reset, reload, initialLoad }` — Task 16(Page)이 그대로 구조분해해 쓴다. `useScrollToToday(ref, today, deps, stickyWidth?)` — Task 11·12가 그대로 쓴다.

- [ ] **Step 1: 실패하는 테스트 작성**

React Testing Library의 `renderHook`을 쓴다(영업 쪽에 없던 패턴이므로 `@testing-library/react`의 `renderHook`/`act`를 새로 import한다 — 패키지는 이미 devDependencies에 있다).

```ts
// frontend/tests/purchase-calendar-data-hook.test.ts
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePurchaseCalendarData } from '../src/pages/materials/purchase-calendar/hooks/usePurchaseCalendarData';
import * as service from '../src/pages/materials/purchase-calendar/services/purchaseCalendar.service';

afterEach(() => { vi.restoreAllMocks(); });

describe('usePurchaseCalendarData', () => {
  it('마운트 시 기본 기간으로 한 번 조회한다', async () => {
    const spy = vi.spyOn(service, 'fetchPurchaseCalendarEvents').mockResolvedValue({ events: [], summary: {
      totalOrders: 0, receivedCount: 0, inspectWaitingCount: 0, lateCount: 0, closingWaitingCount: 0,
    } });

    const { result } = renderHook(() => usePurchaseCalendarData());

    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(spy).toHaveBeenCalledTimes(1);
    expect(result.current.searchCount).toBe(1);
  });

  it('조회 실패는 error에 메시지를 남기고 loaded는 그대로 둔다', async () => {
    vi.spyOn(service, 'fetchPurchaseCalendarEvents')
      .mockResolvedValueOnce({ events: [], summary: { totalOrders: 0, receivedCount: 0, inspectWaitingCount: 0, lateCount: 0, closingWaitingCount: 0 } })
      .mockRejectedValueOnce(new Error('서버 오류'));

    const { result } = renderHook(() => usePurchaseCalendarData());
    await waitFor(() => expect(result.current.loaded).toBe(true));

    await act(async () => { await result.current.search(result.current.filters); });

    expect(result.current.error).toBe('서버 오류');
  });

  it('reset은 기본 필터로 되돌리고 다시 조회한다', async () => {
    const spy = vi.spyOn(service, 'fetchPurchaseCalendarEvents').mockResolvedValue({ events: [], summary: {
      totalOrders: 0, receivedCount: 0, inspectWaitingCount: 0, lateCount: 0, closingWaitingCount: 0,
    } });
    const { result } = renderHook(() => usePurchaseCalendarData());
    await waitFor(() => expect(result.current.loaded).toBe(true));

    act(() => { result.current.select({ purchaseOrderDetailId: 1 } as never); });
    expect(result.current.selected).not.toBeNull();

    await act(async () => { result.current.reset(); });

    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2));
    expect(result.current.selected).toBeNull();
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-data-hook.test.ts`
Expected: FAIL (모듈 없음)

- [ ] **Step 3: `usePurchaseCalendarData.ts` 구현**

```ts
// frontend/src/pages/materials/purchase-calendar/hooks/usePurchaseCalendarData.ts
import { useCallback, useEffect, useRef, useState } from 'react';
import { useInitialLoadState } from '../../../../shared/hooks/useInitialLoadState';
import { defaultPurchaseCalendarFilters, fetchPurchaseCalendarEvents, validatePurchaseCalendarFilters } from '../services/purchaseCalendar.service';
import type { PurchaseCalendarEvent, PurchaseCalendarFilters, PurchaseCalendarSummary, PurchaseCalendarView } from '../types/purchaseCalendar.types';

const EMPTY_SUMMARY: PurchaseCalendarSummary = { totalOrders: 0, receivedCount: 0, inspectWaitingCount: 0, lateCount: 0, closingWaitingCount: 0 };

/**
 * 구매 종합캘린더 조회 상태. 서버 응답 1회를 달력·타임라인·상세 패널이 공유하므로
 * 탭(view) 전환은 재조회하지 않고, 조회(search/reset/reload)에서만 서버를 호출한다.
 */
export function usePurchaseCalendarData() {
  const [filters, setFilters] = useState<PurchaseCalendarFilters>(() => defaultPurchaseCalendarFilters());
  const [events, setEvents] = useState<PurchaseCalendarEvent[]>([]);
  const [summary, setSummary] = useState<PurchaseCalendarSummary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [searchCount, setSearchCount] = useState(0);
  const [selected, setSelected] = useState<PurchaseCalendarEvent | null>(null);
  const [view, setView] = useState<PurchaseCalendarView>('calendar');
  const requestId = useRef(0);
  const lastRequested = useRef(filters);
  const { start, succeed, fail, ...initialLoad } = useInitialLoadState({ networkOnly: true });

  const load = useCallback(async (next: PurchaseCalendarFilters) => {
    const invalid = validatePurchaseCalendarFilters(next);
    if (invalid) { setError(invalid); return; }
    const id = ++requestId.current;
    lastRequested.current = next;
    setLoading(true);
    setError('');
    start();
    try {
      const result = await fetchPurchaseCalendarEvents(next);
      if (id !== requestId.current) return;
      setFilters(next);
      setEvents(result.events);
      setSummary(result.summary);
      setSelected(null);
      setLoaded(true);
      setSearchCount((count) => count + 1);
      succeed();
    } catch (cause) {
      if (id !== requestId.current) return;
      fail(cause);
      setError(cause instanceof Error ? cause.message : '구매 종합캘린더 조회에 실패했습니다.');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [start, succeed, fail]);

  useEffect(() => { void load(lastRequested.current); }, [load]);

  const search = useCallback((next: PurchaseCalendarFilters) => load(next), [load]);
  const reset = useCallback(() => {
    const next = defaultPurchaseCalendarFilters();
    void load(next);
    return next;
  }, [load]);
  const reload = useCallback(() => load(lastRequested.current), [load]);

  return {
    filters, events, summary, loading, loaded, error, setError, searchCount, selected, select: setSelected,
    view, setView, search, reset, reload, initialLoad,
  };
}
```

- [ ] **Step 4: `useScrollToToday.ts` 구현**

```ts
// frontend/src/pages/materials/purchase-calendar/hooks/useScrollToToday.ts
import { useLayoutEffect, type RefObject } from 'react';

/**
 * 타임라인을 처음 보여줄 때(기간이 바뀔 때 포함) 오늘 열이 고정 열 바로 옆에 오도록 가로 스크롤한다.
 * 오늘이 조회 기간 밖이면 맨 앞에 둔다.
 */
export function useScrollToToday(ref: RefObject<HTMLElement | null>, today: string, deps: ReadonlyArray<unknown>, stickyWidth = 140) {
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const column = box.querySelector<HTMLElement>(`thead th[data-date="${today}"]`);
    box.scrollLeft = column ? Math.max(0, column.offsetLeft - stickyWidth) : 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, ...deps]);
}
```

- [ ] **Step 5: 테스트 통과 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-data-hook.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 6: 커밋**

```bash
git add frontend/src/pages/materials/purchase-calendar/hooks/ frontend/tests/purchase-calendar-data-hook.test.ts
git commit -m "feat(materials-calendar): add purchase calendar data hook"
```

---

### Task 10: 프론트 — 타임라인 공통 뼈대 + 일정 칩

**Files:**
- Create: `frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarTimelineFrame.tsx`
- Create: `frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarEventChip.tsx`
- Test: `frontend/tests/purchase-calendar-timeline-frame.test.tsx`

**Interfaces:**
- Consumes: `daysBetween`, `buildDailyTotals`, `formatQty`(Task 8), `useScrollToToday`(Task 9), `eventColor`, `chipText`, `eventTitle`(Task 8).
- Produces: `PurchaseCalendarTimelineFrame({events,startDate,endDate,cornerLabel,children})`, `PurchaseCalendarEventChip({event,nameField,onSelect})`. Task 12가 그대로 쓴다.

- [ ] **Step 1: 실패하는 테스트 작성**

```tsx
// frontend/tests/purchase-calendar-timeline-frame.test.tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PurchaseCalendarTimelineFrame } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarTimelineFrame';

describe('PurchaseCalendarTimelineFrame', () => {
  it('코너 라벨과 날짜 열 머리글을 보여준다', () => {
    render(
      <PurchaseCalendarTimelineFrame events={[]} startDate="2026-12-10" endDate="2026-12-12" cornerLabel="구매처 (발주건수 / 수량)">
        {() => null}
      </PurchaseCalendarTimelineFrame>,
    );
    expect(screen.getByText('구매처 (발주건수 / 수량)')).toBeInTheDocument();
    expect(screen.getByText('12-10 목')).toBeInTheDocument();
  });

  it('children에 날짜 목록을 넘겨준다', () => {
    const renderRows = vi.fn().mockReturnValue(null);
    render(
      <PurchaseCalendarTimelineFrame events={[]} startDate="2026-12-10" endDate="2026-12-11" cornerLabel="코너">
        {renderRows}
      </PurchaseCalendarTimelineFrame>,
    );
    expect(renderRows).toHaveBeenCalledWith(['2026-12-10', '2026-12-11']);
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-timeline-frame.test.tsx`
Expected: FAIL (모듈 없음)

- [ ] **Step 3: `PurchaseCalendarTimelineFrame.tsx` 구현** (영업 `SalesCalendarTimelineFrame.tsx`와 같은 레이아웃·sx, 합계 라벨만 "일자별 발주수량 합계"로 바꾼다)

```tsx
// frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarTimelineFrame.tsx
import type { Theme } from '@mui/material/styles';
import { useMemo, useRef, type ReactNode } from 'react';
import { Box, Table } from '@mui/material';
import { buildDailyTotals, daysBetween, formatQty } from '../data/purchaseCalendarView';
import { useScrollToToday } from '../hooks/useScrollToToday';
import type { PurchaseCalendarEvent } from '../types/purchaseCalendar.types';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function weekday(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function isWeekend(date: string) {
  const dow = weekday(date);
  return dow === 0 || dow === 6;
}

/**
 * 구매처별·품목별 타임라인 공통 표 뼈대. 좌측 행 머리 열은 고정, 날짜는 가로 스크롤하며 처음에 오늘 열로 이동한다.
 * (영업 SalesCalendarTimelineFrame과 동일 구조 — 그 파일은 수정하지 않고 이 파일을 별도로 둔다.)
 */
export function PurchaseCalendarTimelineFrame({ events, startDate, endDate, cornerLabel, children }: {
  events: PurchaseCalendarEvent[];
  startDate: string;
  endDate: string;
  cornerLabel: string;
  children: (days: string[]) => ReactNode;
}) {
  const days = useMemo(() => daysBetween(startDate, endDate), [startDate, endDate]);
  const totals = useMemo(() => buildDailyTotals(events, days), [events, days]);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const scrollRef = useRef<HTMLDivElement>(null);
  useScrollToToday(scrollRef, today, [days]);

  return <Box ref={scrollRef} data-testid="purchase-calendar-timeline-scroll" sx={{ overflowX: 'auto', maxWidth: '100%', border: '1px solid', borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper' }}>
    <Table size="small" sx={{
      width: 'max-content', minWidth: '100%', borderCollapse: 'separate', borderSpacing: 0,
      '& th, & td': { borderRight: '1px solid', borderBottom: '1px solid', borderColor: 'divider', p: '2px', fontSize: 12, verticalAlign: 'top', textAlign: 'center', minWidth: 92 },
      '& th.customer, & th.corner': { position: 'sticky', left: 0, zIndex: 2, bgcolor: 'background.default', textAlign: 'left', minWidth: 140, p: '4px 8px' },
      '& th.day.weekend, & td.weekend': { bgcolor: 'action.hover' },
      '& th.day.today': { bgcolor: 'primary.light', color: 'primary.contrastText' },
      '& tbody tr:hover td': { bgcolor: 'action.hover' },
      '& tbody tr:hover th.customer': { backgroundImage: (theme: Theme) => `linear-gradient(${theme.palette.action.hover}, ${theme.palette.action.hover})` },
      '& .customer-name': { fontWeight: 700 }, '& .customer-sum': { color: 'text.secondary', fontSize: 11 },
      '& .chip': { display: 'block', width: '100%', boxSizing: 'border-box', margin: '0 0 2px', padding: '1px 3px', borderRadius: '3px', fontSize: 11, textAlign: 'left', cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
      '& .chip .name': { marginRight: '4px', opacity: 0.9 },
      '& tr.totals td, & tr.totals th': { bgcolor: 'background.default', fontWeight: 700 },
    }}>
      <thead>
        <tr>
          <th className="corner">{cornerLabel}</th>
          {days.map((day) => {
            const cls = ['day', isWeekend(day) ? 'weekend' : '', day === today ? 'today' : ''].filter(Boolean).join(' ');
            return <th key={day} data-date={day} className={cls}>{`${day.slice(5)} ${WEEKDAYS[weekday(day)]}`}</th>;
          })}
        </tr>
      </thead>
      <tbody>
        {children(days)}
        <tr className="totals" data-testid="purchase-calendar-timeline-totals">
          <th scope="row" className="customer">일자별 발주수량 합계</th>
          {days.map((day) => <td key={day} data-date={day}>{formatQty(totals[day])}</td>)}
        </tr>
      </tbody>
    </Table>
  </Box>;
}
```

- [ ] **Step 4: `PurchaseCalendarEventChip.tsx` 구현**

```tsx
// frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarEventChip.tsx
import { memo, type KeyboardEvent } from 'react';
import { chipText, eventColor, eventTitle } from '../data/purchaseCalendarView';
import type { PurchaseCalendarEvent } from '../types/purchaseCalendar.types';

/** 타임라인 셀의 일정 칩. 구매처별 타임라인은 품목명을, 품목별 타임라인은 구매처명을 앞에 붙인다. */
export const PurchaseCalendarEventChip = memo(function PurchaseCalendarEventChip({ event, nameField, onSelect }: {
  event: PurchaseCalendarEvent;
  nameField: 'materialName' | 'supplierName';
  onSelect: (event: PurchaseCalendarEvent) => void;
}) {
  const color = eventColor(event);
  const activate = (key: KeyboardEvent) => {
    if (key.key === 'Enter' || key.key === ' ') { key.preventDefault(); onSelect(event); }
  };
  return <button type="button" className="chip" title={eventTitle(event)} aria-label={eventTitle(event)}
    onClick={() => onSelect(event)} onKeyDown={activate}
    style={{ background: color.bg, color: color.fg, border: `1.5px solid ${color.bg}` }}>
    <span className="name">{event[nameField]}</span>{' '}{chipText(event)}
  </button>;
});
```

- [ ] **Step 5: 테스트 통과 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-timeline-frame.test.tsx`
Expected: PASS (2 tests)

- [ ] **Step 6: 커밋**

```bash
git add frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarTimelineFrame.tsx frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarEventChip.tsx frontend/tests/purchase-calendar-timeline-frame.test.tsx
git commit -m "feat(materials-calendar): add timeline frame and event chip"
```

---

### Task 11: 프론트 — 달력 뷰(FullCalendar)

**Files:**
- Create: `frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarCalendarView.tsx`
- Test: `frontend/tests/purchase-calendar-calendar-view.test.tsx`

**Interfaces:**
- Consumes: `toFullCalendarEvents`, `COLOR`(Task 8).
- Produces: `PurchaseCalendarCalendarView({events,rangeStart,rangeEnd,initialDate,initialViewType,onViewChange,onSelect,onRangeChange})`. Task 16(Page)이 그대로 쓴다.

- [ ] **Step 1: 실패하는 테스트 작성**

```tsx
// frontend/tests/purchase-calendar-calendar-view.test.tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PurchaseCalendarCalendarView } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarCalendarView';
import type { PurchaseCalendarEvent } from '../src/pages/materials/purchase-calendar/types/purchaseCalendar.types';

function event(overrides: Partial<PurchaseCalendarEvent>): PurchaseCalendarEvent {
  return {
    purchaseOrderId: 1, purchaseOrderDetailId: 1, orderNo: 'PO-1', orderDt: '2026-12-01', eventDate: '2026-12-10',
    supplierId: 1, supplierName: '거래처A', ordererName: null, materialId: 1, materialCode: 'M1', materialName: '품목A',
    materialSpec: null, unit: 'EA', orderQty: 100, onhandQty: 0, inspectAt: 'Y', arrivedQty: 0,
    inspectPassQty: 0, inspectFailQty: 0, receivedQty: 0, receiptCount: 0, closedCount: 0, remainQty: 100,
    arrivalStatus: 'NONE', inspectionStatus: 'NONE', receiptStatus: 'NONE', closingStatus: 'NONE',
    late: false, remark: null, ...overrides,
  };
}

describe('PurchaseCalendarCalendarView', () => {
  it('범례 5개(발주대기/진행중/입고완료/마감완료/지연)를 보여준다', () => {
    render(<PurchaseCalendarCalendarView events={[event({})]} rangeStart="2026-12-01" rangeEnd="2026-12-31"
      initialDate="2026-12-15" initialViewType="dayGridMonth" onViewChange={vi.fn()} onSelect={vi.fn()} onRangeChange={vi.fn()} />);
    expect(screen.getByRole('list', { name: '범례' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-calendar-view.test.tsx`
Expected: FAIL (모듈 없음)

- [ ] **Step 3: 구현 작성** (영업 `SalesCalendarCalendarView.tsx`와 구조가 완전히 같다 — datesSet/eventClick/dayCellContent 로직은 그대로 두고, import 경로와 범례만 바꾼다)

```tsx
// frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarCalendarView.tsx
import { useCallback, useEffect, useMemo, useRef } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import koLocale from '@fullcalendar/core/locales/ko';
import type { DatesSetArg, DayCellContentArg, EventClickArg } from '@fullcalendar/core';
import { Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { COLOR, toFullCalendarEvents } from '../data/purchaseCalendarView';
import type { PurchaseCalendarEvent } from '../types/purchaseCalendar.types';

type Props = {
  events: PurchaseCalendarEvent[];
  rangeStart: string;
  rangeEnd: string;
  initialDate: string;
  initialViewType: string;
  onViewChange: (viewType: string, date: string) => void;
  onSelect: (event: PurchaseCalendarEvent) => void;
  onRangeChange: (start: string, end: string) => void;
};

const LEGEND: Array<{ label: string; color: string }> = [
  { label: '발주대기', color: COLOR.planned }, { label: '진행중(가입고~검사)', color: COLOR.partial },
  { label: '입고완료', color: COLOR.done }, { label: '매입마감완료', color: COLOR.closed },
  { label: '지연', color: COLOR.late },
];

const PLUGINS = [dayGridPlugin, timeGridPlugin, interactionPlugin];
const LOCALES = [koLocale];
const HEADER_TOOLBAR = { left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay' };
const BUTTON_TEXT = { today: '오늘', month: '월', week: '주', day: '일' };
const moreLinkText = (count: number) => `+${count}건 더보기`;

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** FullCalendar 무료 패키지(dayGrid·timeGrid·interaction)만 사용한다. 일정은 서버 응답을 그대로 표시한다. */
export function PurchaseCalendarCalendarView({ events, rangeStart, rangeEnd, initialDate, initialViewType, onViewChange, onSelect, onRangeChange }: Props) {
  const calendarRef = useRef<FullCalendar>(null);
  const firstRender = useRef(true);
  const lastReported = useRef<string | null>(null);
  const opening = useRef({ date: initialDate, viewType: initialViewType });
  const previousRangeStart = useRef(rangeStart);
  const fcEvents = useMemo(() => toFullCalendarEvents(events), [events]);
  const countByDate = useMemo(() => {
    const counts: Record<string, number> = {};
    events.forEach((event) => { counts[event.eventDate] = (counts[event.eventDate] ?? 0) + 1; });
    return counts;
  }, [events]);

  useEffect(() => {
    if (previousRangeStart.current === rangeStart) return;
    previousRangeStart.current = rangeStart;
    if (lastReported.current === rangeStart) return;
    const api = calendarRef.current?.getApi();
    if (!api) return;
    const target = new Date(`${rangeStart}T00:00:00`);
    if (target >= api.view.currentStart && target < api.view.currentEnd) return;
    api.gotoDate(rangeStart);
  }, [rangeStart]);

  const rangeRef = useRef({ rangeStart, rangeEnd, onRangeChange, onSelect, onViewChange });
  rangeRef.current = { rangeStart, rangeEnd, onRangeChange, onSelect, onViewChange };

  const handleDatesSet = useCallback((info: DatesSetArg) => {
    rangeRef.current.onViewChange(info.view.type, localDate(info.view.currentStart));
    if (firstRender.current) { firstRender.current = false; return; }
    const start = localDate(info.start);
    const endExclusive = new Date(info.end);
    endExclusive.setDate(endExclusive.getDate() - 1);
    const end = localDate(endExclusive);
    const current = rangeRef.current;
    if (start >= current.rangeStart && end <= current.rangeEnd) return;
    lastReported.current = start;
    current.onRangeChange(start, end);
  }, []);

  const handleEventClick = useCallback((info: EventClickArg) => {
    info.jsEvent.preventDefault();
    rangeRef.current.onSelect(info.event.extendedProps.source as PurchaseCalendarEvent);
  }, []);

  const renderDayCell = useCallback((arg: DayCellContentArg) => {
    const count = countByDate[localDate(arg.date)] ?? 0;
    return <>
      <span>{arg.dayNumberText}</span>
      {count > 0 ? <span data-testid="purchase-calendar-day-count" style={{ float: 'right', marginRight: 4, padding: '0 6px', borderRadius: 8, background: '#eee', color: '#444', fontSize: 11 }}>{count}</span> : null}
    </>;
  }, [countByDate]);

  return <Box sx={(theme) => ({
    minWidth: 0,
    '& .fc': {
      fontSize: 13,
      '--fc-border-color': theme.palette.divider,
      '--fc-page-bg-color': theme.palette.background.paper,
      '--fc-neutral-bg-color': theme.palette.action.hover,
      '--fc-today-bg-color': alpha(theme.palette.primary.main, 0.08),
      '--fc-more-link-bg-color': 'transparent',
    },
    '& .fc .fc-col-header-cell': { backgroundColor: theme.palette.action.hover },
    '& .fc .fc-col-header-cell-cushion': { color: theme.palette.text.secondary, fontWeight: 700, padding: '6px 4px' },
    '& .fc .fc-daygrid-day-number': { color: theme.palette.text.primary },
    '& .fc .fc-day-other .fc-daygrid-day-number': { color: theme.palette.text.disabled },
    '& .fc .fc-day-sun .fc-daygrid-day-number': { color: theme.palette.error.main },
    '& .fc .fc-day-sat .fc-daygrid-day-number': { color: theme.palette.primary.main },
    '& .fc .fc-scrollgrid': { borderRadius: 1, overflow: 'hidden' },
    '& .fc-event': { cursor: 'pointer' },
  })}>
    <FullCalendar ref={calendarRef} plugins={PLUGINS} locales={LOCALES} locale="ko" initialView={opening.current.viewType} initialDate={opening.current.date}
      headerToolbar={HEADER_TOOLBAR} buttonText={BUTTON_TEXT} events={fcEvents} height="auto" navLinks dayMaxEvents={3}
      moreLinkText={moreLinkText} datesSet={handleDatesSet} eventClick={handleEventClick} dayCellContent={renderDayCell} />
    <Box component="ul" role="list" aria-label="범례" sx={{ listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: 1.5, m: 0, mt: 1, p: 0 }}>
      {LEGEND.map((item) => <Typography key={item.label} component="li" variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <Box component="span" sx={{ width: 10, height: 10, borderRadius: '2px', bgcolor: item.color }} />
        {item.label}
      </Typography>)}
    </Box>
  </Box>;
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-calendar-view.test.tsx`
Expected: PASS (1 test)

- [ ] **Step 5: 커밋**

```bash
git add frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarCalendarView.tsx frontend/tests/purchase-calendar-calendar-view.test.tsx
git commit -m "feat(materials-calendar): add FullCalendar view"
```

---

### Task 12: 프론트 — 구매처별·품목별 타임라인 뷰

**Files:**
- Create: `frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarSupplierTimelineView.tsx`
- Create: `frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarItemTimelineView.tsx`
- Test: `frontend/tests/purchase-calendar-timeline-view.test.tsx`

**Interfaces:**
- Consumes: `PurchaseCalendarTimelineFrame`, `PurchaseCalendarEventChip`(Task 10), `buildSupplierTimelineRows`, `buildItemTimelineRows`, `formatQty`(Task 8).
- Produces: `PurchaseCalendarSupplierTimelineView({events,startDate,endDate,onSelect})`, `PurchaseCalendarItemTimelineView({events,startDate,endDate,onSelect})`. Task 16이 그대로 쓴다.

- [ ] **Step 1: 실패하는 테스트 작성**

```tsx
// frontend/tests/purchase-calendar-timeline-view.test.tsx
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PurchaseCalendarItemTimelineView } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarItemTimelineView';
import { PurchaseCalendarSupplierTimelineView } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarSupplierTimelineView';
import type { PurchaseCalendarEvent } from '../src/pages/materials/purchase-calendar/types/purchaseCalendar.types';

function event(overrides: Partial<PurchaseCalendarEvent>): PurchaseCalendarEvent {
  return {
    purchaseOrderId: 1, purchaseOrderDetailId: 1, orderNo: 'PO-1', orderDt: '2026-12-01', eventDate: '2026-12-10',
    supplierId: 1, supplierName: '거래처A', ordererName: null, materialId: 1, materialCode: 'M1', materialName: '품목A',
    materialSpec: null, unit: 'EA', orderQty: 100, onhandQty: 55, inspectAt: 'Y', arrivedQty: 0,
    inspectPassQty: 0, inspectFailQty: 0, receivedQty: 0, receiptCount: 0, closedCount: 0, remainQty: 100,
    arrivalStatus: 'NONE', inspectionStatus: 'NONE', receiptStatus: 'NONE', closingStatus: 'NONE',
    late: false, remark: null, ...overrides,
  };
}

describe('PurchaseCalendarSupplierTimelineView', () => {
  it('구매처명 행 머리글과 날짜 셀에 칩을 보여준다', () => {
    render(<PurchaseCalendarSupplierTimelineView events={[event({})]} startDate="2026-12-10" endDate="2026-12-11" onSelect={vi.fn()} />);
    const cell = document.querySelector('td[data-customer="1"][data-date="2026-12-10"]');
    expect(cell).not.toBeNull();
    expect(within(cell as HTMLElement).getByRole('button')).toHaveTextContent('품목A');
  });
});

describe('PurchaseCalendarItemTimelineView', () => {
  it('품목명·현재고 행 머리글과 날짜 셀에 칩을 보여준다', () => {
    render(<PurchaseCalendarItemTimelineView events={[event({})]} startDate="2026-12-10" endDate="2026-12-11" onSelect={vi.fn()} />);
    expect(screen.getByText(/현재고 55/)).toBeInTheDocument();
    const cell = document.querySelector('td[data-item="1"][data-date="2026-12-10"]');
    expect(within(cell as HTMLElement).getByRole('button')).toHaveTextContent('거래처A');
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-timeline-view.test.tsx`
Expected: FAIL (모듈 없음)

- [ ] **Step 3: `PurchaseCalendarSupplierTimelineView.tsx` 구현**

```tsx
// frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarSupplierTimelineView.tsx
import { memo, useMemo } from 'react';
import { buildSupplierTimelineRows, formatQty, type SupplierTimelineRow } from '../data/purchaseCalendarView';
import type { PurchaseCalendarEvent } from '../types/purchaseCalendar.types';
import { PurchaseCalendarEventChip } from './PurchaseCalendarEventChip';
import { isWeekend, PurchaseCalendarTimelineFrame } from './PurchaseCalendarTimelineFrame';

type Props = {
  events: PurchaseCalendarEvent[];
  startDate: string;
  endDate: string;
  onSelect: (event: PurchaseCalendarEvent) => void;
};

const SupplierRow = memo(function SupplierRow({ row, days, onSelect }: { row: SupplierTimelineRow; days: string[]; onSelect: (event: PurchaseCalendarEvent) => void }) {
  return <tr>
    <th scope="row" className="customer">
      <div className="customer-name">{row.supplierName}</div>
      <div className="customer-sum">{`${row.orderCount}건 / ${formatQty(row.orderQty)}`}</div>
    </th>
    {days.map((day) => {
      const cell = row.cells[day];
      return <td key={day} data-customer={row.supplierKey} data-date={day} className={isWeekend(day) ? 'weekend' : undefined}>
        {cell ? cell.map((event) => <PurchaseCalendarEventChip key={event.purchaseOrderDetailId} event={event} nameField="materialName" onSelect={onSelect} />) : null}
      </td>;
    })}
  </tr>;
});

/** 구매처별 타임라인. 행·셀 계산은 buildSupplierTimelineRows가 하고 이 컴포넌트는 표시만 한다. */
export function PurchaseCalendarSupplierTimelineView({ events, startDate, endDate, onSelect }: Props) {
  return <PurchaseCalendarTimelineFrame events={events} startDate={startDate} endDate={endDate} cornerLabel="구매처 (발주건수 / 수량)">
    {(days) => <Rows events={events} days={days} onSelect={onSelect} />}
  </PurchaseCalendarTimelineFrame>;
}

function Rows({ events, days, onSelect }: { events: PurchaseCalendarEvent[]; days: string[]; onSelect: (event: PurchaseCalendarEvent) => void }) {
  const rows = useMemo(() => buildSupplierTimelineRows(events, days), [events, days]);
  return <>{rows.map((row) => <SupplierRow key={row.supplierKey} row={row} days={days} onSelect={onSelect} />)}</>;
}
```

- [ ] **Step 4: `PurchaseCalendarItemTimelineView.tsx` 구현**

```tsx
// frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarItemTimelineView.tsx
import { memo, useMemo } from 'react';
import { buildItemTimelineRows, formatQty, type ItemTimelineRow } from '../data/purchaseCalendarView';
import type { PurchaseCalendarEvent } from '../types/purchaseCalendar.types';
import { PurchaseCalendarEventChip } from './PurchaseCalendarEventChip';
import { isWeekend, PurchaseCalendarTimelineFrame } from './PurchaseCalendarTimelineFrame';

type Props = {
  events: PurchaseCalendarEvent[];
  startDate: string;
  endDate: string;
  onSelect: (event: PurchaseCalendarEvent) => void;
};

const ItemRow = memo(function ItemRow({ row, days, onSelect }: { row: ItemTimelineRow; days: string[]; onSelect: (event: PurchaseCalendarEvent) => void }) {
  return <tr>
    <th scope="row" className="customer">
      <div className="customer-name">{row.materialName}</div>
      <div className="customer-sum">{row.materialCode}</div>
      <div className="customer-sum">{`${row.orderCount}건 / ${formatQty(row.orderQty)}`}</div>
      <div className="customer-sum">{`현재고 ${formatQty(row.onhandQty)}`}</div>
    </th>
    {days.map((day) => {
      const cell = row.cells[day];
      return <td key={day} data-item={row.materialKey} data-date={day} className={isWeekend(day) ? 'weekend' : undefined}>
        {cell ? cell.map((event) => <PurchaseCalendarEventChip key={event.purchaseOrderDetailId} event={event} nameField="supplierName" onSelect={onSelect} />) : null}
      </td>;
    })}
  </tr>;
});

function Rows({ events, days, onSelect }: { events: PurchaseCalendarEvent[]; days: string[]; onSelect: (event: PurchaseCalendarEvent) => void }) {
  const rows = useMemo(() => buildItemTimelineRows(events, days), [events, days]);
  return <>{rows.map((row) => <ItemRow key={row.materialKey} row={row} days={days} onSelect={onSelect} />)}</>;
}

/** 품목별 타임라인. 발주 이벤트를 품목 축으로 그룹핑만 한다(재고 예상치 투영 없음 — 재고는 상세 패널에서 본다). */
export function PurchaseCalendarItemTimelineView({ events, startDate, endDate, onSelect }: Props) {
  return <PurchaseCalendarTimelineFrame events={events} startDate={startDate} endDate={endDate} cornerLabel="품목 (발주건수 / 수량 / 현재고)">
    {(days) => <Rows events={events} days={days} onSelect={onSelect} />}
  </PurchaseCalendarTimelineFrame>;
}
```

- [ ] **Step 5: 테스트 통과 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-timeline-view.test.tsx`
Expected: PASS (2 tests)

- [ ] **Step 6: 커밋**

```bash
git add frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarSupplierTimelineView.tsx frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarItemTimelineView.tsx frontend/tests/purchase-calendar-timeline-view.test.tsx
git commit -m "feat(materials-calendar): add supplier and item timeline views"
```

---

### Task 13: 프론트 — 요약카드 + 상세 머리글/요약/표 뼈대

**Files:**
- Create: `frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarSummaryCards.tsx`
- Create: `frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailHeader.tsx`
- Create: `frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailSummary.tsx`
- Create: `frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailTable.tsx`
- Test: `frontend/tests/purchase-calendar-summary-cards.test.tsx`
- Test: `frontend/tests/purchase-calendar-detail-header.test.tsx`
- Test: `frontend/tests/purchase-calendar-detail-summary.test.tsx`

**Interfaces:**
- Consumes: `PurchaseCalendarSummary`, `PurchaseCalendarEvent`, `PurchaseCalendarAuthor`(Task 6), `formatQty`(Task 8), `ProfileAvatar`(shared).
- Produces: 네 컴포넌트 전부. Task 15(DetailPanel)·16(Page)이 그대로 쓴다.

- [ ] **Step 1: 실패하는 테스트 3개 작성**

```tsx
// frontend/tests/purchase-calendar-summary-cards.test.tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PurchaseCalendarSummaryCards } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarSummaryCards';

describe('PurchaseCalendarSummaryCards', () => {
  it('5개 카드(총발주/입고완료/검사대기/지연발주/마감대기)를 보여준다', () => {
    render(<PurchaseCalendarSummaryCards summary={{ totalOrders: 10, receivedCount: 4, inspectWaitingCount: 2, lateCount: 1, closingWaitingCount: 3 }} />);
    expect(screen.getByTestId('purchase-calendar-card-total')).toHaveTextContent('10');
    expect(screen.getByTestId('purchase-calendar-card-received')).toHaveTextContent('4');
    expect(screen.getByTestId('purchase-calendar-card-inspect-waiting')).toHaveTextContent('2');
    expect(screen.getByTestId('purchase-calendar-card-late')).toHaveTextContent('1');
    expect(screen.getByTestId('purchase-calendar-card-closing-waiting')).toHaveTextContent('3');
  });
});
```

```tsx
// frontend/tests/purchase-calendar-detail-header.test.tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PurchaseCalendarDetailHeader } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailHeader';
import type { PurchaseCalendarEvent } from '../src/pages/materials/purchase-calendar/types/purchaseCalendar.types';

function event(overrides: Partial<PurchaseCalendarEvent>): PurchaseCalendarEvent {
  return {
    purchaseOrderId: 1, purchaseOrderDetailId: 1, orderNo: 'PO-1', orderDt: '2026-12-01', eventDate: '2026-12-10',
    supplierId: 1, supplierName: '거래처A', ordererName: null, materialId: 1, materialCode: 'M1', materialName: '품목A',
    materialSpec: null, unit: 'EA', orderQty: 100, onhandQty: 0, inspectAt: 'Y', arrivedQty: 0,
    inspectPassQty: 0, inspectFailQty: 0, receivedQty: 0, receiptCount: 0, closedCount: 0, remainQty: 100,
    arrivalStatus: 'NONE', inspectionStatus: 'NONE', receiptStatus: 'NONE', closingStatus: 'NONE',
    late: false, remark: null, ...overrides,
  };
}

describe('PurchaseCalendarDetailHeader', () => {
  it('작성자 이름과 등록일시를 보여준다', () => {
    render(<PurchaseCalendarDetailHeader selected={event({})} author={{ createdByName: '박전기', createdAt: '2026-12-01 10:00' }} />);
    expect(screen.getByText('박전기')).toBeInTheDocument();
    expect(screen.getByText(/2026-12-01 10:00/)).toBeInTheDocument();
  });

  it('지연 라인은 지연 배지를 보여준다', () => {
    render(<PurchaseCalendarDetailHeader selected={event({ late: true })} author={null} />);
    expect(screen.getByText('지연')).toBeInTheDocument();
  });

  it('읽기 전용이라 수정·삭제 버튼이 없다', () => {
    render(<PurchaseCalendarDetailHeader selected={event({})} author={null} />);
    expect(screen.queryByRole('button', { name: /저장|수정|삭제/ })).toBeNull();
  });
});
```

```tsx
// frontend/tests/purchase-calendar-detail-summary.test.tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PurchaseCalendarDetailSummary } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailSummary';
import type { PurchaseCalendarEvent } from '../src/pages/materials/purchase-calendar/types/purchaseCalendar.types';

function event(overrides: Partial<PurchaseCalendarEvent>): PurchaseCalendarEvent {
  return {
    purchaseOrderId: 1, purchaseOrderDetailId: 1, orderNo: 'PO-1', orderDt: '2026-12-01', eventDate: '2026-12-10',
    supplierId: 1, supplierName: '거래처A', ordererName: null, materialId: 1, materialCode: 'M1', materialName: '품목A',
    materialSpec: null, unit: 'EA', orderQty: 100, onhandQty: 0, inspectAt: 'Y', arrivedQty: 40,
    inspectPassQty: 0, inspectFailQty: 0, receivedQty: 0, receiptCount: 0, closedCount: 0, remainQty: 60,
    arrivalStatus: 'PARTIAL', inspectionStatus: 'NONE', receiptStatus: 'NONE', closingStatus: 'NONE',
    late: false, remark: null, ...overrides,
  };
}

describe('PurchaseCalendarDetailSummary', () => {
  it('발주/가입고/잔량 수량 3칸을 보여준다', () => {
    render(<PurchaseCalendarDetailSummary selected={event({})} />);
    expect(screen.getByTestId('qty-order')).toHaveTextContent('100');
    expect(screen.getByTestId('qty-arrived')).toHaveTextContent('40');
    expect(screen.getByTestId('qty-remain')).toHaveTextContent('60');
  });

  it('구매처·발주번호·납기일·품목 정보를 보여준다', () => {
    render(<PurchaseCalendarDetailSummary selected={event({})} />);
    expect(screen.getByText('거래처A')).toBeInTheDocument();
    expect(screen.getByText('PO-1')).toBeInTheDocument();
    expect(screen.getByText('품목A (M1)')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-summary-cards.test.tsx tests/purchase-calendar-detail-header.test.tsx tests/purchase-calendar-detail-summary.test.tsx`
Expected: FAIL (모듈 없음)

- [ ] **Step 3: `PurchaseCalendarSummaryCards.tsx` 구현**

```tsx
// frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarSummaryCards.tsx
import { Box, Typography } from '@mui/material';
import type { PurchaseCalendarSummary } from '../types/purchaseCalendar.types';

type CardDef = { key: string; label: string; value: number; note?: string; danger?: boolean };

/** 요약 카드. 숫자는 서버 집계 그대로 표시한다(프론트는 계산하지 않는다). */
export function PurchaseCalendarSummaryCards({ summary }: { summary: PurchaseCalendarSummary }) {
  const cards: CardDef[] = [
    { key: 'total', label: '총 발주', value: summary.totalOrders },
    { key: 'received', label: '입고완료', value: summary.receivedCount },
    { key: 'inspect-waiting', label: '검사대기', value: summary.inspectWaitingCount, note: '가입고됐지만 검사 미완료' },
    { key: 'late', label: '지연발주', value: summary.lateCount, note: '납기일 기준 · 입고 미완료', danger: true },
    { key: 'closing-waiting', label: '마감대기', value: summary.closingWaitingCount, note: '입고완료 · 매입마감 미완료' },
  ];
  return <Box role="group" aria-label="구매 종합캘린더 요약" sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 1, minWidth: 0 }}>
    {cards.map((card) => <Box key={card.key} data-testid={`purchase-calendar-card-${card.key}`}
      sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper', px: 1.5, py: 1, minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" component="div">{card.label}</Typography>
      <Typography component="div" sx={{ fontSize: 22, fontWeight: 700, lineHeight: 1.3, color: card.danger && card.value > 0 ? 'error.main' : 'text.primary' }}>{card.value}</Typography>
      {card.note ? <Typography variant="caption" color="text.disabled" component="div">{card.note}</Typography> : null}
    </Box>)}
  </Box>;
}
```

- [ ] **Step 4: `PurchaseCalendarDetailHeader.tsx` 구현**

```tsx
// frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailHeader.tsx
import type { ReactNode } from 'react';
import { Box, Chip, Divider, Stack, Typography } from '@mui/material';
import { ProfileAvatar } from '../../../../shared/components/ProfileAvatar';
import type { PurchaseCalendarAuthor, PurchaseCalendarEvent } from '../types/purchaseCalendar.types';

/** 상세 패널 머리글: 왼쪽에 발주 헤더 작성자·등록일시, 오른쪽에 상태 배지와 더보기 메뉴. */
export function PurchaseCalendarDetailHeader({ selected, author, actions }: {
  selected: PurchaseCalendarEvent;
  author: PurchaseCalendarAuthor | null;
  actions?: ReactNode;
}) {
  const name = author?.createdByName || author?.createdBy || '-';
  const fullyDone = selected.receiptStatus === 'DONE' && selected.closingStatus === 'DONE';
  return <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 1, minWidth: 0 }}>
    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0, flex: '1 1 220px' }}>
      <ProfileAvatar name={name} imageUrl={author?.createdByProfileImage} fallback={name.slice(0, 1)} sx={{ width: 40, height: 40, flexShrink: 0 }} />
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>{name}</Typography>
        <Typography variant="caption" color="text.secondary">{`작성자 · 등록 ${author?.createdAt ?? '-'}`}</Typography>
      </Box>
    </Stack>
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <Stack direction="row" spacing={0.5} data-testid="detail-status-badges" sx={{ alignItems: 'center' }}>
        {fullyDone ? <Chip size="small" color="success" label="완료" /> : <Chip size="small" label="진행 중" />}
        {selected.late ? <Chip size="small" color="error" label="지연" /> : null}
      </Stack>
      {actions ? <><Divider orientation="vertical" flexItem />{actions}</> : null}
    </Stack>
  </Stack>;
}
```

- [ ] **Step 5: `PurchaseCalendarDetailSummary.tsx` 구현**

```tsx
// frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailSummary.tsx
import type { ReactNode } from 'react';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { alpha, Alert, Box, IconButton, Typography } from '@mui/material';
import { formatQty } from '../data/purchaseCalendarView';
import type { PurchaseCalendarEvent } from '../types/purchaseCalendar.types';

function Info({ label, children }: { label: string; children: ReactNode }) {
  return <Box sx={{ minWidth: 0 }}>
    <Typography variant="caption" color="text.secondary" component="div">{label}</Typography>
    <Typography variant="body2" component="div" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{children}</Typography>
  </Box>;
}

function QtyTile({ testId, label, value, unit, highlight, pill }: {
  testId: string; label: string; value: string | number; unit: string | null; highlight?: boolean; pill?: string;
}) {
  return <Box data-testid={testId} sx={{
    borderRadius: 1.5, px: 1.5, py: 1.25, minWidth: 0, border: '1px solid',
    borderColor: highlight ? 'primary.light' : 'transparent', bgcolor: highlight ? (theme) => alpha(theme.palette.primary.main, 0.08) : 'action.hover',
  }}>
    <Typography variant="caption" color="text.secondary" component="div">{label}</Typography>
    <Box sx={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: 0.5 }}>
      <Typography component="span" sx={{ fontSize: 20, fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: highlight ? 'primary.dark' : 'text.primary' }}>{formatQty(value)}</Typography>
      {unit ? <Typography component="span" variant="body2" color="text.secondary">{unit}</Typography> : null}
      {pill ? <Typography component="span" variant="caption" sx={{ px: 1, borderRadius: 10, fontWeight: 700, bgcolor: (theme) => alpha(theme.palette.primary.main, 0.14), color: 'primary.dark' }}>{pill}</Typography> : null}
    </Box>
  </Box>;
}

/** 남은 수량 비율 문구. 발주수량이 0 이하거나 잔량이 0 이하면 입고대기 비율을 보여주지 않는다. */
function waitingPill(event: PurchaseCalendarEvent): string {
  const total = Number(event.orderQty);
  const remaining = Number(event.remainQty);
  if (!Number.isFinite(total) || !Number.isFinite(remaining) || total <= 0 || remaining <= 0) return '가입고완료';
  return `가입고대기 ${Math.round((remaining / total) * 100)}%`;
}

/** 상세 패널 상단 요약: 왼쪽에 기본 정보, 오른쪽에 발주/가입고/잔량 수량 3칸. 값은 서버가 내려준 그대로 표시한다. */
export function PurchaseCalendarDetailSummary({ selected }: { selected: PurchaseCalendarEvent }) {
  const unit = selected.unit ?? null;
  const copyOrderNo = () => { void navigator.clipboard?.writeText(selected.orderNo); };
  return <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, bgcolor: 'background.paper', p: 2, display: 'flex', flexWrap: 'wrap', gap: 2, minWidth: 0 }}>
    <Box data-testid="detail-summary-info" sx={{ flex: '1 1 220px', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 2, rowGap: 2, alignContent: 'start', minWidth: 0 }}>
      <Info label="구매처">{selected.supplierName}</Info>
      <Info label="발주번호">
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
          {selected.orderNo}
          <IconButton size="small" aria-label="발주번호 복사" onClick={copyOrderNo} sx={{ p: 0.25 }}><ContentCopyIcon sx={{ fontSize: 14 }} /></IconButton>
        </Box>
      </Info>
      <Info label="납기일">{selected.eventDate}</Info>
      <Info label="품목">{`${selected.materialName} (${selected.materialCode})`}</Info>
    </Box>
    <Box sx={{ flex: '2 1 300px', display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0 }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1.5 }}>
        <QtyTile testId="qty-order" label="발주수량" value={selected.orderQty} unit={unit} />
        <QtyTile testId="qty-arrived" label="가입고수량" value={selected.arrivedQty} unit={unit} />
        <QtyTile testId="qty-remain" label="잔량" value={selected.remainQty} unit={unit} highlight pill={waitingPill(selected)} />
      </Box>
      {selected.remark ? <Alert severity="warning" sx={{ alignItems: 'center' }}>{selected.remark}</Alert> : null}
    </Box>
  </Box>;
}
```

- [ ] **Step 6: `PurchaseCalendarDetailTable.tsx` 구현** (영업 `SalesCalendarDetailTable.tsx`와 완전히 동일한 레이아웃, 이름만 바꾼 것)

```tsx
// frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailTable.tsx
import type { ReactNode } from 'react';
import { Box, Chip, Stack, Table, TableContainer, Typography } from '@mui/material';

export function PurchaseCalendarDetailTable({ title, count, label, minWidth = 360, children }: {
  title?: string;
  count?: number;
  label: string;
  minWidth?: number;
  children: ReactNode;
}) {
  return <Box sx={{ minWidth: 0 }}>
    {title ? <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
      <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>{title}</Typography>
      {count !== undefined ? <Chip size="small" variant="outlined" label={`${count}건`} /> : null}
    </Stack> : null}
    <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflowX: 'auto' }}>
      <Table size="small" aria-label={label} sx={{
        minWidth,
        '& .MuiTableCell-head': { bgcolor: 'action.hover', color: 'text.secondary', fontWeight: 700, whiteSpace: 'nowrap' },
        '& .MuiTableBody-root .MuiTableRow-root:nth-of-type(even)': { bgcolor: 'action.hover' },
        '& .MuiTableBody-root .MuiTableRow-root:last-child .MuiTableCell-root': { borderBottom: 0 },
      }}>
        {children}
      </Table>
    </TableContainer>
  </Box>;
}
```

- [ ] **Step 7: 테스트 통과 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-summary-cards.test.tsx tests/purchase-calendar-detail-header.test.tsx tests/purchase-calendar-detail-summary.test.tsx`
Expected: PASS (7 tests)

- [ ] **Step 8: 커밋**

```bash
git add frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarSummaryCards.tsx frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailHeader.tsx frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailSummary.tsx frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailTable.tsx frontend/tests/purchase-calendar-summary-cards.test.tsx frontend/tests/purchase-calendar-detail-header.test.tsx frontend/tests/purchase-calendar-detail-summary.test.tsx
git commit -m "feat(materials-calendar): add summary cards and detail header/summary/table"
```

---

### Task 14: 프론트 — 품목 재고 서브패널

**Files:**
- Create: `frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarStockSection.tsx`
- Test: `frontend/tests/purchase-calendar-stock-section.test.tsx`

**Interfaces:**
- Consumes: `fetchItemStock`(Task 6), `PurchaseCalendarDetailTable`(Task 13), `formatQty`(Task 8).
- Produces: `PurchaseCalendarStockSection({materialId,unit,onSettled})`. Task 15(DetailPanel)이 그대로 쓴다.

- [ ] **Step 1: 실패하는 테스트 작성**

```tsx
// frontend/tests/purchase-calendar-stock-section.test.tsx
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PurchaseCalendarStockSection } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarStockSection';
import * as service from '../src/pages/materials/purchase-calendar/services/purchaseCalendar.service';

afterEach(() => { vi.restoreAllMocks(); });

describe('PurchaseCalendarStockSection', () => {
  it('현재고 합계와 창고별 재고, 최근 입출고, 미입고 발주를 보여준다', async () => {
    vi.spyOn(service, 'fetchItemStock').mockResolvedValue({
      materialId: 1, onhandQty: 320,
      warehouses: [{ warehouseName: '1창고', stockQty: 200 }, { warehouseName: '2창고', stockQty: 120 }],
      recentReceipts: [{ postingDt: '2026-12-10', qty: 150, sourceNo: 'PO-20261210-0003' }],
      recentOutbound: [{ postingDt: '2026-12-12', qty: 50, sourceNo: 'OUT-20261212-0001' }],
      incoming: [{ orderNo: 'PO-20261215-0005', deliveryDt: '2026-12-20', orderQty: 200, receivedQty: 100, remainingQty: 100 }],
    });

    render(<PurchaseCalendarStockSection materialId={1} unit="EA" />);

    await waitFor(() => expect(screen.getByText('320')).toBeInTheDocument());
    expect(screen.getByText('1창고')).toBeInTheDocument();
    expect(screen.getByText('PO-20261210-0003')).toBeInTheDocument();
    expect(screen.getByText('OUT-20261212-0001')).toBeInTheDocument();
    expect(screen.getByText('PO-20261215-0005')).toBeInTheDocument();
  });

  it('조회 실패는 다시 시도 버튼을 보여준다', async () => {
    vi.spyOn(service, 'fetchItemStock').mockRejectedValueOnce(new Error('재고 조회 실패'));
    render(<PurchaseCalendarStockSection materialId={1} unit="EA" />);
    await waitFor(() => expect(screen.getByText('재고 조회 실패')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-stock-section.test.tsx`
Expected: FAIL (모듈 없음)

- [ ] **Step 3: 구현 작성** (영업 `SalesCalendarStockSection.tsx`와 동일 구조 — `recentDeliveries`→`recentOutbound`, 라벨 "최근 출하"→"최근 출고", "입고예정" 테이블은 동일)

```tsx
// frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarStockSection.tsx
import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { PurchaseCalendarDetailTable } from './PurchaseCalendarDetailTable';
import { formatQty } from '../data/purchaseCalendarView';
import { fetchItemStock } from '../services/purchaseCalendar.service';
import type { PurchaseCalendarItemStock, PurchaseCalendarStockMovement } from '../types/purchaseCalendar.types';

function Movements({ label, rows, emptyText }: { label: string; rows: PurchaseCalendarStockMovement[]; emptyText: string }) {
  if (rows.length === 0) {
    return <Box sx={{ minWidth: 0 }}>
      <Typography component="h4" variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>{label}</Typography>
      <Typography variant="body2" color="text.secondary">{emptyText}</Typography>
    </Box>;
  }
  return <PurchaseCalendarDetailTable title={label} count={rows.length} label={label} minWidth={320}>
    <TableHead><TableRow><TableCell align="center">No</TableCell><TableCell>일자</TableCell><TableCell align="right">수량</TableCell><TableCell>문서번호</TableCell></TableRow></TableHead>
    <TableBody>{rows.map((row, index) => <TableRow key={`${row.sourceNo}-${index}`}>
      <TableCell align="center">{index + 1}</TableCell><TableCell>{row.postingDt}</TableCell><TableCell align="right">{formatQty(row.qty)}</TableCell><TableCell>{row.sourceNo ?? '-'}</TableCell>
    </TableRow>)}</TableBody>
  </PurchaseCalendarDetailTable>;
}

/**
 * 선택한 품목의 재고 상태(현재고·창고별 재고·최근 입고/출고·미입고 발주). 일정 상세와 따로 조회하며,
 * 실패는 이 영역 안에서만 표시하고 이 영역만 다시 시도한다. 읽기 전용(StockLedgerService 호출 없음).
 */
export function PurchaseCalendarStockSection({ materialId, unit, onSettled }: { materialId: number; unit?: string | null; onSettled?: (materialId: number) => void }) {
  const [stock, setStock] = useState<PurchaseCalendarItemStock | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    const id = ++requestId.current;
    const controller = new AbortController();
    setError('');
    fetchItemStock(materialId, controller.signal)
      .then((result) => { if (id === requestId.current) { setStock(result); onSettled?.(materialId); } })
      .catch((cause: unknown) => {
        if (id !== requestId.current || controller.signal.aborted) return;
        setError(cause instanceof Error && cause.message ? cause.message : '재고 상태를 불러오지 못했습니다.');
        onSettled?.(materialId);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 재조회 트리거는 materialId·attempt뿐이고 onSettled는 부모 setter라 제외한다
  }, [materialId, attempt]);

  if (!stock && !error && attempt === 0) return null;

  return <Box component="section" aria-label="재고 현황" sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, bgcolor: 'background.paper', minWidth: 0 }}>
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1.5 }}>
      <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>재고 현황</Typography>
      <Typography variant="caption" color="text.secondary">창고별 재고</Typography>
    </Box>
    {error ? <Box sx={{ px: 2, pb: 1.5 }}><Alert severity="error" action={<Button color="inherit" size="small" onClick={() => setAttempt((value) => value + 1)}>다시 시도</Button>}>{error}</Alert></Box> : null}
    {stock ? <>
      <Box sx={{ borderTop: '1px solid', borderColor: 'divider', px: 2, py: 1.5 }}>
        <Typography variant="caption" color="text.secondary" component="div">현재고 합계</Typography>
        <Typography component="div" sx={{ display: 'flex', alignItems: 'baseline', gap: 0.5 }}>
          <Typography component="span" sx={{ fontSize: 22, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{formatQty(stock.onhandQty)}</Typography>
          {unit ? <Typography component="span" variant="body2" color="text.secondary">{unit}</Typography> : null}
        </Typography>
      </Box>
      <Box sx={{ borderTop: '1px solid', borderColor: 'divider', px: 2, py: 1 }}>
        {stock.warehouses.length === 0 ? <Typography variant="body2" color="text.secondary" sx={{ py: 0.5 }}>보유 재고가 없습니다.</Typography>
          : <Box component="ul" aria-label="창고별 현재고" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {stock.warehouses.map((warehouse, index) => <Box component="li" key={`${warehouse.warehouseName}-${index}`}
              sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, py: 0.75 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                <Box component="span" aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'primary.main', flexShrink: 0 }} />
                <Typography component="span" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{warehouse.warehouseName}</Typography>
              </Box>
              <Typography component="span" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{formatQty(warehouse.stockQty)}</Typography>
            </Box>)}
          </Box>}
      </Box>
      <Box sx={{ borderTop: '1px solid', borderColor: 'divider', p: 2, display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0 }}>
      <Movements label="최근 입고" rows={stock.recentReceipts} emptyText="입고 내역이 없습니다." />
      <Movements label="최근 출고" rows={stock.recentOutbound} emptyText="출고 내역이 없습니다." />
      <Box sx={{ minWidth: 0 }}>
        {stock.incoming.length === 0 ? <><Typography component="h4" variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>미입고 발주</Typography><Typography variant="body2" color="text.secondary">미입고 발주가 없습니다.</Typography></>
          : <PurchaseCalendarDetailTable title="미입고 발주" count={stock.incoming.length} label="미입고 발주" minWidth={420}>
            <TableHead><TableRow><TableCell>발주번호</TableCell><TableCell>납기</TableCell><TableCell align="right">발주</TableCell><TableCell align="right">입고</TableCell><TableCell align="right">잔량</TableCell></TableRow></TableHead>
            <TableBody>{stock.incoming.map((order, index) => <TableRow key={`${order.orderNo}-${index}`}>
              <TableCell>{order.orderNo}</TableCell><TableCell>{order.deliveryDt}</TableCell>
              <TableCell align="right">{formatQty(order.orderQty)}</TableCell><TableCell align="right">{formatQty(order.receivedQty)}</TableCell>
              <TableCell align="right">{formatQty(order.remainingQty)}</TableCell>
            </TableRow>)}</TableBody>
          </PurchaseCalendarDetailTable>}
      </Box>
      </Box>
    </> : null}
  </Box>;
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-stock-section.test.tsx`
Expected: PASS (2 tests)

- [ ] **Step 5: 커밋**

```bash
git add frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarStockSection.tsx frontend/tests/purchase-calendar-stock-section.test.tsx
git commit -m "feat(materials-calendar): add item stock sub-panel"
```

---

### Task 15: 프론트 — 상세 패널(진행바 + 연결문서 목록 + 댓글/이력 대상 전환)

**Files:**
- Create: `frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailPanel.tsx`
- Test: `frontend/tests/purchase-calendar-detail-panel.test.tsx`

**Interfaces:**
- Consumes: `fetchOrderLineDetail`(Task 6), `progress`/`stageView`(Task 7), `resolveDefaultCommentTarget`/`canReadCommentTarget`(Task 7), `PurchaseCalendarDetailSummary`(Task 13), `PurchaseCalendarDetailTable`(Task 13), `PurchaseCalendarStockSection`(Task 14).
- Produces: `PurchaseCalendarDetailPanel({selected, tree, onDetailSettled?, onStockSettled?, onCommentTargetChange?})`. **중요:** `onCommentTargetChange`는 현재 활성화된 댓글·이력 대상이 바뀔 때마다(초기 기본값 계산 포함) 호출된다 — Task 16(Page)이 이 콜백으로 `OwnerCommentsSection`/`ChangeHistoryDialog`의 `ownerType`/`docType`/`docId`를 결정한다(DetailPanel 자신은 댓글·이력 UI를 렌더링하지 않는다 — 연결문서 목록과 그 안의 "대상으로 보기" 라디오만 렌더링한다).

- [ ] **Step 1: 실패하는 테스트 작성**

```tsx
// frontend/tests/purchase-calendar-detail-panel.test.tsx
import { render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PurchaseCalendarDetailPanel } from '../src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailPanel';
import * as service from '../src/pages/materials/purchase-calendar/services/purchaseCalendar.service';
import type { PurchaseCalendarEvent } from '../src/pages/materials/purchase-calendar/types/purchaseCalendar.types';
import type { MenuTreeNode } from '../src/shared/types/dashboard';

afterEach(() => { vi.restoreAllMocks(); });

function event(overrides: Partial<PurchaseCalendarEvent>): PurchaseCalendarEvent {
  return {
    purchaseOrderId: 1, purchaseOrderDetailId: 1, orderNo: 'PO-1', orderDt: '2026-12-01', eventDate: '2026-12-10',
    supplierId: 1, supplierName: '거래처A', ordererName: null, materialId: 9, materialCode: 'M1', materialName: '품목A',
    materialSpec: null, unit: 'EA', orderQty: 100, onhandQty: 0, inspectAt: 'N', arrivedQty: 100,
    inspectPassQty: 0, inspectFailQty: 0, receivedQty: 50, receiptCount: 1, closedCount: 0, remainQty: 0,
    arrivalStatus: 'DONE', inspectionStatus: 'DONE', receiptStatus: 'PARTIAL', closingStatus: 'NONE',
    late: false, remark: null, ...overrides,
  };
}

const fullReadTree: MenuTreeNode[] = [
  { id: 'a', label: '발주현황', path: '/materials/order/order-status', permissions: { read: true } } as MenuTreeNode,
  { id: 'b', label: '가입고현황', path: '/materials/arrival/arrival-status', permissions: { read: true } } as MenuTreeNode,
  { id: 'c', label: '수입검사현황', path: '/quality/inspect/inspect-status', permissions: { read: true } } as MenuTreeNode,
  { id: 'd', label: '입고현황', path: '/materials/receipt/receipt-status', permissions: { read: true } } as MenuTreeNode,
];

function stubFetchItemStock() {
  vi.spyOn(service, 'fetchItemStock').mockResolvedValue({ materialId: 9, onhandQty: 0, warehouses: [], recentReceipts: [], recentOutbound: [], incoming: [] });
}

describe('PurchaseCalendarDetailPanel', () => {
  it('연결된 가입고·검사·입고를 표로 보여준다', async () => {
    stubFetchItemStock();
    vi.spyOn(service, 'fetchOrderLineDetail').mockResolvedValue({
      event: event({}),
      author: { createdByName: '박전기', createdAt: '2026-12-01 10:00' },
      linkedArrivals: [{ purchaseArrivalId: 5, purchaseArrivalDetailId: 1, arrivalNo: 'A-1', arrivalDt: '2026-12-05', arrivalQty: 100, inspectAt: 'N' }],
      linkedInspections: [],
      linkedReceipts: [{ purchaseReceiptId: 10, purchaseReceiptDetailId: 1, receiptNo: 'R-1', receiptDt: '2026-12-10', receiptQty: 50, closingMonth: null }],
    });

    render(<PurchaseCalendarDetailPanel selected={event({})} tree={fullReadTree} />);

    await waitFor(() => expect(screen.getByText('A-1')).toBeInTheDocument());
    expect(screen.getByText('R-1')).toBeInTheDocument();
    expect(screen.getByText('연결된 수입검사가 없습니다.')).toBeInTheDocument();
  });

  it('기본 댓글·이력 대상은 가장 진행된 문서(입고)이고, 가입고 행을 고르면 대상이 바뀐다', async () => {
    stubFetchItemStock();
    vi.spyOn(service, 'fetchOrderLineDetail').mockResolvedValue({
      event: event({}),
      author: null,
      linkedArrivals: [{ purchaseArrivalId: 5, purchaseArrivalDetailId: 1, arrivalNo: 'A-1', arrivalDt: '2026-12-05', arrivalQty: 100, inspectAt: 'N' }],
      linkedInspections: [],
      linkedReceipts: [{ purchaseReceiptId: 10, purchaseReceiptDetailId: 1, receiptNo: 'R-1', receiptDt: '2026-12-10', receiptQty: 50, closingMonth: null }],
    });
    const onCommentTargetChange = vi.fn();

    render(<PurchaseCalendarDetailPanel selected={event({})} tree={fullReadTree} onCommentTargetChange={onCommentTargetChange} />);

    await waitFor(() => expect(onCommentTargetChange).toHaveBeenCalledWith({ docType: 'PURCHASE_RECEIPT', docId: 10 }));

    const arrivalRow = screen.getByText('A-1').closest('tr') as HTMLElement;
    within(arrivalRow).getByRole('radio', { name: /대상으로 보기/ }).click();

    await waitFor(() => expect(onCommentTargetChange).toHaveBeenLastCalledWith({ docType: 'PURCHASE_ARRIVAL', docId: 5 }));
  });

  it('STEP 진행 현황 박스를 보여준다', async () => {
    stubFetchItemStock();
    vi.spyOn(service, 'fetchOrderLineDetail').mockResolvedValue({ event: event({}), author: null, linkedArrivals: [], linkedInspections: [], linkedReceipts: [] });

    render(<PurchaseCalendarDetailPanel selected={event({})} tree={fullReadTree} />);

    expect(await screen.findByTestId('stage-count')).toHaveTextContent('STEP');
  });

  it('읽기 전용이라 저장·수정·삭제 버튼이 없다', async () => {
    stubFetchItemStock();
    vi.spyOn(service, 'fetchOrderLineDetail').mockResolvedValue({ event: event({}), author: null, linkedArrivals: [], linkedInspections: [], linkedReceipts: [] });

    render(<PurchaseCalendarDetailPanel selected={event({})} tree={fullReadTree} />);
    await waitFor(() => expect(screen.getByTestId('stage-count')).toBeInTheDocument());

    expect(screen.queryByRole('button', { name: /저장|수정|삭제|댓글 작성/ })).toBeNull();
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-detail-panel.test.tsx`
Expected: FAIL (모듈 없음)

- [ ] **Step 3: 구현 작성**

```tsx
// frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailPanel.tsx
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import {
  canReadCommentTarget, resolveDefaultCommentTarget, type PurchaseCalendarCommentTarget, type PurchaseCalendarDocType,
} from '../data/purchaseCalendarComments';
import { formatQty } from '../data/purchaseCalendarView';
import { progress, stageView, type StageDisplay } from '../data/purchaseCalendarStages';
import { fetchOrderLineDetail } from '../services/purchaseCalendar.service';
import { PurchaseCalendarDetailSummary } from './PurchaseCalendarDetailSummary';
import { PurchaseCalendarDetailTable } from './PurchaseCalendarDetailTable';
import { PurchaseCalendarStockSection } from './PurchaseCalendarStockSection';
import type { MenuTreeNode } from '../../../../shared/types/dashboard';
import type { PurchaseCalendarAuthor, PurchaseCalendarEvent, PurchaseCalendarOrderLineDetail } from '../types/purchaseCalendar.types';

const DISPLAY_WORD: Record<StageDisplay, string> = { done: '완료', active: '진행 중', wait: '대기' };

function Stages({ event }: { event: PurchaseCalendarEvent }) {
  const steps = progress(event);
  const { current, display, doneCount } = stageView(steps);
  return <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, bgcolor: 'background.paper', px: 2, py: 1.5 }}>
    <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', mb: 1.5 }}>
      <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>발주 ~ 마감 진행 현황</Typography>
      <Typography variant="caption" color="text.secondary" data-testid="stage-count">{`STEP ${doneCount} / ${steps.length}`}</Typography>
    </Box>
    <Box component="ol" role="list" aria-label="진행 단계" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', alignItems: 'flex-start' }}>
      {steps.map((step, index) => {
        const state = display[index];
        const label = step.displayOverride ?? DISPLAY_WORD[state];
        const color = state === 'wait' ? 'text.disabled' : 'primary.main';
        return <Box component="li" key={step.label} data-state={step.state} data-display={state} aria-current={index === current ? 'step' : undefined}
          sx={{ display: 'flex', alignItems: 'flex-start', flex: index === steps.length - 1 ? '0 0 auto' : '1 1 0', minWidth: 0 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5, width: 64, flexShrink: 0 }}>
            <Box sx={{ width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700,
              bgcolor: state === 'done' ? 'primary.main' : state === 'active' ? 'background.paper' : 'action.hover',
              color: state === 'done' ? 'primary.contrastText' : color,
              border: '2px solid', borderColor: state === 'wait' ? 'transparent' : 'primary.main' }}>
              {state === 'done' ? '✓' : index + 1}
            </Box>
            <Typography component="span" variant="body2" sx={{ fontWeight: state === 'wait' ? 500 : 700, color: state === 'wait' ? 'text.disabled' : 'text.primary', textAlign: 'center', whiteSpace: 'nowrap' }}>{step.label}</Typography>
            <Typography component="span" variant="caption" data-testid="stage-status"
              sx={{ px: 1, borderRadius: 10, fontWeight: 600, lineHeight: '18px',
                bgcolor: state === 'done' ? 'rgba(46,125,50,0.14)' : state === 'active' ? 'rgba(25,118,210,0.14)' : 'transparent',
                color: state === 'done' ? 'success.dark' : state === 'active' ? 'primary.dark' : 'text.disabled' }}>{label}</Typography>
          </Box>
          {index < steps.length - 1
            ? <Box data-testid="stage-arrow" sx={{ flex: 1, minWidth: 8, height: 2, mt: '15px', bgcolor: state === 'done' ? 'primary.main' : 'divider' }} />
            : null}
        </Box>;
      })}
    </Box>
  </Box>;
}

type Loaded = { key: number; detail: PurchaseCalendarOrderLineDetail; author: PurchaseCalendarAuthor | null };

function targetEquals(a: PurchaseCalendarCommentTarget | null, b: PurchaseCalendarCommentTarget | null) {
  return a?.docType === b?.docType && a?.docId === b?.docId;
}

/** 선택한 발주 라인의 상세(조회 전용). 연결된 가입고·검사·입고를 표로 보여주고, 행을 고르면 댓글·이력 대상이 바뀐다. */
export function PurchaseCalendarDetailPanel({ selected, tree, onDetailSettled, onStockSettled, onCommentTargetChange }: {
  selected: PurchaseCalendarEvent;
  tree: MenuTreeNode[];
  onDetailSettled?: (key: number, author: PurchaseCalendarAuthor | null) => void;
  onStockSettled?: (materialId: number) => void;
  onCommentTargetChange?: (target: PurchaseCalendarCommentTarget | null) => void;
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [manualTarget, setManualTarget] = useState<PurchaseCalendarCommentTarget | null>(null);
  const requestId = useRef(0);
  const key = selected.purchaseOrderDetailId;
  const reportedTarget = useRef<PurchaseCalendarCommentTarget | null>(null);

  useEffect(() => {
    const id = ++requestId.current;
    const controller = new AbortController();
    setError('');
    setManualTarget(null);
    fetchOrderLineDetail(selected.purchaseOrderDetailId, controller.signal)
      .then((detail) => { if (id === requestId.current) { setLoaded({ key, detail, author: detail.author ?? null }); onDetailSettled?.(key, detail.author ?? null); } })
      .catch((cause: unknown) => {
        if (id !== requestId.current || controller.signal.aborted) return;
        setError(cause instanceof Error && cause.message ? cause.message : '상세 정보를 불러오지 못했습니다.');
        onDetailSettled?.(key, null);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- selected 객체가 아니라 식별자(key)·attempt만 기준으로 재조회한다
  }, [key, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const ready = loaded && loaded.key === key ? loaded : null;

  const defaultTarget = ready ? resolveDefaultCommentTarget(ready.detail, tree) : null;
  const effectiveTarget = manualTarget ?? defaultTarget;

  useEffect(() => {
    if (!targetEquals(reportedTarget.current, effectiveTarget)) {
      reportedTarget.current = effectiveTarget;
      onCommentTargetChange?.(effectiveTarget);
    }
  }, [effectiveTarget, onCommentTargetChange]);

  const isSelected = (docType: PurchaseCalendarDocType, docId: number) => effectiveTarget?.docType === docType && effectiveTarget?.docId === docId;
  const radio = (docType: PurchaseCalendarDocType, docId: number, label: string) => {
    const permitted = canReadCommentTarget(docType, tree);
    return <input type="radio" aria-label={`${label} 대상으로 보기`} checked={isSelected(docType, docId)} disabled={!permitted}
      onChange={() => setManualTarget({ docType, docId })} />;
  };

  return <Box data-testid="purchase-calendar-detail" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0 }}>
    <PurchaseCalendarDetailSummary selected={selected} />

    <Stages event={selected} />

    {error ? <Alert severity="error" action={<Button color="inherit" size="small" onClick={retry}>다시 시도</Button>}>{error}</Alert> : null}

    {ready ? (ready.detail.linkedArrivals.length === 0
      ? <Alert severity="warning" icon={false}>연결된 가입고가 없습니다.</Alert>
      : <PurchaseCalendarDetailTable title="연결된 가입고" count={ready.detail.linkedArrivals.length} label="연결된 가입고" minWidth={420}>
        <TableHead><TableRow><TableCell align="center">선택</TableCell><TableCell align="center">No</TableCell><TableCell>가입고번호</TableCell><TableCell>가입고일</TableCell><TableCell align="right">가입고수량</TableCell></TableRow></TableHead>
        <TableBody>{ready.detail.linkedArrivals.map((row, index) => <TableRow key={row.purchaseArrivalDetailId}>
          <TableCell align="center">{radio('PURCHASE_ARRIVAL', row.purchaseArrivalId, row.arrivalNo)}</TableCell>
          <TableCell align="center">{index + 1}</TableCell><TableCell>{row.arrivalNo}</TableCell><TableCell>{row.arrivalDt}</TableCell>
          <TableCell align="right">{formatQty(row.arrivalQty)}</TableCell>
        </TableRow>)}</TableBody>
      </PurchaseCalendarDetailTable>) : null}

    {ready ? (ready.detail.linkedInspections.length === 0
      ? <Alert severity="warning" icon={false}>연결된 수입검사가 없습니다.</Alert>
      : <PurchaseCalendarDetailTable title="연결된 수입검사" count={ready.detail.linkedInspections.length} label="연결된 수입검사" minWidth={460}>
        <TableHead><TableRow><TableCell align="center">선택</TableCell><TableCell align="center">No</TableCell><TableCell>검사번호</TableCell><TableCell>검사일</TableCell><TableCell align="right">합격</TableCell><TableCell align="right">불합격</TableCell></TableRow></TableHead>
        <TableBody>{ready.detail.linkedInspections.map((row, index) => <TableRow key={row.qualityInspectionDetailId}>
          <TableCell align="center">{radio('QUALITY_INSPECTION', row.qualityInspectionId, row.inspectionNo)}</TableCell>
          <TableCell align="center">{index + 1}</TableCell><TableCell>{row.inspectionNo}</TableCell><TableCell>{row.inspectionDt}</TableCell>
          <TableCell align="right">{formatQty(row.passQty)}</TableCell><TableCell align="right">{formatQty(row.failQty)}</TableCell>
        </TableRow>)}</TableBody>
      </PurchaseCalendarDetailTable>) : null}

    {ready ? (ready.detail.linkedReceipts.length === 0
      ? <Alert severity="warning" icon={false}>연결된 입고가 없습니다.</Alert>
      : <PurchaseCalendarDetailTable title="연결된 입고" count={ready.detail.linkedReceipts.length} label="연결된 입고" minWidth={460}>
        <TableHead><TableRow><TableCell align="center">선택</TableCell><TableCell align="center">No</TableCell><TableCell>입고번호</TableCell><TableCell>입고일</TableCell><TableCell align="right">입고수량</TableCell><TableCell>마감</TableCell></TableRow></TableHead>
        <TableBody>{ready.detail.linkedReceipts.map((row, index) => <TableRow key={row.purchaseReceiptDetailId}>
          <TableCell align="center">{radio('PURCHASE_RECEIPT', row.purchaseReceiptId, row.receiptNo)}</TableCell>
          <TableCell align="center">{index + 1}</TableCell><TableCell>{row.receiptNo}</TableCell><TableCell>{row.receiptDt}</TableCell>
          <TableCell align="right">{formatQty(row.receiptQty)}</TableCell><TableCell>{row.closingMonth ?? '-'}</TableCell>
        </TableRow>)}</TableBody>
      </PurchaseCalendarDetailTable>) : null}

    <PurchaseCalendarStockSection key={selected.materialId} materialId={selected.materialId} unit={selected.unit} onSettled={onStockSettled} />
  </Box>;
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-detail-panel.test.tsx`
Expected: PASS (4 tests)

- [ ] **Step 5: 커밋**

```bash
git add frontend/src/pages/materials/purchase-calendar/components/PurchaseCalendarDetailPanel.tsx frontend/tests/purchase-calendar-detail-panel.test.tsx
git commit -m "feat(materials-calendar): add detail panel with linked-doc comment target switch"
```

---

### Task 16: 프론트 — 페이지 조립 + 대시보드 라우팅 연결

**Files:**
- Create: `frontend/src/pages/materials/purchase-calendar/PurchaseCalendarPage.tsx`
- Modify: `frontend/src/pages/dashboard/components/dashboardPages.ts` (lazy import 1줄 추가)
- Modify: `frontend/src/pages/dashboard/components/DashboardContent.tsx` (import 1줄 + 분기 1개 추가)
- Modify: `frontend/src/pages/dashboard/services/dashboardData.ts` (`pageContentMap`에 `'purchase-calendar'` 키 추가)
- Test: `frontend/tests/purchase-calendar-page.test.tsx`
- Test: `frontend/tests/purchase-calendar-routing.test.tsx`

**Interfaces:**
- Consumes: Task 6~15 전체 산출물.
- Produces: `PurchaseCalendarPage(props: PurchaseCalendarPageProps)` — 메뉴 `menu_url='/materials/purchase-calendar'`가 `pageKey='purchase-calendar'`로 파생되면 이 페이지가 렌더링된다.

- [ ] **Step 1: 실패하는 페이지 테스트 작성** (영업 `sales-calendar-page.test.tsx`의 `PageSearchArea` 모킹 패턴을 그대로 가져온다)

```tsx
// frontend/tests/purchase-calendar-page.test.tsx
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/shared/components/PageSearchArea', () => ({
  PageSearchArea: (props: { searchField?: React.ReactNode; onDefaultSearch?: () => void }) => (
    <div>
      {props.searchField}
      <button onClick={() => props.onDefaultSearch?.()}>빠른 검색</button>
    </div>
  ),
}));

import { PurchaseCalendarPage } from '../src/pages/materials/purchase-calendar/PurchaseCalendarPage';
import * as service from '../src/pages/materials/purchase-calendar/services/purchaseCalendar.service';

afterEach(() => { vi.restoreAllMocks(); });

const baseProps = {
  selectedModule: { id: 'materials', tree: [] } as never,
  currentMenuName: '구매 종합캘린더',
  content: { description: '설명' } as never,
  breadcrumbItems: ['구매자재관리', '구매 종합캘린더'],
};

describe('PurchaseCalendarPage', () => {
  it('요약카드와 탭 3개(달력/구매처별/품목별)를 보여준다', async () => {
    vi.spyOn(service, 'fetchPurchaseCalendarEvents').mockResolvedValue({
      events: [], summary: { totalOrders: 0, receivedCount: 0, inspectWaitingCount: 0, lateCount: 0, closingWaitingCount: 0 },
    });

    render(<PurchaseCalendarPage {...baseProps} />);

    await waitFor(() => expect(screen.getByTestId('purchase-calendar-card-total')).toBeInTheDocument());
    expect(screen.getByRole('tab', { name: '달력' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '구매처별 타임라인' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '품목별 타임라인' })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: 실패하는 라우팅 테스트 작성** (영업 `sales-calendar-routing.test.tsx`와 같은 수준의 스모크 테스트: `dashboardPages`/`dashboardData`에 항목이 생겼는지만 확인)

```tsx
// frontend/tests/purchase-calendar-routing.test.tsx
import { describe, expect, it } from 'vitest';
import { pageContentMap } from '../src/pages/dashboard/services/dashboardData';

describe('구매 종합캘린더 대시보드 라우팅', () => {
  it('pageContentMap에 purchase-calendar 키가 있고 calendar(영업) 키와 다른 제목을 쓴다', () => {
    expect(pageContentMap['purchase-calendar']).toBeDefined();
    expect(pageContentMap['purchase-calendar'].title).toBe('구매 종합캘린더');
    expect(pageContentMap['purchase-calendar'].title).not.toBe(pageContentMap.calendar?.title);
  });
});
```

- [ ] **Step 3: 테스트 실패 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-page.test.tsx tests/purchase-calendar-routing.test.tsx`
Expected: FAIL (모듈/키 없음)

- [ ] **Step 4: `PurchaseCalendarPage.tsx` 구현**

```tsx
// frontend/src/pages/materials/purchase-calendar/PurchaseCalendarPage.tsx
import { useEffect, useMemo, useRef, useState } from 'react';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import { Box, IconButton, Menu, MenuItem, Stack, Tab, Tabs, TextField } from '@mui/material';
import { ChangeHistoryPanel } from '../../../shared/components/change-history/ChangeHistoryPanel';
import { CommonDialog } from '../../../shared/components/CommonDialog';
import { PageHeader } from '../../../shared/components/PageHeader';
import { PageLoadBoundary } from '../../../shared/components/PageLoadBoundary';
import { PageMessageArea } from '../../../shared/components/PageMessageArea';
import { PageMessageSlot } from '../../../shared/components/PageMessageSlot';
import { PageSearchArea } from '../../../shared/components/PageSearchArea';
import { OwnerCommentsSection } from '../../../shared/components/feed/OwnerCommentsSection';
import { PostDetailPanel } from '../../../shared/components/feed/PostDetailPanel';
import { PageAreaOverlay } from '../../../shared/components/view-mode/PageAreaOverlay';
import type { PageSearchFieldValue } from '../../../shared/components/page-search/searchFields';
import { PurchaseCalendarCalendarView } from './components/PurchaseCalendarCalendarView';
import { PurchaseCalendarItemTimelineView } from './components/PurchaseCalendarItemTimelineView';
import { PurchaseCalendarSupplierTimelineView } from './components/PurchaseCalendarSupplierTimelineView';
import { PurchaseCalendarDetailHeader } from './components/PurchaseCalendarDetailHeader';
import { PurchaseCalendarDetailPanel } from './components/PurchaseCalendarDetailPanel';
import { PurchaseCalendarSummaryCards } from './components/PurchaseCalendarSummaryCards';
import type { PurchaseCalendarCommentTarget } from './data/purchaseCalendarComments';
import { filtersToSearchValues, PURCHASE_CALENDAR_SEARCH_FIELDS, searchValuesToFilters } from './data/purchaseCalendarSearch';
import { usePurchaseCalendarData } from './hooks/usePurchaseCalendarData';
import { focusDateOf } from './services/purchaseCalendar.service';
import type { PurchaseCalendarAuthor, PurchaseCalendarEvent, PurchaseCalendarPageProps, PurchaseCalendarView } from './types/purchaseCalendar.types';
import type { MenuTreeNode } from '../../../shared/types/dashboard';

/** 구매 종합캘린더(조회 전용). 달력·타임라인은 같은 검색 조건·같은 서버 응답을 공유한다. */
export function PurchaseCalendarPage({ selectedModule, currentMenuName, content, breadcrumbItems }: PurchaseCalendarPageProps) {
  const data = usePurchaseCalendarData();
  const [detailValues, setDetailValues] = useState<Record<string, PageSearchFieldValue>>(() => filtersToSearchValues(data.filters));
  const [keyword, setKeyword] = useState(data.filters.keyword);
  const calendarFocus = useRef({ date: focusDateOf(data.filters.startDate, data.filters.endDate), viewType: 'dayGridMonth' });
  const runSearch = (next: Parameters<typeof data.search>[0]) => {
    calendarFocus.current = { ...calendarFocus.current, date: focusDateOf(next.startDate, next.endDate) };
    return data.search(next);
  };
  useEffect(() => {
    setDetailValues((values) => ({ ...values, period: { from: data.filters.startDate, to: data.filters.endDate } }));
  }, [data.filters.startDate, data.filters.endDate]);
  const appliedValues = useMemo(() => filtersToSearchValues(data.filters), [data.filters]);

  const moveRange = (startDate: string, endDate: string) => {
    const next = { ...data.filters, startDate, endDate, keyword: keyword.trim() };
    void data.search(next);
  };

  const closeDetail = () => data.select(null);

  const body = <Box data-testid="purchase-calendar-body" data-view={data.view} sx={{ flex: '0 0 auto', minHeight: 320, minWidth: 0 }}>
    {data.view === 'calendar'
      ? <PurchaseCalendarCalendarView events={data.events} rangeStart={data.filters.startDate} rangeEnd={data.filters.endDate}
        initialDate={calendarFocus.current.date} initialViewType={calendarFocus.current.viewType}
        onViewChange={(viewType, date) => { calendarFocus.current = { date, viewType }; }}
        onSelect={data.select} onRangeChange={moveRange} />
      : data.view === 'supplier-timeline'
        ? <PurchaseCalendarSupplierTimelineView events={data.events} startDate={data.filters.startDate} endDate={data.filters.endDate} onSelect={data.select} />
        : <PurchaseCalendarItemTimelineView events={data.events} startDate={data.filters.startDate} endDate={data.filters.endDate} onSelect={data.select} />}
  </Box>;

  return <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
    <PageHeader breadcrumbItems={breadcrumbItems.length ? breadcrumbItems : [currentMenuName]} description={content.description} />
    <PageLoadBoundary {...data.initialLoad} label="구매 종합캘린더" onRetry={() => void data.reload()}>
      <PageSearchArea detailFields={PURCHASE_CALENDAR_SEARCH_FIELDS} detailValues={detailValues} appliedDetailValues={appliedValues}
        onDetailValuesChange={setDetailValues} detailLoading={data.loading}
        onDetailSearch={(values) => { setDetailValues(values); void runSearch({ ...searchValuesToFilters(values), keyword: keyword.trim() }); }}
        onDetailReset={() => { setKeyword(''); const next = data.reset(); calendarFocus.current = { ...calendarFocus.current, date: focusDateOf(next.startDate, next.endDate) }; setDetailValues(filtersToSearchValues(next)); }}
        onDefaultSearch={() => void runSearch({ ...searchValuesToFilters(detailValues), keyword: keyword.trim() })}
        searchField={<TextField size="small" margin="none" placeholder="구매처/품목/발주번호 검색"
          value={keyword} onChange={(event) => setKeyword(event.target.value)}
          slotProps={{ htmlInput: { 'aria-label': '구매 종합캘린더 빠른 검색' } }}
          sx={(theme) => ({ width: '100%', height: 40, '& .MuiOutlinedInput-root': {
            height: '100%', borderRadius: '0 4px 4px 0', backgroundColor: theme.palette.background.paper,
          } })} />} />
      <Box data-testid="purchase-calendar-content" sx={{ px: 2, pt: 2, pb: 2, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0, flex: 1, overflow: 'auto', '& > *': { flexShrink: 0 } }}>
        <PageMessageSlot>
          {data.error ? <PageMessageArea message={data.error} onClose={() => data.setError('')} horizontalPadding="none" /> : null}
        </PageMessageSlot>
        <PurchaseCalendarSummaryCards summary={data.summary} />
        <Box data-testid="purchase-calendar-main-card" sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper', px: 2, pt: 0.5, pb: 2, minWidth: 0 }}>
        <Tabs sx={{ mb: 2 }} value={data.view} onChange={(_, next: PurchaseCalendarView) => data.setView(next)} aria-label="보기 방식">
          <Tab value="calendar" label="달력" />
          <Tab value="supplier-timeline" label="구매처별 타임라인" />
          <Tab value="item-timeline" label="품목별 타임라인" />
        </Tabs>
        {body}
        </Box>
      </Box>
    </PageLoadBoundary>
    {data.selected ? <PurchaseCalendarDetailOverlay key={data.selected.purchaseOrderDetailId} selected={data.selected} tree={selectedModule.tree} onClose={closeDetail} /> : null}
  </Box>;
}

/**
 * 우측 상세 오버레이. 본문·재고·댓글 조회가 모두 끝날 때까지 스피너 1개만 보이고(자식은 마운트 유지), 끝나면 한 번에 보여 준다.
 * 댓글·이력 대상은 DetailPanel이 연결문서 목록에서 고른 값을 보고한다(기본값은 가장 진행된 문서).
 */
function PurchaseCalendarDetailOverlay({ selected, tree, onClose }: { selected: PurchaseCalendarEvent; tree: MenuTreeNode[]; onClose: () => void }) {
  const key = selected.purchaseOrderDetailId;
  const [detailKey, setDetailKey] = useState<number | null>(null);
  const [author, setAuthor] = useState<PurchaseCalendarAuthor | null>(null);
  const [stockId, setStockId] = useState<number | null>(null);
  const [commentTarget, setCommentTarget] = useState<PurchaseCalendarCommentTarget | null>(null);
  const [commentsId, setCommentsId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const commentsKey = commentTarget ? `${commentTarget.docType}:${commentTarget.docId}` : null;
  const loading = detailKey !== key || stockId !== selected.materialId || (commentsKey !== null && commentsId !== commentsKey);
  const subtitle = `발주번호: ${selected.orderNo}`;

  return <PageAreaOverlay onClose={onClose}>
    <PostDetailPanel bordered title="발주 상세" subtitle={subtitle} onClose={onClose}
      isLoading={loading} keepChildrenMountedWhileLoading loadingLabel="상세를 불러오는 중입니다.">
      <Stack spacing={2} sx={{ minWidth: 0 }}>
        <PurchaseCalendarDetailHeader selected={selected} author={author} actions={commentTarget ? <>
          <IconButton aria-label="상세 더보기" size="small" onClick={(e) => setMenuAnchor(e.currentTarget)}><MoreVertIcon fontSize="small" /></IconButton>
          <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
            <MenuItem onClick={() => { setMenuAnchor(null); setHistoryOpen(true); }}>이력보기</MenuItem>
          </Menu>
        </> : null} />
        <PurchaseCalendarDetailPanel selected={selected} tree={tree}
          onDetailSettled={(settledKey, settledAuthor) => { setAuthor(settledAuthor); setDetailKey(settledKey); }}
          onStockSettled={setStockId}
          onCommentTargetChange={setCommentTarget} />
        {commentTarget ? <OwnerCommentsSection ownerType={commentTarget.docType} ownerId={commentTarget.docId}
          onSettled={() => setCommentsId(`${commentTarget.docType}:${commentTarget.docId}`)} /> : null}
      </Stack>
    </PostDetailPanel>
    {commentTarget ? <CommonDialog open={historyOpen} onClose={() => setHistoryOpen(false)} title="변경 이력" description={subtitle} size="lg" fullScreenOnMobile>
      <ChangeHistoryPanel docType={commentTarget.docType} docId={commentTarget.docId} />
    </CommonDialog> : null}
  </PageAreaOverlay>;
}
```

**주의(구현자 확인 필요):** `OwnerCommentsSection`의 `ownerType` prop 타입(`CommonDocumentCommentOwnerType`)이 `'PURCHASE_ORDER' | 'PURCHASE_ARRIVAL' | 'QUALITY_INSPECTION' | 'PURCHASE_RECEIPT'`를 전부 포함하는지(이미 백엔드 `CommentOwner` enum에 4개 다 있음을 리서치로 확인했으니 프론트 타입도 포함돼 있을 가능성이 높다) `frontend/src/shared/services/commonContentApi.ts`를 열어 확인한다. `PageMessageArea`의 `salesSpacing` 같은 영업 전용 prop은 빼고 호출했다 — 실제 props 인터페이스를 열어 맞는 prop만 쓴다.

- [ ] **Step 5: 대시보드 라우팅 3개 파일 수정**

`frontend/src/pages/dashboard/components/dashboardPages.ts`에 한 줄 추가(기존 `SalesCalendarPage` 등록 줄 근처, 알파벳/모듈 순서를 따른다):
```ts
export const PurchaseCalendarPage = lazyPage(() => import('../../materials/purchase-calendar/PurchaseCalendarPage'), 'PurchaseCalendarPage');
```

`frontend/src/pages/dashboard/components/DashboardContent.tsx`에 import 1줄 + 분기 1개 추가(기존 `if (selectedModule.id === 'sales' && currentPageKey === 'calendar')` 분기 바로 다음에):
```tsx
if (selectedModule.id === 'materials' && currentPageKey === 'purchase-calendar') {
  return <PurchaseCalendarPage selectedModule={selectedModule} currentMenuName={currentMenuName}
    content={content} breadcrumbItems={breadcrumbItems} selectedMenuPermissions={selectedMenuPermissions} />;
}
```

`frontend/src/pages/dashboard/services/dashboardData.ts`의 `pageContentMap`에 `calendar` 키 바로 아래 추가:
```ts
'purchase-calendar': {
  title: '구매 종합캘린더',
  description: '발주부터 가입고·검사·입고·매입마감까지 진행 상태를 달력·타임라인으로 조회합니다.',
  cards: [],
  items: [],
},
```

- [ ] **Step 6: 테스트 통과 확인**

Run: `scripts/test-frontend.sh tests/purchase-calendar-page.test.tsx tests/purchase-calendar-routing.test.tsx`
Expected: PASS

- [ ] **Step 7: 프론트 전체 재확인**

Run: `scripts/test-frontend.sh` (전체) 그리고 `scripts/build-frontend.sh --rules`
Expected: 전체 그린, `ci:rules` 통과(특히 UI-007/UI-008 — 상세 패널 공통 댓글·변경이력이 조건부로라도 존재하므로 예외 등록 없이 통과해야 한다. 실패하면 `docs/ci/ci-rules.md`의 UI-007/008 조건을 다시 확인한다).

- [ ] **Step 8: 커밋**

```bash
git add frontend/src/pages/materials/purchase-calendar/PurchaseCalendarPage.tsx frontend/src/pages/dashboard/components/dashboardPages.ts frontend/src/pages/dashboard/components/DashboardContent.tsx frontend/src/pages/dashboard/services/dashboardData.ts frontend/tests/purchase-calendar-page.test.tsx frontend/tests/purchase-calendar-routing.test.tsx
git commit -m "feat(materials-calendar): assemble purchase calendar page and wire dashboard routing"
```

---

### Task 17: DB — 메뉴 seed 스크립트 (작성만, 적용은 사용자)

**Files:**
- Create: `docs/database/20261218/20261218_001_seed_purchase_calendar_menu.sql`
- Create: `docs/database/20261218/20261218_001_seed_purchase_calendar_menu_rollback.sql`
- Create: `docs/database/20261218/20261218_001_change_purchase_calendar_menu.md`

**Interfaces:**
- 선행 조건: `tb_menu.menu_code = 'MATERIALS_ORDER_STATUS'`(발주현황, DB 조회로 `menu_id=53, module_id=5, parent_menu_id=52`를 2026-12-18에 확인함)가 존재해야 한다. 이 스크립트는 그 메뉴의 `tenant_id`/`module_id`/`icon_nm`/`use_at`와 역할별 권한을 그대로 복제한다(영업 `20261217_001_seed_sales_calendar_menu.sql`과 완전히 같은 패턴).

이 Task는 TDD 대상이 아니다(SQL은 실행해서 검증하는 것이지 단위 테스트 대상이 아니다). **중요: 이 스크립트는 작성만 하고 적용(`psql` 실행)은 하지 않는다 — 사용자가 직접 실행한다(README·기존 관행).**

- [ ] **Step 1: 메뉴 seed 스크립트 작성**

```sql
-- docs/database/20261218/20261218_001_seed_purchase_calendar_menu.sql
-- 20261218_001 구매 종합캘린더 메뉴 seed
-- 1) 구매자재관리(materials) 모듈 최상위(parent_menu_id NULL)에 "구매 종합캘린더"(PURCHASE_CALENDAR)를 추가한다.
--    URL /materials/purchase-calendar, sort_order -1.
--    URL 마지막 세그먼트(purchase-calendar)는 영업 종합캘린더(/sales/calendar -> pageKey=calendar)와
--    겹치지 않도록 일부러 다르게 잡았다(대시보드 pageContentMap 키 충돌 방지, 계획서 Global Constraints 참고).
-- 2) 권한은 발주현황(MATERIALS_ORDER_STATUS)의 역할·권한 행을 복제한다.
--    이 화면은 조회 전용이며 API도 로그인 사용자 기준이므로, 메뉴 노출은 READ 권한으로 결정된다.
-- 근거: docs/superpowers/specs/2026-12-18-purchase-calendar-design.md
-- 재실행해도 안전하다(이미 있는 행은 건너뜀). 화면 코드 반영 후 실행한다.
-- 선행 스크립트: 없음(기존 MATERIALS_ORDER_STATUS 메뉴가 있어야 한다)
-- 롤백: 20261218_001_seed_purchase_calendar_menu_rollback.sql
-- 적용: 중앙 DB 오너가 직접 실행한다(에이전트는 적용하지 않는다).
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.tb_menu WHERE menu_code = 'MATERIALS_ORDER_STATUS') THEN
        RAISE EXCEPTION '선행 메뉴 MATERIALS_ORDER_STATUS 가 없습니다.';
    END IF;
END
$preflight$;

INSERT INTO public.tb_menu (
    tenant_id, module_id, parent_menu_id, menu_code, menu_nm,
    menu_url, icon_nm, sort_order, use_at, menu_dc
)
SELECT s.tenant_id, s.module_id, NULL, 'PURCHASE_CALENDAR', '구매 종합캘린더',
       '/materials/purchase-calendar', s.icon_nm, -1, s.use_at,
       '발주부터 가입고·검사·입고·매입마감까지 진행 상태를 달력·타임라인으로 조회합니다.'
  FROM public.tb_menu s
 WHERE s.menu_code = 'MATERIALS_ORDER_STATUS'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

INSERT INTO public.tb_menu_permission (menu_id, permission_id)
SELECT n.menu_id, mp.permission_id
  FROM public.tb_menu n
  JOIN public.tb_menu s ON s.tenant_id = n.tenant_id AND s.menu_code = 'MATERIALS_ORDER_STATUS'
  JOIN public.tb_menu_permission mp ON mp.menu_id = s.menu_id
 WHERE n.menu_code = 'PURCHASE_CALENDAR'
ON CONFLICT (menu_id, permission_id) DO NOTHING;

INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
SELECT rp.role_id, n.menu_id, rp.permission_id
  FROM public.tb_menu n
  JOIN public.tb_menu s ON s.tenant_id = n.tenant_id AND s.menu_code = 'MATERIALS_ORDER_STATUS'
  JOIN public.tb_role_menu_permission rp ON rp.menu_id = s.menu_id
 WHERE n.menu_code = 'PURCHASE_CALENDAR'
ON CONFLICT DO NOTHING;

COMMIT;

-- 확인(읽기 전용)
-- SELECT tenant_id, menu_id, menu_code, menu_nm, menu_url, sort_order, parent_menu_id FROM tb_menu WHERE menu_code = 'PURCHASE_CALENDAR';
-- SELECT m.tenant_id, rmp.role_id, array_agg(rmp.permission_id ORDER BY rmp.permission_id) FROM tb_role_menu_permission rmp JOIN tb_menu m ON m.menu_id = rmp.menu_id WHERE m.menu_code = 'PURCHASE_CALENDAR' GROUP BY m.tenant_id, rmp.role_id ORDER BY 1, 2;
```

- [ ] **Step 2: 롤백 스크립트 작성**

```sql
-- docs/database/20261218/20261218_001_seed_purchase_calendar_menu_rollback.sql
-- 롤백: 20261218_001_seed_purchase_calendar_menu.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DELETE FROM public.tb_role_menu_permission
 WHERE menu_id IN (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'PURCHASE_CALENDAR');

DELETE FROM public.tb_menu_permission
 WHERE menu_id IN (SELECT menu_id FROM public.tb_menu WHERE menu_code = 'PURCHASE_CALENDAR');

DELETE FROM public.tb_menu WHERE menu_code = 'PURCHASE_CALENDAR';

COMMIT;
```

- [ ] **Step 3: 변경 이력 문서 작성**

```markdown
<!-- docs/database/20261218/20261218_001_change_purchase_calendar_menu.md -->
# 구매 종합캘린더 메뉴 seed 변경 이력

- 작성일: 2026-12-18
- 스크립트: [20261218_001_seed_purchase_calendar_menu.sql](20261218_001_seed_purchase_calendar_menu.sql)
- 롤백: [20261218_001_seed_purchase_calendar_menu_rollback.sql](20261218_001_seed_purchase_calendar_menu_rollback.sql)
- 근거: [2026-12-18-purchase-calendar-design.md](../../superpowers/specs/2026-12-18-purchase-calendar-design.md)

## 내용
- `tb_menu`에 `PURCHASE_CALENDAR`(구매 종합캘린더, `/materials/purchase-calendar`) 최상위 메뉴 추가.
- `tb_menu_permission`·`tb_role_menu_permission`은 `MATERIALS_ORDER_STATUS`(발주현황)의 행을 그대로 복제.

## 적용 상태
- **미적용.** 중앙 DB 오너가 직접 실행한다(에이전트는 실행하지 않음). 적용 전에는 메뉴가 보이지 않지만 화면 코드는 `/materials/purchase-calendar`로 직접 접근 가능하다.
```

- [ ] **Step 4: 사용자에게 적용 요청**

이 Step은 코드 작업이 아니라 커뮤니케이션이다: 구현자는 세 파일을 커밋한 뒤, 사용자에게 `20261218_001_seed_purchase_calendar_menu.sql` 실행을 요청하고(실행 순서: seed → 필요 시 rollback), 실행 후 Step 1 하단의 확인 SELECT 2개로 결과를 함께 검증한다. **스크립트를 대신 실행하지 않는다.**

- [ ] **Step 5: 커밋**

```bash
git add docs/database/20261218/
git commit -m "docs(materials-calendar): add purchase calendar menu seed script"
```

---

### Task 18: 통합 검증 + 결과 문서

**Files:**
- Create: `docs/result/20261218/purchase-calendar/20261218_001_구매종합캘린더_결과서.md`
- Create: `docs/result/20261218/purchase-calendar/screenshots/*.png` (가능한 범위까지)

이 Task는 코드 변경이 없다(검증과 기록만). **메뉴 seed(Task 17)가 아직 미적용 상태이므로 실제 운영/개발 DB 메뉴를 통한 접근은 안 될 수 있다 — 브라우저 확인은 URL 직접 접근(`/materials/purchase-calendar`로 해시/상태 주입이 안 되면, 로컬 개발 DB에 메뉴 seed를 먼저 적용해 달라고 사용자에게 요청한 뒤 진행)으로 한다.**

- [ ] **Step 1: 백엔드 전체 검증**

Run:
```bash
scripts/test-backend.sh
scripts/build-backend.sh
```
Expected: 둘 다 성공. 특히 Task 1~5에서 추가한 4개 테스트 클래스가 전체 테스트 목록에 포함돼 있는지 로그로 확인한다.

- [ ] **Step 2: 프론트 전체 검증**

Run:
```bash
scripts/test-frontend.sh
scripts/build-frontend.sh --rules
```
Expected: 전체 테스트 그린(Task 6~16에서 추가한 13개 테스트 파일 포함), 빌드 성공, `ci:rules` 통과(UI-007/008 포함, 예외 등록 없이).

- [ ] **Step 3: 실제 브라우저 확인 (375 / 768 / 1280 / 1920px)**

로컬 dev 서버(`npm run dev`, 포트 사용 중인지 먼저 확인 후 띄울 것)에서 로그인 후 `/materials/purchase-calendar`로 직접 이동해(메뉴 seed 미적용 시) 아래를 4개 폭 각각에서 확인하고 스크린샷을 남긴다:
- 요약카드 5개·탭 3개가 폭에 맞게 줄바꿈/스크롤되는지
- 달력에서 일정 클릭 → 우측 상세 오버레이가 열리고 5단계 진행바·정보카드가 보이는지
- 무검사 라인(테스트 데이터로 1건 이상 필요 — 없으면 백엔드 seed 스크립트나 기존 테스트 데이터에서 `inspect_at='N'`인 발주상세를 찾아 그 납기일로 조회 기간을 맞춘다)에서 검사 단계 칩이 "무검사"로 보이는지
- 연결된 가입고/검사/입고 표에서 라디오를 눌러 댓글·이력 대상이 바뀌는지(댓글 섹션 제목·이력보기 다이얼로그 내용이 바뀌는지)
- 구매처별/품목별 타임라인 가로 스크롤과 오늘 열 자동 스크롤
- 품목별 타임라인에서 칩을 눌렀을 때 상세의 재고 서브패널(현재고/창고별/최근 입출고/미입고 발주)이 보이는지
- 폭별 결과를 표로 결과서에 남긴다(문서 규칙: 1920/1280/768/375 전부 확인).

- [ ] **Step 4: 결과서 작성**

```markdown
<!-- docs/result/20261218/purchase-calendar/20261218_001_구매종합캘린더_결과서.md -->
# 구매 종합캘린더 결과서

- 작성일: (실제 검증일로 채운다)
- 지시서: [20261218_001_구매종합캘린더_작업지시서.md](../../../directions/20261218/20261218_001_구매종합캘린더_작업지시서.md)
- 계획서: [20261218_001_구매종합캘린더_계획서.md](../../../plan/20261218/20261218_001_구매종합캘린더_계획서.md)
- 설계: [2026-12-18-purchase-calendar-design.md](../../../superpowers/specs/2026-12-18-purchase-calendar-design.md)
- 구현계획: [2026-12-18-purchase-calendar.md](../../../superpowers/plans/2026-12-18-purchase-calendar.md)

## 완료 기준 대조
(지시서의 완료 기준 4개 항목을 하나씩 어떻게 검증했는지 표로 — 체크박스 아님, "검증 방법 + 결과"로 적는다)

## 테스트 결과
- 백엔드: `scripts/test-backend.sh` 전체 결과(통과 개수), `scripts/build-backend.sh`
- 프론트: `scripts/test-frontend.sh` 전체 결과, `scripts/build-frontend.sh --rules`

## 브라우저 확인 (375 / 768 / 1280 / 1920px)
(폭별 결과 표 + 스크린샷 링크)

## 메뉴 seed 적용 상태
- 미적용/적용 여부와 적용일(사용자가 실행한 뒤 갱신)

## 미해결·후속 과제
- (설계 문서 8장 리스크 중 실제로 부딪힌 것, 품목별 타임라인 재고 투영 미구현 등 — 있는 그대로 기록)
```

- [ ] **Step 5: 커밋**

```bash
git add docs/result/20261218/purchase-calendar/
git commit -m "docs(materials-calendar): add purchase calendar verification result"
```

이 Task를 끝으로 구매 종합캘린더 구현계획이 끝난다. Task 1~18을 순서대로(백엔드 1~5 → 프론트 6~16 → DB 17 → 검증 18) 실행한다.
