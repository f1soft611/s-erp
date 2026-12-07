# Sales Delivery Deadlock Fix Implementation Plan

> **For agentic workers:** Implement this plan inline, one task at a time. Steps use checkbox (`- [ ]`) syntax for tracking. Do not commit unless the user asks.

**Goal:** Remove the lock-order inversion between delivery edits/deletes and statement/revenue-closing transactions.

**Architecture:** Keep statement and revenue-closing transactions unchanged. Make delivery update/delete lock the delivery header first, then read the current aggregate/details, then lock all linked sales-order headers in ascending ID order before existing validation and writes.

**Tech Stack:** Java 8-compatible Spring Boot/eGovFrame services, MyBatis DAOs, JUnit 5, Mockito, Maven.

---

### Task 1: Lock-order regression tests

**Files:**
- Modify: `backend/src/test/java/egovframework/let/sales/shipment/delivery/service/impl/SalesDeliveryServiceImplTest.java`

- [x] **Step 1: Update the update-path order assertion**

In `updateRestoresOwnShippedQtyBeforeCheckingNewRemainder`, require this DAO order:

```java
org.mockito.InOrder lockOrder = inOrder(dao);
lockOrder.verify(dao).lockDeliveryHeader(anyMap());
lockOrder.verify(dao).selectDelivery(anyMap());
lockOrder.verify(dao).selectDeliveryDetails(anyMap());
lockOrder.verify(dao).lockSourceOrder(anyMap());
```

Keep the existing assertions for quantity adjustment and history snapshots.

- [x] **Step 2: Run the targeted test and confirm it fails**

Run from `backend`:

```powershell
mvn -Dtest=SalesDeliveryServiceImplTest test
```

Expected: FAIL because the current update and delete tests require the delivery header lock before source-order locks.

- [x] **Step 3: Update the delete-path order assertion**

In `deleteReversesLinkedQuantityAndRepeatedDeleteReturnsNotFound`, require the same header → current aggregate → current details → source-order sequence. Keep the repeated-delete 404 assertion.

- [x] **Step 4: Assert the post-lock details are authoritative**

In `deleteUsesFreshHeaderSnapshotAfterLockingTheDelivery`, make the current detail returned after the header lock reference source order `301L` while the primary order is `300L`. Assert that `lockSourceOrder` receives `salesOrderId=301L` and that the history snapshot uses the aggregate read after the lock:

```java
verify(dao).lockSourceOrder(argThat(
        params -> Long.valueOf(301L).equals(params.get("salesOrderId"))));
```

- [x] **Step 5: Run the focused regression tests and confirm they fail before implementation**

Run `mvn -Dtest=SalesDeliveryServiceImplTest test` from `backend`. Expected: the new lock-order assertions fail against the existing order-first service code.

### Task 2: Reorder delivery update and delete locks

**Files:**
- Modify: `backend/src/main/java/egovframework/let/sales/shipment/delivery/service/impl/SalesDeliveryServiceImpl.java`
- Test: `backend/src/test/java/egovframework/let/sales/shipment/delivery/service/impl/SalesDeliveryServiceImplTest.java`

- [x] **Step 1: Change `updateDelivery` to lock the delivery header first**

Move the existing header-lock block before the first aggregate/detail reads. The method prefix must follow this exact sequence:

```java
Map<String, Object> params = deliveryParams(tenantId, salesDeliveryId);
SalesDeliveryVO stored = salesDeliveryDAO.lockDeliveryHeader(params);
if (stored == null) {
    throw deliveryNotFound();
}
SalesDeliveryVO observed = salesDeliveryDAO.selectDelivery(params);
if (observed == null) {
    throw deliveryNotFound();
}
validateDeliveryLink(observed, payload);
List<SalesDeliveryDetailVO> observedDetails = salesDeliveryDAO.selectDeliveryDetails(params);
if (observedDetails == null) {
    observedDetails = new ArrayList<SalesDeliveryDetailVO>();
}
Map<Long, SalesDeliverySourceOrderHeaderVO> sourceOrders =
        lockAndValidateOrders(tenantId, payload, observedDetails, true);
```

Keep the existing link validation against `stored`, statement/closing checks, quantity adjustments, status recalculation, and history behavior after this prefix. Do not use any pre-lock aggregate or details to determine source-order locks.

- [x] **Step 2: Change `deleteDelivery` to lock the delivery header first**

Move the existing `lockDeliveryHeader(params)` block to immediately after ID validation and before `selectDelivery` or `selectDeliveryDetails`. Preserve its not-found check. Read the aggregate/details after acquiring the lock, then call `lockExistingSourceOrders` using those current details. Keep the existing source-link consistency check, statement/closing guard, quantity reversal, soft-delete, status recalculation, and history behavior.

- [x] **Step 3: Run the delivery service tests**

Run from `backend`:

```powershell
mvn -Dtest=SalesDeliveryServiceImplTest test
```

Expected: All tests pass, including the updated lock-order and fresh-detail cases.

### Task 3: Validate and document

**Files:**
- Modify: `docs/plan/20261207/20261207_002_영업출하_교착방지_계획서.md`
- Modify: `docs/spec/20261207/20261207_002_영업출하_교착방지_상세사양서.md`
- Create: `docs/result/20261207/sales-delivery-deadlock/result.md`

- [x] **Step 1: Run the backend test suite**

Run the focused service test from `backend`:

```powershell
mvn -Dtest=SalesDeliveryServiceImplTest test
```

Expected: All `SalesDeliveryServiceImplTest` cases pass. Do not run database integration tests against an unverified datasource; record any unavailable isolated-database verification.

- [x] **Step 2: Verify Java 8 API compatibility**

From `backend`, compile the project, build the dependency classpath, and compile the modified production class using the Java 8 API signature:

```powershell
mvn -DskipTests compile
mvn dependency:build-classpath "-Dmdep.outputFile=target/dependency-classpath.txt"
$cp = "target\classes;" + (Get-Content target\dependency-classpath.txt -Raw)
New-Item -ItemType Directory -Force target\java8-check | Out-Null
javac --release 8 -proc:none -cp $cp -d target\java8-check src\main\java\egovframework\let\sales\shipment\delivery\service\impl\SalesDeliveryServiceImpl.java
```

Expected: Maven compile and `javac` exit 0.

- [x] **Step 3: Review the final diff and record evidence**

Run `git diff --check` and inspect the scoped diff. Record passing test results and state clearly whether an isolated PostgreSQL concurrent execution was run; do not claim a `40P01` reproduction unless observed. Leave unrelated dirty worktree files untouched.

**No commit or push is part of this plan.**

Implementation and verification outcomes are recorded in [the project result report](../../result/20261207/sales-delivery-deadlock/result.md).
