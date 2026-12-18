# 구매 종합캘린더 메뉴 seed 변경 이력

- 작성일: 2026-12-18
- 스크립트: [20261218_001_seed_purchase_calendar_menu.sql](20261218_001_seed_purchase_calendar_menu.sql)
- 롤백: [20261218_001_seed_purchase_calendar_menu_rollback.sql](20261218_001_seed_purchase_calendar_menu_rollback.sql)
- 근거: `docs/superpowers/specs/2026-12-18-purchase-calendar-design.md` (저장소 루트 기준 경로 — 이 사본은 `backend/DATABASE/`에 있어 상대 링크로 연결할 수 없음, 원본은 `docs/database/20261218/20261218_001_change_purchase_calendar_menu.md` 참고)

## 내용
- `tb_menu`에 `PURCHASE_CALENDAR`(구매 종합캘린더, `/materials/purchase-calendar`) 최상위 메뉴 추가.
- `tb_menu_permission`·`tb_role_menu_permission`은 `MATERIALS_ORDER_STATUS`(발주현황)의 행을 그대로 복제.

## 적용 상태
- **미적용.** 중앙 DB 오너가 직접 실행한다(에이전트는 실행하지 않음). 적용 전에는 메뉴가 보이지 않지만 화면 코드는 `/materials/purchase-calendar`로 직접 접근 가능하다.
