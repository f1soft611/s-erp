# 20261207_005 재고입출마감 테이블·메뉴

- 상태: 개발 DB 적용 완료(2026-12-07, s-erp_central_dev). MCP로 메뉴 1건·권한 8행 확인.
- 변경: 신규 테이블 `tb_stock_closing`(추가 전용 마감 이력), 메뉴 `MATERIALS_STOCK_CLOSING`(재고입출마감, `/materials/stock/closing`)과 역할 권한(기초재고등록 권한 복제).
- 영향 범위: 신규 테이블 1개와 메뉴·권한 행. 기존 테이블 구조 변경 없음. 마감 지정 전까지 입출고 동작은 그대로다.
- 롤백: `20261207_006_rollback_stock_closing_menu.sql`, `20261207_006_rollback_stock_closing.sql`(이력이 있으면 중단).
- 근거: docs/spec/20261207/20261207_008_재고입출마감_상세사양서.md
