# 재고관리 모듈(STOCK) 신설과 재고 메뉴 이관

- 날짜: 2026-12-08
- 상태: 중앙 DB(`s-erp_central`)에 오너가 적용(2026-12-09 읽기 전용 MCP로 확인: 옛 메뉴 0행, 새 메뉴 5행 STOCK 모듈). 개발 DB(`s-erp_central_dev`)는 사용하지 않는다(오너 확인). 실행기를 거치지 않아 `APPLIED*.md`에 기록이 없다.
- 실행본: `db/migrations/20261208_1830_move_stock_menus_to_stock_module.sql`(중앙 DB `s-erp_central` 가드, 롤백 `..._rollback.sql`). 개발 DB는 사용하지 않아 개발용 사본은 두지 않는다(2026-12-09 정리).
- 이력본: [SQL](20261208_007_move_stock_menus_to_stock_module.sql), [롤백](20261208_007_rollback.sql)
- 스키마 변경: 없음(백업 테이블 3개 신설).

## 내용

구매자재(`MATERIALS`) 아래 재고관리 그룹과 화면 4개를 새 모듈 `STOCK`(재고관리, `/stock`) 아래 새 메뉴로 옮긴다.

| 옛 메뉴 코드 | 새 메뉴 코드 | 새 URL |
| --- | --- | --- |
| `MATERIALS_STOCK` | `STOCK_MANAGE` | `/stock/stock` |
| `MATERIALS_STOCK_OPENING_CREATE` | `STOCK_OPENING_CREATE` | `/stock/opening-create` |
| `MATERIALS_STOCK_OPENING_STATUS` | `STOCK_OPENING_STATUS` | `/stock/opening-status` |
| `MATERIALS_STOCK_STATUS` | `STOCK_STATUS` | `/stock/onhand-status` |
| `MATERIALS_STOCK_CLOSING` | `STOCK_CLOSING` | `/stock/closing` |

순서: DB 가드 → 사전 점검 → 옛 메뉴·권한 백업 → `tb_module` STOCK 추가(아이콘 `Inventory`, 정렬 7) → 새 메뉴 INSERT(옛 값 복사) → 역할·메뉴 권한 복제 → 즐겨찾기 이관 → 사후 점검(권한 행 수 일치, 옛 메뉴 즐겨찾기 0) → 옛 메뉴 삭제 → `CHANGE_MODULE`에 `STOCK`(정렬 25) 추가와 `CHANGE_DOC_TYPE.STOCK_OPENING` 상위 변경 → `tb_system_change_history`의 `STOCK_OPENING` 행 `module_cd`를 `MATERIALS` → `STOCK`으로 변경.

## 영향 범위(사전 조사, 읽기 전용 MCP 대상 = 중앙 DB)

- 옛 메뉴 5행, 역할 권한 44행, 메뉴 권한 0행, 옛 메뉴 즐겨찾기 0건(전체 즐겨찾기 9건), `STOCK_OPENING` 변경이력 2행(모두 `MATERIALS`).
- 저장된 옛 URL: 공유 링크 payload 0건, 변경이력 스냅샷 0건. 알림·푸시 테이블에는 URL 컬럼이 없다.
- 변경이력 `module_cd` 변경은 "추가만 한다" 원칙의 일회성 예외다. 조회가 `module_cd` 조건을 쓰므로 바꾸지 않으면 옛 기초재고 이력이 조회에서 빠진다. 이력 내용(스냅샷)은 바꾸지 않는다.
- 코드(새 URL·API·`ChangeDoc`/`CommentOwner` 경로, 프론트 라우팅)와 같은 시점에 반영해야 한다. 어긋나면 그 사이 재고 화면이 열리지 않는다.

## 롤백

`20261208_007_rollback.sql`: 백업 테이블에서 옛 메뉴·권한을 같은 `menu_id`로 복원하고 즐겨찾기를 되돌린 뒤 새 STOCK 메뉴·모듈·공통 코드를 제거하며 `module_cd`를 `MATERIALS`로 되돌린다. 백업 테이블이 없으면 중단한다. 백업 테이블은 운영 확인 후 수동으로 삭제한다. 롤백 후에는 코드도 이전 버전이어야 한다.

## 재실행

이미 이관된 뒤 다시 실행하면 변경 0건이다(옛 메뉴가 없고 백업이 있으면 통과, 새 행·권한·이력은 `ON CONFLICT`/조건으로 건너뜀).

## 중앙 DB

`db/migrations/20261208_1830_move_stock_menus_to_stock_module.sql`(롤백 `..._rollback.sql`)은 `s-erp_central` 가드 전용이다. 오너가 중앙 DB에 적용한 것을 2026-12-09에 확인했다(적용 경로·실행본은 기록되지 않음).
