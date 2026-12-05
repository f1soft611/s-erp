# 거래처 세금계산서이메일 컬럼 추가 변경 이력

- 날짜: 2026-12-04
- 대상: `tb_customer_info`(컬럼 추가)
- 내용: 연락처 이메일(`email_address`)과 별도로 세금계산서 발행용 이메일(`tax_invoice_email`)을 추가한다.
- 영향: 기존 행은 모두 NULL. 신규 컬럼 추가라 기존 기능에 영향 없음.
- 스크립트: [20261204_005_add_customer_tax_invoice_email.sql](20261204_005_add_customer_tax_invoice_email.sql). 재실행해도 안전함(IF NOT EXISTS).
- 롤백: [20261204_005_rollback_customer_tax_invoice_email.sql](20261204_005_rollback_customer_tax_invoice_email.sql). 입력된 세금계산서이메일은 사라진다.
- 확인 범위: `tb_customer_info` 구조는 레거시(이 마이그레이션 폴더에 CREATE문 없음)라 읽기 전용 MCP로 컬럼 목록만 확인했다. 실제 DB에는 적용하지 않았다.
