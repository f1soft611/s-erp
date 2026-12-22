# 발주현황 상세패널 수주현황 패턴 적용 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 발주현황(`PurchaseOrderStatusPage`) 상세패널이 수주현황(`SalesOrderStatusDetailPanel`) 상세패널과 같은 공통 패턴(작성자 메타, 진행상태 뱃지, 강조 요약박스, 제목카드 그룹핑, 품목 섹션제목+건수, 행별 진행상태 컬럼, 댓글 섹션)을 갖추게 한다. 구매요청/가입고/입고/출고현황과 품질 수입검사현황에 같은 패턴을 반복 적용하기 전에, 가장 데이터가 부족한 발주현황 하나를 끝까지 완성해 패턴을 검증한다.

**Architecture:** 작성자 메타데이터(`createdBy`/`createdByName`/`createdByProfileImage`/`createdAt`)는 `tb_purchase_order_hd.created_by`가 이미 저장하는 로그인코드를 영업(`EgovSalesOrderCreate_SQL_postgresql.xml`)과 동일한 `tb_login_account`→`tb_user` 조인으로 끌어온다(백엔드 1곳 수정). 진행상태 뱃지는 새 공통코드나 백엔드 변경 없이, 상세 조회에 이미 채워지는 `PurchaseOrderDetailItem.arrivedQty`/`orderQty`/`receiptCloseAt`로 프론트에서 계산한다(미입고/부분입고/입고완료/마감 4단계). 레이아웃은 `SalesOrderStatusDetailPanel.tsx`의 `InfoGroup`/`InfoItem` 헬퍼와 구조를 그대로 가져와 구매처/금액 중심으로 바꾼다. 헤더의 정상/취소 칩은 그대로 둔다(취소 여부는 별도 개념이며 기존 현황 화면들의 공통 규칙).

**Tech Stack:** Spring Boot + MyBatis(PostgreSQL) 백엔드, React + TypeScript + MUI 프론트엔드, JUnit5+AssertJ(SQL 텍스트 검증), Vitest+Testing Library.

**Spec:** 이 대화에서 사용자가 지정한 7가지 기준(수주현황 상세패널 스크린샷 비교) + 구매 현황 5개 패널 점검 결과(모두 아래 각주에 반영).

## Global Constraints

- 첨부파일 기능은 비교·구현 대상에서 제외한다(사용자 지시).
- 헤더의 "정상/취소" 칩은 유지한다. 새 "진행상태" 뱃지는 품목 행 단위로만 추가한다(발주 전체에 단일 진행상태를 부여할 근거 데이터가 없음).
- 백엔드 변경은 `selectOrder` 쿼리와 `PurchaseOrderVO`에 필드 4개를 추가하는 것뿐이다. 새 테이블·새 공통코드·마이그레이션 스크립트는 만들지 않는다.
- 기존 동작(조회/수정/입고대기마감/출력/이력보기/링크복사)은 바꾸지 않는다. `loading`/`error` prop 계약도 그대로 둔다.
- 프론트 테스트는 `frontend/tests/purchase-order-status.test.tsx`(기존 913줄)를 그대로 쓰고, 기존 통과 테스트가 깨지지 않게 고정된 텍스트(`발주 요약` aria-label 등)는 같이 갱신한다.

---

### Task 1: 백엔드 — `selectOrder`에 작성자 메타데이터 추가

**Files:**
- Modify: `backend/src/main/java/egovframework/let/materials/order/create/domain/model/PurchaseOrderVO.java:70-76` (printAt와 remark 사이 또는 직후에 필드 추가)
- Modify: `backend/src/main/resources/egovframework/mapper/let/materials/order/create/EgovPurchaseOrderCreate_SQL_postgresql.xml:420-447` (`selectOrder` select문)
- Test: `backend/src/test/java/egovframework/let/materials/order/create/mapper/PurchaseOrderMapperTest.java`

**Interfaces:**
- Produces: `PurchaseOrderVO`에 `createdBy`(String), `createdByName`(String), `createdByProfileImage`(String), `createdAt`(String, `'YYYY-MM-DD HH24:MI'` 포맷) 필드. Task 2의 프론트 타입이 그대로 이 이름을 따른다.

- [ ] **Step 1: 실패하는 매퍼 테스트 작성**

`PurchaseOrderMapperTest.java`의 `orderInsertCopiesCompanyVendorAndOrdererSnapshots` 테스트 뒤에 새 테스트를 추가한다:

```java
    @Test
    void orderSelectExposesWriterMetadataViaLoginAccountJoin() throws Exception {
        String select = sql(parse(RESOURCE), "PurchaseOrderDAO.selectOrder", null);
        assertThat(select).contains(
                "oh.created_by AS createdBy",
                "u2.user_nm AS createdByName",
                "la.profile_image AS createdByProfileImage",
                "to_char(oh.created_at, 'YYYY-MM-DD HH24:MI') AS createdAt",
                "LEFT JOIN tb_login_account la",
                "ON la.login_code = oh.created_by",
                "LEFT JOIN tb_user u2",
                "ON u2.login_id = la.login_id");
    }
```

(새 조인의 별칭을 `u2`로 쓰는 이유: 이 쿼리는 이미 발주자 조회용 `u`를 `tb_user`에 쓰고 있어, 작성자 조회용 두 번째 `tb_user` 조인은 다른 별칭이 필요하다.)

- [ ] **Step 2: 테스트 실행해서 실패 확인**

Run: `cd backend && mvn -q -Dtest=PurchaseOrderMapperTest#orderSelectExposesWriterMetadataViaLoginAccountJoin test`
Expected: FAIL (해당 텍스트가 아직 SQL에 없음)

- [ ] **Step 3: VO에 필드 추가**

`PurchaseOrderVO.java`의 `printAt` 필드(현재 69-70줄) 바로 뒤, `remark` 필드 앞에 추가:

```java
    @Schema(description = "작성자 로그인코드", example = "user01")
    private String createdBy;

    @Schema(description = "작성자 이름", example = "홍길동")
    private String createdByName;

    @Schema(description = "작성자 프로필 이미지 URL")
    private String createdByProfileImage;

    @Schema(description = "등록일시(YYYY-MM-DD HH24:MI)", example = "2026-11-13 09:30")
    private String createdAt;
```

- [ ] **Step 4: `selectOrder` SQL 수정**

`EgovPurchaseOrderCreate_SQL_postgresql.xml`의 `selectOrder`(420-447줄)를 다음으로 교체:

```xml
    <select id="selectOrder" parameterType="map"
            resultType="egovframework.let.materials.order.create.domain.model.PurchaseOrderVO">
        SELECT oh.purchase_order_id AS purchaseOrderId,
               oh.order_no AS orderNo,
               oh.order_dt AS orderDt,
               oh.supplier_id AS supplierId,
               c.customer_code AS supplierCode,
               c.customer_name AS supplierName,
               u.user_nm AS ordererName,
               oh.currency_code AS currencyCode,
               oh.source_type AS sourceType,
               oh.tax_type AS taxType,
               oh.vat_included_at AS vatIncludedAt,
               oh.supply_amt AS supplyAmt,
               oh.vat_amt AS vatAmt,
               oh.total_amt AS totalAmt,
               oh.print_at AS printAt,
               oh.remark AS remark,
               oh.use_at AS useAt,
               oh.created_by AS createdBy,
               u2.user_nm AS createdByName,
               la.profile_image AS createdByProfileImage,
               to_char(oh.created_at, 'YYYY-MM-DD HH24:MI') AS createdAt
        FROM tb_purchase_order_hd oh
        LEFT JOIN tb_customer_info c
          ON c.customer_id = oh.supplier_id
         AND c.tenant_id = oh.tenant_id
        LEFT JOIN tb_user u
          ON u.user_id = oh.orderer_id
        LEFT JOIN tb_login_account la
          ON la.login_code = oh.created_by
         AND la.tenant_id = oh.tenant_id
        LEFT JOIN tb_user u2
          ON u2.login_id = la.login_id
         AND u2.tenant_id = la.tenant_id
        WHERE oh.purchase_order_id = #{purchaseOrderId, jdbcType=BIGINT}
          AND oh.tenant_id = #{tenantId, jdbcType=BIGINT}
    </select>
```

- [ ] **Step 5: 테스트 실행해서 통과 확인**

Run: `cd backend && mvn -q -Dtest=PurchaseOrderMapperTest test`
Expected: PASS (새 테스트 포함 전체 통과 — `everyStatementIsTenantScoped`도 `selectOrder`를 검사하므로 `tenant_id = ?` 패턴이 그대로 남아 있는지 같이 확인됨)

- [ ] **Step 6: 커밋**

```bash
git add backend/src/main/java/egovframework/let/materials/order/create/domain/model/PurchaseOrderVO.java backend/src/main/resources/egovframework/mapper/let/materials/order/create/EgovPurchaseOrderCreate_SQL_postgresql.xml backend/src/test/java/egovframework/let/materials/order/create/mapper/PurchaseOrderMapperTest.java
git commit -m "feat(purchase-order): expose writer metadata on order detail select"
```

---

### Task 2: 프론트 — `PurchaseOrderItem` 타입에 작성자 필드 추가

**Files:**
- Modify: `frontend/src/pages/materials/order/create/types/purchaseOrder.types.ts:114-134`

**Interfaces:**
- Consumes: Task 1의 백엔드 응답 필드명(`createdBy`, `createdByName`, `createdByProfileImage`, `createdAt`)
- Produces: `PurchaseOrderItem.createdBy?: string | null`, `createdByName?: string | null`, `createdByProfileImage?: string | null`, `createdAt?: string | null` — Task 3이 그대로 읽는다.

- [ ] **Step 1: 타입 추가**

`PurchaseOrderItem` 정의(114-134줄)의 `remark` 필드 뒤에 추가:

```typescript
  remark?: string | null;
  createdBy?: string | null;
  createdByName?: string | null;
  createdByProfileImage?: string | null;
  createdAt?: string | null;
```

- [ ] **Step 2: 타입체크**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.json`
Expected: 에러 없음(선택적 필드라 기존 사용처에 영향 없음)

- [ ] **Step 3: 커밋**

```bash
git add frontend/src/pages/materials/order/create/types/purchaseOrder.types.ts
git commit -m "feat(purchase-order): add writer metadata fields to PurchaseOrderItem type"
```

---

### Task 3: 프론트 — `PurchaseOrderStatusDetailPanel` 레이아웃을 수주현황 패턴으로 재구성

**Files:**
- Modify: `frontend/src/pages/materials/order/status/components/PurchaseOrderStatusDetailPanel.tsx` (전체 재작성)
- Modify: `frontend/tests/purchase-order-status.test.tsx` (고정 텍스트 갱신 + 새 동작 테스트 추가)

**Interfaces:**
- Consumes: `PurchaseOrderItem`(Task 2에서 확장된 타입), 기존 `Props`(`item`/`loading`/`error`/`canEdit`/`onClose`/`onView`/`onEdit`/`onReceiptClose`/`canPrint`/`onPrint`/`onShare`) — 시그니처는 바꾸지 않는다.
- Produces: 그리드 행 타입에 로컬 `ProgressStep = 'NONE' | 'PARTIAL' | 'DONE' | 'CLOSED'`과 `progressStepOf(detail): ProgressStep`, `progressStepLabel(step): string` 헬퍼(파일 내부 전용, export 안 함).

- [ ] **Step 1: 기존 "발주 요약" 테스트를 새 레이아웃 기준으로 먼저 고친다**

`frontend/tests/purchase-order-status.test.tsx:415` 근처, 기존 단언:

```typescript
    expect(screen.getByLabelText('발주 요약')).toHaveTextContent('15,402');
```

를 새 레이아웃(공급가액은 "발주 정보" InfoGroup 안으로 이동)에 맞춰 교체한다:

```typescript
    expect(screen.getByLabelText('발주 정보')).toHaveTextContent('15,402');
    expect(screen.getByLabelText('발주 요약')).toHaveTextContent('테스트 구매처');
    expect(screen.getByLabelText('발주 요약')).toHaveTextContent('16,942.2');
```

같은 파일에서 `detail()` 픽스처(816-851줄)에 `arrivedQty` 필드를 추가한다(타입에 이미 있는 선택 필드이므로 지금까지는 생략돼 있었다):

```typescript
function detail(detailId: number, _label: string): PurchaseOrderDetailItem {
  return {
    purchaseOrderDetailId: detailId,
    lineNo: detailId === 11 ? 1 : 2,
    purchaseRequestDetailId: detailId + 4,
    requestNo: 'MR-20261112-0001',
    confirmNo: 'MC-20261112-0001',
    materialId: detailId + 100,
    materialCode: `M-${detailId}`,
    materialName: `품목 ${detailId}`,
    materialSpec: null,
    unit: 'KG',
    orderQty: 10,
    unitPrice: 1200,
    deliveryDt: '2026-11-24',
    warehouseId: 1,
    warehouseName: '자재창고',
    orderType: 'RAW_MATERIAL',
    orderTypeName: '원자재',
    useType: 'PRODUCTION',
    useTypeName: '생산',
    inspectAt: 'N',
    supplyAmt: 12000,
    vatAmt: 1200,
    totalAmt: 13200,
    receiptCloseAt: 'N',
    arrivedQty: detailId === 11 ? 10 : 4,
    remark: null,
    confirmQty: 10,
    remainQty: 10,
    confirmSupplierId: 4,
    confirmUnitPrice: 1200,
    confirmDeliveryDt: '2026-11-24',
    confirmWarehouseId: 1,
  };
}
```

(품목 11은 10/10 입고완료, 품목 12는 4/10 부분입고 — 아래 Step 6 테스트가 이 두 값을 그대로 쓴다.)

`orderItem()` 함수(853-874줄)에도 작성자 필드를 추가한다:

```typescript
function orderItem(useAt: 'Y' | 'N'): PurchaseOrderItem {
  return {
    purchaseOrderId: 700,
    orderNo: 'PO-20261113-0001',
    orderDt: '2026-11-13',
    supplierId: 4,
    supplierCode: 'S4',
    supplierName: '테스트 구매처',
    ordererName: '홍길동',
    currencyCode: 'KRW',
    sourceType: 'CONFIRM',
    taxType: 'TAXABLE',
    vatIncludedAt: 'N',
    supplyAmt: 15402,
    vatAmt: 1540.2,
    totalAmt: 16942.2,
    printAt: 'N',
    remark: null,
    useAt,
    createdBy: 'user01',
    createdByName: '김구매',
    createdByProfileImage: null,
    createdAt: '2026-11-13 09:30',
    details: [detail(11, 'a'), detail(12, 'b')],
  };
}
```

- [ ] **Step 2: 새 동작을 검증하는 테스트 추가**

`frontend/tests/purchase-order-status.test.tsx`에서 `발주 요약`을 검증하는 기존 `it(...)` 블록 바로 뒤에 새 테스트 3개를 추가한다(정확한 위치는 414-416줄을 감싸는 `it` 블록이 끝나는 지점):

```typescript
  it('작성자 메타데이터와 품목 건수 Chip, 행별 진행상태를 보여준다', async () => {
    await openDetail();
    const dialog = await screen.findByRole('dialog', { name: '발주 상세보기' });
    expect(within(dialog).getByText('김구매')).toBeInTheDocument();
    expect(within(dialog).getByText('작성자 · 등록 2026-11-13 09:30')).toBeInTheDocument();
    expect(within(dialog).getByText('발주 품목')).toBeInTheDocument();
    expect(within(dialog).getByText('2건')).toBeInTheDocument();
    const grid = await within(dialog).findByRole('grid', { name: '발주 상세 목록' });
    expect(within(grid).getByText('입고완료')).toBeInTheDocument();
    expect(within(grid).getByText('부분입고')).toBeInTheDocument();
  });

  it('작성자명이 없으면 로그인코드를 대신 보여준다', async () => {
    // orderItem()을 복제해 createdByName만 비운 변형을 그 자리에서 만든다.
    const item = { ...orderItem('Y'), createdByName: null };
    get.mockResolvedValueOnce({ item });
    await openDetail();
    const dialog = await screen.findByRole('dialog', { name: '발주 상세보기' });
    expect(within(dialog).getByText('user01')).toBeInTheDocument();
  });

  it('댓글 섹션이 붙어 있다', async () => {
    await openDetail();
    const dialog = await screen.findByRole('dialog', { name: '발주 상세보기' });
    expect(await within(dialog).findByRole('region', { name: '댓글' })).toBeInTheDocument();
  });
```

(`openDetail()`과 `get`은 파일 상단에 이미 정의된 헬퍼/모킹 변수다 — 기존 테스트들이 쓰는 것과 동일한 이름을 그대로 쓴다. 실제 헬퍼 이름이 다르면 파일에서 기존 테스트가 쓰는 조회 헬퍼 이름으로 맞춘다.)

- [ ] **Step 3: 테스트 실행해서 실패 확인**

Run: `cd frontend && npx vitest run tests/purchase-order-status.test.tsx`
Expected: FAIL (새 텍스트들이 아직 패널에 없음, `발주 요약` 관련 기존 단언도 레이아웃 변경으로 실패)

- [ ] **Step 4: `PurchaseOrderStatusDetailPanel.tsx` 재작성**

전체 파일을 다음으로 교체한다:

```tsx
import MoreVertIcon from '@mui/icons-material/MoreVert';
import {
  Alert,
  Box,
  Chip,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useState, type ReactNode } from 'react';
import { ChangeHistoryDialog } from '../../../../../shared/components/change-history/ChangeHistoryDialog';
import { OwnerCommentsSection } from '../../../../../shared/components/feed/OwnerCommentsSection';
import { useReloadKey } from '../../../../../shared/comments/useReloadKey';
import { PostDetailPanel } from '../../../../../shared/components/feed/PostDetailPanel';
import { ProfileAvatar } from '../../../../../shared/components/ProfileAvatar';
import { PageAreaOverlay } from '../../../../../shared/components/view-mode/PageAreaOverlay';
import { renderGroupwareLinkPreview } from '../../../../groupware/shared/components/renderGroupwareLinkPreview';
import type { PurchaseOrderDetailItem, PurchaseOrderItem } from '../../create/types/purchaseOrder.types';
import { purchaseOrderStatusLabel } from '../services/purchaseOrderStatus.service';

type Props = {
  item: PurchaseOrderItem | null;
  loading: boolean;
  error: string;
  canEdit: boolean;
  onClose: () => void;
  onView: () => void;
  onEdit: () => void;
  onReceiptClose: () => void;
  /** 출력은 취소되지 않은 발주에서만 보인다. */
  canPrint: boolean;
  onPrint: () => void;
  onShare: () => void;
};

const TAX_LABELS: Record<string, string> = { TAXABLE: '과세', ZERO_RATED: '영세', EXEMPT: '면세' };

type ProgressStep = 'NONE' | 'PARTIAL' | 'DONE' | 'CLOSED';

const PROGRESS_LABELS: Record<ProgressStep, string> = {
  NONE: '미입고',
  PARTIAL: '부분입고',
  DONE: '입고완료',
  CLOSED: '마감',
};

const PROGRESS_COLORS: Record<ProgressStep, 'default' | 'warning' | 'success' | 'info'> = {
  NONE: 'default',
  PARTIAL: 'warning',
  DONE: 'success',
  CLOSED: 'info',
};

/**
 * 품목 행의 입고 진행 단계. 입고대기마감이 걸리면 입고량과 무관하게 "마감"으로 본다
 * (입고대기마감은 더 이상 입고를 받지 않기로 확정한 상태라 입고완료 여부와 별개 개념).
 */
function progressStepOf(detail: PurchaseOrderDetailItem): ProgressStep {
  if (detail.receiptCloseAt === 'Y') return 'CLOSED';
  const arrived = detail.arrivedQty ?? 0;
  if (arrived <= 0) return 'NONE';
  return arrived >= detail.orderQty ? 'DONE' : 'PARTIAL';
}

function formatNumber(value: number | null | undefined) {
  return value == null ? '-' : Number(value).toLocaleString('ko-KR', { maximumFractionDigits: 2 });
}

function InfoItem({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <Box sx={{ minWidth: 0, gridColumn: wide ? '1 / -1' : undefined }}>
      <Typography variant="caption" color="text.secondary" component="div">
        {label}
      </Typography>
      <Typography variant="body2" component="div" sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>
        {children}
      </Typography>
    </Box>
  );
}

function InfoGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box
      role="group"
      aria-label={title}
      sx={{
        minWidth: 0,
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 1,
        p: { xs: 1.5, sm: 2 },
        bgcolor: 'background.paper',
      }}
    >
      <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
        {title}
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
        {children}
      </Box>
    </Box>
  );
}

function ActionsMenu({ canEdit, onView, onEdit, onReceiptClose, canPrint, onPrint, onHistory, onShare }: {
  canEdit: boolean;
  onView: () => void;
  onEdit: () => void;
  onReceiptClose: () => void;
  canPrint: boolean;
  onPrint: () => void;
  onHistory: () => void;
  onShare: () => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <IconButton aria-label="발주 더보기" size="small" onClick={(event) => setAnchor(event.currentTarget)}>
        <MoreVertIcon fontSize="small" />
      </IconButton>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        <MenuItem onClick={() => { setAnchor(null); onView(); }}>자세히보기</MenuItem>
        {canEdit ? <MenuItem onClick={() => { setAnchor(null); onEdit(); }}>수정</MenuItem> : null}
        {canEdit ? <MenuItem onClick={() => { setAnchor(null); onReceiptClose(); }}>입고대기마감</MenuItem> : null}
        {canPrint ? <MenuItem onClick={() => { setAnchor(null); onPrint(); }}>출력</MenuItem> : null}
        <MenuItem onClick={() => { setAnchor(null); onHistory(); }}>이력보기</MenuItem>
        <MenuItem onClick={() => { setAnchor(null); onShare(); }}>링크 복사</MenuItem>
      </Menu>
    </>
  );
}

export function PurchaseOrderStatusDetailPanel({
  item, loading, error, canEdit, onClose, onView, onEdit, onReceiptClose, canPrint, onPrint, onShare,
}: Props) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [settledOwnerId, setSettledOwnerId] = useState<number | null>(null);
  const commentsReloadKey = useReloadKey(item, item?.purchaseOrderId);
  const status = item?.useAt === 'N' ? 'CANCELED' : 'ACTIVE';
  const details = item?.details ?? [];
  const writerName = item?.createdByName || item?.createdBy || '-';
  return (
    <PageAreaOverlay onClose={onClose}>
      <PostDetailPanel
        title="발주 상세"
        subtitle={item ? `발주번호: ${item.orderNo}` : undefined}
        onClose={onClose}
        isLoading={(loading && item === null) || (item !== null && settledOwnerId !== item.purchaseOrderId)}
        keepChildrenMountedWhileLoading
        loadingLabel="발주 상세를 불러오는 중입니다."
      >
        {error ? <Alert severity="error">{error}</Alert> : null}
        {item ? (
          <Stack spacing={2} sx={{ minWidth: 0 }}>
            <Stack
              direction="row"
              spacing={1.5}
              sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 1, minWidth: 0 }}
            >
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0, flex: '1 1 220px' }}>
                <ProfileAvatar
                  name={writerName}
                  imageUrl={item.createdByProfileImage}
                  fallback={writerName.slice(0, 1)}
                  sx={{ width: 40, height: 40, flexShrink: 0 }}
                />
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>
                    {writerName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    작성자 · 등록 {item.createdAt ?? '-'}
                  </Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Chip size="small" color={status === 'CANCELED' ? 'default' : 'primary'} label={purchaseOrderStatusLabel(status)} />
                <Divider orientation="vertical" flexItem />
                <ActionsMenu
                  canEdit={canEdit}
                  onView={onView}
                  onEdit={onEdit}
                  onReceiptClose={onReceiptClose}
                  canPrint={canPrint}
                  onPrint={onPrint}
                  onHistory={() => setHistoryOpen(true)}
                  onShare={onShare}
                />
              </Stack>
            </Stack>

            <Box
              aria-label="발주 요약"
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) auto' },
                alignItems: 'center',
                gap: { xs: 1.5, sm: 2 },
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
                p: { xs: 2, sm: 2.5 },
                bgcolor: 'action.hover',
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" color="text.secondary" component="div">구매처</Typography>
                <Typography variant="h6" component="div" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                  {item.supplierName || '-'}
                </Typography>
                <Stack direction="row" spacing={2} useFlexGap sx={{ mt: 1, flexWrap: 'wrap' }}>
                  <InfoItem label="발주일">{item.orderDt || '-'}</InfoItem>
                  <InfoItem label="발주자">{item.ordererName || '-'}</InfoItem>
                </Stack>
              </Box>
              <Box sx={{ minWidth: { sm: 150 }, textAlign: { sm: 'right' } }}>
                <Typography variant="caption" color="text.secondary" component="div">합계액</Typography>
                <Typography variant="h5" component="div" sx={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(item.totalAmt)}
                </Typography>
              </Box>
            </Box>

            <Box
              aria-label="발주 기본정보"
              sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5 }}
            >
              <InfoGroup title="발주 정보">
                <InfoItem label="부가세">
                  {`${TAX_LABELS[item.taxType ?? ''] ?? '-'}${item.taxType === 'TAXABLE' ? (item.vatIncludedAt === 'Y' ? ' · 포함' : ' · 미포함') : ''}`}
                </InfoItem>
                <InfoItem label="통화">{item.currencyCode || '-'}</InfoItem>
                <InfoItem label="공급가액">{formatNumber(item.supplyAmt)}</InfoItem>
                <InfoItem label="부가세액">{formatNumber(item.vatAmt)}</InfoItem>
              </InfoGroup>
              <InfoGroup title="비고">
                <InfoItem label="비고" wide>{item.remark || '-'}</InfoItem>
              </InfoGroup>
            </Box>

            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
                <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>발주 품목</Typography>
                <Chip size="small" variant="outlined" label={`${details.length}건`} />
              </Stack>
              <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflowX: 'auto' }}>
                <Table size="small" aria-label="발주 상세 목록" sx={{ minWidth: 560 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell align="center">순번</TableCell>
                      <TableCell>품목코드</TableCell>
                      <TableCell>품목명</TableCell>
                      <TableCell align="right">발주수량</TableCell>
                      <TableCell align="right">발주단가</TableCell>
                      <TableCell align="right">합계</TableCell>
                      <TableCell align="center">납기일</TableCell>
                      <TableCell align="center">진행상태</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {details.map((detail) => {
                      const step = progressStepOf(detail);
                      return (
                        <TableRow key={detail.purchaseOrderDetailId}>
                          <TableCell align="center">{detail.lineNo}</TableCell>
                          <TableCell>{detail.materialCode ?? '-'}</TableCell>
                          <TableCell>{detail.materialName ?? '-'}</TableCell>
                          <TableCell align="right">{formatNumber(detail.orderQty)}</TableCell>
                          <TableCell align="right">{formatNumber(detail.unitPrice)}</TableCell>
                          <TableCell align="right">{formatNumber(detail.totalAmt)}</TableCell>
                          <TableCell align="center">{detail.deliveryDt || '-'}</TableCell>
                          <TableCell align="center">
                            <Chip size="small" color={PROGRESS_COLORS[step]} label={PROGRESS_LABELS[step]} />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
            <OwnerCommentsSection
              ownerType="PURCHASE_ORDER"
              ownerId={item.purchaseOrderId}
              renderContentPreview={renderGroupwareLinkPreview}
              onSettled={setSettledOwnerId}
              reloadKey={commentsReloadKey}
            />
          </Stack>
        ) : null}
      </PostDetailPanel>
      {item ? (
        <ChangeHistoryDialog
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          docType="PURCHASE_ORDER"
          docId={item.purchaseOrderId}
          description={`발주번호: ${item.orderNo}`}
        />
      ) : null}
    </PageAreaOverlay>
  );
}
```

- [ ] **Step 5: 타입체크**

Run: `cd frontend && npx tsc --noEmit -p tsconfig.json`
Expected: 에러 없음

- [ ] **Step 6: 테스트 실행해서 통과 확인**

Run: `cd frontend && npx vitest run tests/purchase-order-status.test.tsx`
Expected: PASS (913줄 전체 — 기존 테스트 중 "발주 요약"/텍스트 위치를 가정한 것이 더 있으면 Step 1과 같은 방식으로 같이 갱신한다)

- [ ] **Step 7: 커밋**

```bash
git add frontend/src/pages/materials/order/status/components/PurchaseOrderStatusDetailPanel.tsx frontend/tests/purchase-order-status.test.tsx
git commit -m "feat(purchase-order-status): apply sales-order-status detail panel pattern"
```

---

## Self-Review

- **범위 커버리지:** 7개 기준 중 1(작성자메타, Task1+3)·2(진행상태, Task3)·3(강조박스, Task3)·4(제목카드, Task3)·5(섹션제목+Chip, Task3)·6(행별 진행상태, Task3)·7(댓글, Task3) 전부 태스크로 커버됨. 첨부파일은 범위 제외(Global Constraints).
- **플레이스홀더 스캔:** 없음 — 모든 스텝에 실제 코드/명령어 포함.
- **타입 일관성:** `PurchaseOrderDetailItem.arrivedQty`(옵셔널, Task 2에서 새로 추가한 게 아니라 기존 타입에 이미 있던 필드)를 `progressStepOf`가 그대로 사용 — 이름 불일치 없음. `item.createdByProfileImage`는 `string | null | undefined`인데 `ProfileAvatar`의 `imageUrl?: string | null`과 호환(undefined는 옵셔널 prop이라 허용).
