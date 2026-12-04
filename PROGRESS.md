# PROGRESS — 재고·LOT·Location (stock_process_build2)

- 브랜치: `hmkim/stock_process_build2` (기준 `8ee32bfc`)
- 갱신: 2026-12-04 20:10
- 규칙: 단계가 끝날 때마다 이 파일을 고친다. 오너는 "진행상황"을 여기서 본다.
- 이전 작업공간 인계: `C:\Users\kimhyunman\orca\workspaces\s-erp\moonfish\HANDOFF.md`

## 현재 목표

입고(MI)부터 품목별 LOT를 만들고, 재고를 3단(수불 이력·현재고·년월별)으로 관리하며, 창고 Location 단위까지 추적한다. 출고(MO)·생산·영업으로 확장 가능한 공통 구조로 만든다.

## 완료

| # | 항목 | 근거 |
|---|---|---|
| 1 | 재고 입출 프로세스·재고 구조 검토(3단 구조 권장) | `docs/result/20261202/stock-flow-review`, `stock-design-review` |
| 2 | LOT 마스터 `tb_material_lot`, 채번 `MaterialLotService.issueLot` | `docs/result/20261202/material-lot`, 테스트 20건 |
| 3 | 재고 3단 테이블 `tb_stock_ledger`/`tb_stock_onhand`/`tb_stock_monthly`, 공통 서비스 `StockLedgerService` | `backend/DATABASE/20261202/002~004`, 개발 DB 적용 |
| 4 | 입고 연결: 등록 2경로·수정·취소, 반대분개, 재고 부족 409 | `docs/result/20261204/receipt-stock` |
| 5 | 입고등록 화면 LOT 표시(저장 전 미리보기 + 저장 후 유지) | `docs/spec/20261204/20261204_002_*` |
| 6 | moonfish 작업본을 최신 기준 `8ee32bfc`에 통합(변경 이력 `recordCreate`/`recordUpdate` 유지 + `PurchaseReceiptStockRecorder`) | 이 작업공간 작업본 |
| 7 | 창고 Location·품목 기본 위치, Location관리 메뉴, 위치 선택 팝업, 가입고·입고 Location 연동, WMS 해제 제한 | `docs/result/20261204/warehouse-location`, 백엔드 `mvn test` 2496건 통과, 프론트 109건 |
| 8 | DB 적용(`s-erp_central_dev`): `20261204_003` Location 스키마·메뉴·이력코드, `20261204_004` 시험 데이터(LOT 소급 54행, Location 200개, LOT 관리 90%) | 각 `*_change_*.md` 상태 줄 |
| 9 | 작업 환경: `scripts/`(빌드·테스트·재기동·DB 적용), `db/migrations` 절차, 이 파일 | 이 커밋 |

## 진행 중

- 개발 DB 시험 데이터 작업(다른 에이전트, 이 작업공간)
- Location 화면 브라우저 확인·스크린샷: `docs/result/20261204/warehouse-location/screenshots`에 9장 이상 생성됨. 결과서 4절 반영 여부 확인 필요

## 다음

1. 오너 화면 시험: 입고 → 수정 → 취소. 이후 MCP로 `tb_material_lot`·`tb_stock_ledger`·`tb_stock_onhand` 조회해 LOT 발급·반대분개·현재고 원복 확인
2. 브라우저에서 입고등록 LOT 칸 표시 확인(jsdom은 F1Grid 오른쪽 컬럼 미표시라 테스트 불가)
3. 작업본 커밋·PR(커밋 제안은 각 결과서 "커밋 제안" 절). 커밋 제외: `.mcp.json`, `backend/backend`, `backend/log/`, `replay_pid*.log`
4. 출고(MO) 연결 설계: 출고 상세에 LOT·Location 컬럼, `StockLedgerService.post(PURCHASE_OUTBOUND)`
5. 미착수: 년월별 재고 집계·월 마감, 기초재고 입력, 재고현황 화면

## 오너 결정 대기

- 출고 LOT 선택 방식: 직접 선택 / 선입선출
- 마이너스 재고 허용 정책(현재는 반대분개로 마이너스가 되면 409)
- 재고 금액 관리 방식(수량만 구현, 단가는 매입마감에서 확정 예정)
- 개발 DB `CHANGE_DOC_TYPE` 그룹 없음(20261202_001·010 미적용) → 이력 공통코드 seed가 0행. 적용 여부
