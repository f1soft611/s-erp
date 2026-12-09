# 재고관리 모듈 분리 및 재고 연계 CI 규칙 설계 (2026-12-08)

상태: 초안(승인 대기). 승인 후 `superpowers:writing-plans`로 계획서를 만들고, 프로젝트 규칙(AGENTS.md)에 따라 `docs/directions`·`docs/plan`·`docs/spec`·`docs/result`의 날짜별 문서를 작성한다.

## 1. 의도와 이유

재고(수불부·현재고)는 구매 입고뿐 아니라 영업 출하, 생산 투입, 품질 판정에서도 움직인다. 지금은 DB와 수불 엔진(`let/stock/ledger`)은 이미 `stock`으로 분리돼 있는데, 기초재고·재고현황·재고입출마감 화면과 API가 구매자재(`materials`) 하위에 남아 있어 구조가 반쯤만 분리된 상태다. 이를 독립 모듈로 완성한다. 아울러 재고를 움직이는 화면이 재고시스템(`StockLedgerService`)을 우회하거나 연계를 빠뜨리는 사용자 실수를 CI가 막게 한다.

## 2. 작업 구성

두 개의 독립 작업이며 **1 → 2 순서**로 한다. 각각 지시서·계획서·사양서·결과 문서를 따로 둔다.

1. **재고관리 모듈 분리**: 모듈 신설, 4개 화면 이동, 경로·URL·API 통일, 모듈·메뉴 seed, 공통화.
2. **재고 연계 CI 규칙**: `STOCK-001`, `STOCK-002` 추가.

## 3. 목표 / 비목표 / 반(反)목표

### 목표
- 모듈 `재고관리`(STOCK) 신설, 그 아래 그룹 `재고관리`, 그 아래 화면 4개: 기초재고등록, 기초재고현황, 재고현황, 재고입출마감.
- 프론트·백엔드·Mapper·테스트 경로, 메뉴 URL, API 경로를 모두 `stock` 기준으로 통일.
- 화면 간 직접 import 등 이동으로 드러나는 결합을 `shared`로 올리는 공통화.
- 재고 연계 CI 규칙(1단계 우회 차단, 2단계 후보 자동 탐지, 3단계 분류 강제).

### 비목표
- 업무 처리 로직(저장 순서, 잠금, 역분개, 마감 규칙, 계산)의 변경. 프로세스는 건드리지 않는다.
- DB 테이블·컬럼 변경, `tb_material_lot` 등 테이블 이름 변경.
- 구매입고(`materials/receipt`)·구매출고(`materials/outbound`) 화면의 이동(B안: 업무 화면은 원래 모듈에 둔다).
- 옛 URL·API의 호환 유지나 리다이렉트(요청 사항이 "모두 변경"이다. 단, 저장된 옛 URL 조사는 6절에 둔다).

### 반목표 (기술적으로 동작해도 실패인 경우)
- 이동 후 기존 역할별 메뉴 권한이 사라지거나 즐겨찾기가 끊김.
- 이동 후 현재고 ≠ 수불부 합계가 되거나 기존 재고 테스트가 동작 변화로 통과함.
- CI 규칙이 현재 정상 코드를 오탐해 병합을 막고, 이를 풀려고 면제가 남발됨.

## 4. 접근 방식 (검토한 안과 결정)

### 4.1 입출고 화면의 소속
| 안 | 내용 | 결과 |
|----|------|------|
| A | 재고관리가 입출고까지 모두 소유 | 구매 입고가 발주 흐름과 끊겨 제외 |
| **B (채택)** | 업무 화면은 원래 모듈에 두고, 재고관리는 기초재고·현황·마감·수불부 엔진만 소유. 다른 모듈은 `StockLedgerService`만 호출 | 사용자 결정 |

### 4.2 메뉴 seed 방식
| 안 | 내용 | 결과 |
|----|------|------|
| 기존 행 UPDATE | 기존 메뉴 5행의 `module_id`·`menu_code`·`menu_url`을 UPDATE. `menu_id`가 유지되어 권한·즐겨찾기가 자동 보존됨 | 처음 제안했으나 사용자가 "기존 메뉴는 제거하고 재고관리 모듈에 새로 들어가게" 원해 제외 |
| **새 행 INSERT + 옛 메뉴 삭제 (채택, 사용자 결정)** | 새 모듈 아래 새 메뉴 5행을 INSERT하고, 권한 행을 복제하고 즐겨찾기를 새 메뉴로 옮긴 뒤 옛 메뉴 5행을 삭제 | 권한·즐겨찾기는 자동 보존되지 않으므로 스크립트가 복제·이관해야 함(7.3). 코드에 `MATERIALS_STOCK` 문자열 참조는 없음을 확인함 |

### 4.3 CI 자동 탐지 기준
단일 기준(`warehouse_id` 컬럼 유무)은 구매요청·발주·가입고 상세에도 `warehouse_id`가 있어 오탐이 크다. 그래서 **3단계**를 채택한다(사용자가 자동 탐지 포함을 요청했고 기준에 동의함).

1. **STOCK-001 우회 차단(Blocking)**: `tb_stock_onhand`·`tb_stock_ledger`·`tb_stock_monthly`에 쓰는 INSERT/UPDATE/DELETE는 `stock/ledger` Mapper 안에만 허용. 현재 위반 0건을 확인함(출고·재고현황 Mapper는 읽기 전용).
2. **STOCK-002 후보 탐지**: Mapper XML 문장 중 본문이 `INSERT INTO`·`UPDATE`·`DELETE FROM`으로 시작하고 `warehouse_id`와 (`lot_id` 또는 `lot_no`)를 함께 쓰는 SQL을 "재고 이동 가능 쓰기"로 본다. DB 접속 없이 정적 분석한다. **XML 태그 종류(`<insert>`/`<update>`)로 판별하면 안 된다.** 이 프로젝트는 `INSERT ... RETURNING`을 `<select>` 태그에 쓰므로(입고·출고·기초재고·가입고 상세 INSERT가 모두 해당) 태그 기준은 핵심 쓰기를 놓친다.
3. **STOCK-002 분류 강제(Blocking)**: 후보를 쓰는 서비스는 (a) 같은 업무 서비스 계층에서 `StockLedgerService`를 호출(직접 또는 `*StockRecorder` 경유)하거나 (b) `stock-exemptions.json`에 사유와 함께 등록해야 한다. 둘 다 아니면 실패. 면제 파일은 기존 `exceptions.json` 패턴을 따른다. 예: 가입고는 "검사 전이라 재고 미반영".

알려진 한계: 정적 분석이라 호출은 하지만 값이 틀린 경우는 못 잡는다(지침의 필수 테스트가 담당). 컬럼명을 다르게 지으면 2단계를 빠져나가며 1단계가 마지막 방어선이다.

## 5. 결정된 사항 (사용자가 결정한 것)

- 입출고 화면 소속은 B안.
- URL과 API를 모두 새 모듈 기준으로 바꾼다.
- 프론트·백엔드 경로를 모두 `stock`으로 맞춘다(AGENTS.md 소스 구조 통일 원칙).
- 모듈과 메뉴 seed까지 포함한다.
- 프로세스는 수정하지 않고 공통화만 한다.
- CI에 자동 탐지를 포함한다.

## 6. 제약과 사실(조사 결과)

- 현재 메뉴: 모듈 `MATERIALS`(module_id 5) 아래 그룹 `MATERIALS_STOCK`(재고관리)과 화면 4개(`..._OPENING_CREATE`, `..._OPENING_STATUS`, `..._STATUS`, `..._CLOSING`). 테넌트 1개, 모듈 행 1개(`MATERIALS`), 재고 메뉴 5행.
- 현재 URL: `/materials/stock/{opening-create,opening-status,onhand-status,closing}`. 현재 API: `/api/v1/materials/stock-{openings,status,closings}`.
- 프론트 라우팅은 `DashboardContent.tsx`가 `selectedModule.id === 'materials'`와 페이지 키(마지막 경로)로 화면을 고른다. 새 모듈 id는 `stock`이 된다.
- 결합 지점: `PurchaseReceiptStatusPage`, `PurchaseOutboundStatusPage`, `StockOpeningStatusPage`가 `stockStatus.service`의 `readLinkedId`를 import한다(앞의 둘은 다른 업무 `pages` 직접 import, 규칙 ARCH-004).
- 이동 영향 파일: `dashboardPages.ts`, `DashboardContent.tsx`, `ChangeDoc.STOCK_OPENING`(모듈 `MATERIALS`, 경로 `/materials/stock/opening-status`), `CommentOwner.STOCK_OPENING`(경로), 소수점 계약 가드 테스트의 경로(`materials.stockOpening`, `materials.stockStatus`), 프론트 테스트 17개 안팎, 백엔드 테스트 9개, `scripts/capture-stock-*.mjs`.
- 변경이력 공통 코드 `CHANGE_MODULE`에는 `STOCK`이 없고 `STOCK_OPENING`의 상위가 `MATERIALS`다. 신규 모듈에 맞춰 `STOCK` 항목 추가와 상위 연결 변경이 필요하다(CHANGE_DOC_TYPE 상위 연결은 `20261208_1000/1001` 스크립트 방식을 따른다).
- 권한·즐겨찾기는 `menu_id`로만 연결된다(`tb_role_menu_permission`, `tb_menu_permission`, `tb_user_menu_favorite`에 `menu_code`·`module_id` 컬럼 없음). 모듈 단위 권한 테이블은 없고, 프론트는 메뉴 트리에서 모듈을 만든 뒤 `tb_module`의 `moduleUrl`(없으면 이름·코드)로 이름·아이콘만 덧붙인다. 따라서 새 메뉴에 권한 행을 복제하고 즐겨찾기를 새 `menu_id`로 옮기면 되며(7.3) 모듈 권한 seed는 필요 없다. `tb_module` STOCK 행은 `moduleUrl=/stock`으로 맞춰야 이름·아이콘이 붙는다.
- `DashboardContent.tsx`의 모듈별 분기 중 재고 관련은 `materials` 분기 안의 4개 화면뿐이다(`opening-create`, `opening-status`, 마감, `onhand-status`). 페이지 키는 메뉴 URL 마지막 경로이며 `stock`이라는 페이지 키는 현재 없다(그룹 URL `/stock/stock`과 충돌 없음, 빌더가 구현 시 재확인).
- STOCK-002 후보 예비 조사(위 텍스트 기준) 결과 8건: 가입고 상세 INSERT 1, 출고 상세 INSERT·UPDATE 2, 입고 상세 INSERT 1, 기초재고 상세 INSERT 1, `stock/ledger` 엔진 3(1단계 허용 위치). 즉 연계 대상은 입고·출고·기초재고이고 면제 후보는 가입고 1건뿐이라 오탐이 적다.
- 변경이력 조회는 `module_cd`를 조건으로 쓰고(`EgovSystemChangeHistory`, `h.module_cd = #{moduleCd}`) 테이블은 "추가만 한다" 원칙이다. 개발 DB의 `STOCK_OPENING` 이력은 `MATERIALS`로 저장된 1행이다. 모듈 코드를 `STOCK`으로 바꾸면 옛 이력이 조회에서 빠진다(결정 필요, 10절).
- Java 8 호환 규칙(백엔드), DB 변경은 `db/migrations` 절차(스크립트 제시 → 오너 확인 → `scripts/apply-migration.sh … --confirmed`)와 `docs/database`·`backend/DATABASE` 날짜별 이력 세트(SQL·변경 이력·롤백)를 지킨다.
- 소스 경로 규칙: 프론트 `pages/stock/...`, 백엔드 `let/stock/...`, Mapper `mapper/let/stock/...`, 테스트 `test/java/.../let/stock/...`. Bean·Mapper 이름·SQL id를 경로에 맞추려고 임의 변경하지 않는다(단 FQCN과 Mapper type 참조는 함께 갱신).

## 7. 작업 1 설계: 재고관리 모듈 분리

### 7.1 경로 매핑 (제 판단, 하위 구조는 기존 역할별 폴더 유지)
| 구분 | 현재 | 이동 후 |
|------|------|---------|
| 프론트 | `pages/materials/stock/{closing,opening/create,opening/status,status}` | `pages/stock/{closing,opening/create,opening/status,status}` |
| 백엔드 | `let/materials/stock/{closing,opening,status}` | `let/stock/{closing,opening,status}` (기존 `let/stock/ledger`와 같은 깊이) |
| Mapper | `mapper/let/materials/stock/...` | `mapper/let/stock/...` |
| 테스트 | `.../let/materials/stock/...`, `frontend/tests/stock-*.test.*` | `.../let/stock/...`, 파일 위치는 현행 유지하고 import만 갱신 |

### 7.2 URL·API (제 판단)
| 화면 | 새 URL | 새 API |
|------|--------|--------|
| 기초재고등록 | `/stock/opening-create` | `/api/v1/stock/openings` |
| 기초재고현황 | `/stock/opening-status` | (같은 API) |
| 재고현황 | `/stock/onhand-status` | `/api/v1/stock/status` |
| 재고입출마감 | `/stock/closing` | `/api/v1/stock/closings` |

화면 하위 경로와 서브 경로(`/{id}`, `/ledger`, `/validate-import`)는 그대로 유지한다. 그룹 `재고관리`의 URL은 `/stock/stock`로 한다(제 판단: 화면 URL에서는 그룹 단계를 생략해 짧게 유지).

### 7.3 모듈·메뉴 seed (개발 DB 먼저, 중앙 DB는 별도 절차)
1. `tb_module`에 `STOCK`(재고관리, `module_url=/stock`) 행을 테넌트별로 INSERT. 아이콘·정렬 순서는 빌더가 기존 값과 겹치지 않게 정한다.
2. 새 메뉴 5행 INSERT: 모듈 STOCK 아래 그룹 `재고관리`와 화면 4개. `menu_code`는 `STOCK_*`, `menu_url`은 7.2, 아이콘·정렬·설명은 옛 메뉴 값을 그대로 가져온다(`INSERT ... SELECT`).
3. 권한 복제: 옛 메뉴의 `tb_role_menu_permission`, `tb_menu_permission` 행을 새 메뉴 `menu_id`로 복제한다(옛 `20261207_1501` seed가 쓰던 방식).
4. 즐겨찾기 이관: `tb_user_menu_favorite.menu_id`를 옛 메뉴에서 새 메뉴로 UPDATE한다(`favorite_nm`·폴더 유지). 즐겨찾기 폴더가 옛 메뉴를 참조하는 곳이 있으면 함께 확인한다.
5. 옛 메뉴 5행 삭제: 권한·즐겨찾기 이관이 끝난 것을 사전 점검으로 확인한 뒤 삭제한다. 옛 권한 행은 삭제 전에 FK 순서를 지켜 먼저 지운다. 롤백을 위해 삭제 전 옛 메뉴·권한 행을 백업 테이블에 보관한다(`tb_item_partner_price_common_bak_20261123` 전례를 따르고, 운영 확인 후 삭제 가능으로 표기).
6. `CHANGE_MODULE`에 `STOCK`(재고관리) 추가, `CHANGE_DOC_TYPE.STOCK_OPENING`의 상위를 `STOCK`으로 변경, 기존 `STOCK_OPENING` 변경이력의 `module_cd`를 `MATERIALS` → `STOCK`으로 일회성 UPDATE(10절 결정 1).
7. 재실행해도 안전(idempotent), `current_database()` 확인, 사전 점검, 롤백 스크립트 세트를 갖춘다. 적용 전 스크립트를 보여주고 오너 확인을 받는다.
8. 적용 후 읽기 전용 MCP로 확인한다: 새 메뉴의 역할별 권한 행 수 = 이동 전 옛 메뉴의 권한 행 수, 즐겨찾기 행 수 불변, 옛 `MATERIALS_STOCK*` 행 0건, 새 메뉴 5행 존재.

### 7.4 공통화(동작 불변)
- `readLinkedId`를 `shared`의 적절한 위치(기존 공통 유틸 관례를 따름)로 옮기고 4곳이 같은 함수를 쓴다. 입고·출고 현황이 `stock` 화면을 import하지 않게 한다.
- 이 밖에 이동으로 드러난 `materials`↔`stock` 간 직접 import가 있으면 같은 방식으로 정리한다(빌더가 `grep`으로 전수 확인).

### 7.5 검증
- 기존 프론트·백엔드 stock 테스트가 **로직 변경 없이** 경로·URL 문자열만 갱신해서 통과.
- `npm run lint`, `typecheck`, `build`, `test:ci`, `ci:rules`와 백엔드 `mvn test`(`scripts/`) 통과. Java 8 호환 검사 포함.
- 개발 서버에서 4개 화면이 새 메뉴·URL로 열리고 저장·조회가 동작하는 것을 스크린샷으로 기록(`docs/result/YYYYMMDD/<영문-slug>`).
- 이동 전후 `tb_role_menu_permission` 행 수와 `tb_stock_onhand` ↔ `tb_stock_ledger` 합계가 같다.

## 8. 작업 2 설계: 재고 연계 CI 규칙

- 위치: `frontend/scripts/ci-rules/rules/STOCK-001.mjs`, `STOCK-002.mjs`(기존 UI-008처럼 Java·XML 교차 분석), 면제 파일 `stock-exemptions.json`, `catalog.json`·`rules.config.json`·`docs/ci/ci-rules.md` 갱신.
- 판별은 문장 본문의 SQL 동사 기준이다(4.3 참고). 후보 판별 후 호출 추적은 Mapper namespace → Mapper 인터페이스 → 그것을 쓰는 ServiceImpl/Recorder 순서로 하며, 현재 정상 코드 3곳(입고·출고·기초재고)이 모두 `StockLedgerService`를 쓴다.
- 실행: 기존 `npm run ci:rules`(프론트 CI의 `rules` 잡)에 포함된다. 규칙은 Mapper XML에서 **쓰기 문장 단위**로 판별한다(읽기 참조와 구분. `Location`·`SystemPolicy` Mapper가 `tb_stock_*`를 문자열로만 언급하는 것은 쓰기가 아님).
- 도입 시점에 현재 코드를 전수 통과시키고, 통과가 안 되는 기존 항목이 있으면 기준선(baseline)에 동결한다. 면제 사유는 필수.
- 규칙 자체의 테스트: 위반·통과·면제 사례를 담은 픽스처로 규칙 단위 테스트를 둔다(기존 규칙의 테스트 방식을 따름).

## 9. 빌더에게 남기는 것

- 새 모듈의 아이콘·정렬 순서, 그룹 `menu_code` 이름의 세부 철자.
- 소수점 계약 키(`materials.stockOpening` 등)를 `stock.*`로 바꿀지: 비용이 작으면 일관성을 위해 바꾸고, 크면 경로만 갱신하고 이유를 결과 문서에 적는다.
- 저장된 옛 URL 조사: `tb_notification`, `tb_common_share_link.payload`, 변경이력·댓글 링크, 푸시 등에 `/materials/stock/...`가 저장돼 있으면 일회성 데이터 갱신 스크립트를 같은 마이그레이션 세트로 만든다(없으면 없다고 결과에 기록).
- 중앙 DB용 스크립트 적용은 `scripts/apply-central-migration.sh` 절차를 따른다.
- STOCK-002의 "같은 업무 서비스 계층에서 호출" 판별 세부(Mapper → Mapper 인터페이스 → ServiceImpl/Recorder 추적 방식).

## 10. 결정 결과 (빌더 검토 질문에 대한 답)

1. **기존 변경이력의 모듈 코드**: 일회성 UPDATE로 `MATERIALS` → `STOCK` 변경(롤백 스크립트 포함). 제 판단이며 사용자가 따로 답하지 않았으므로 이 문서 승인 때 함께 확인받는다. 추가 전용 원칙의 예외지만 분류값만 바꾸고 이력 내용은 그대로다. 중앙 DB 건수는 적용 전에 읽기 전용으로 확인해 7.3에 기록한다.
2. **중앙 DB 적용 범위**: 이번 작업은 개발 DB 적용과 중앙 DB용 스크립트 준비까지다(제 판단). 중앙 DB 적용은 `scripts/apply-central-migration.sh` 절차에 따라 오너가 별도로 확인할 때 한다. 코드와 seed가 어긋나는 구간이 없도록 결과 문서에 "코드 배포와 seed 적용을 같은 시점에 한다"고 적는다.
3. **옛 URL·API 외부 소비자**: 없음(사용자 확인). 호환·리다이렉트 없이 한 번에 변경한다.
4. **옛 메뉴 처리**: 새로 생성 + 옛 메뉴 삭제(사용자 결정, 4.2).

## 11. 소수점 정책 정정 (2026-12-09, 사용자 결정)

재고관리 모듈은 소수점 정책 `GRID_DECIMAL_STOCK`(수량 최대 6자리, 있을 때만 표시)을 가진다. 연계로 들어오는 재고는 업무 값이 그대로 기록되고(재고 엔진 무반올림), 재고 정책은 재고 화면 표시와 직접 등록(기초재고)에만 쓴다. 정책 저장 시 재고 수량 자릿수와 구매자재·영업관리·생산관리 수량 자릿수의 양방향 하한 검증을 한다. 이 문서의 8절 이전에서 소수점을 `MATERIALS`에 묶는다고 본 부분은 이 절이 대체한다. 상세는 [재고 소수점 정책 사양](../../spec/20261209/20261209_001_재고소수점정책_상세사양서.md).
