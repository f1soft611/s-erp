# 20261209_001 재고관리 소수점 정책 시드

- 날짜: 2026-12-09
- 변경 내용: `tb_system_policy`에 `GRID_DECIMAL_STOCK` 행 추가(수량·단가·금액 모두 6자리, 0 표시 AUTO, HALF_UP, 시스템 필수 `Y`).
- 적용 대상 테이블: `tb_system_policy`(행 추가만, 스키마 변경 없음)
- 영향 범위: 재고 화면 표시와 기초재고 서버 검증이 `GRID_DECIMAL_STOCK`을 읽는다. 정책 저장 시 구매자재·영업·생산 수량 자릿수와 양방향 검증.
- 롤백: `20261209_001_rollback_grid_decimal_stock_policy.sql` (코드를 먼저 되돌린 뒤 실행)
- 스크립트: `20261209_001_seed_grid_decimal_stock_policy.sql`(중앙 DB `s-erp_central` 가드). 원본은 `db/migrations/20261209_1000_seed_grid_decimal_stock_policy.sql`(롤백 `..._rollback.sql`)
- 적용 상태: 중앙 DB(`s-erp_central`)에 오너가 적용(읽기 전용 MCP로 확인: 테넌트 1에 1행, 값 6/6/6 AUTO). 개발 DB(`s-erp_central_dev`)는 사용하지 않는다(오너 확인). `APPLIED*.md` 기록 없음
