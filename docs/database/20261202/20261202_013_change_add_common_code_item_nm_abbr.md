# 20261202_013 공통코드 상세 약어(item_nm_abbr) 컬럼 추가

- 날짜: 2026-12-02
- 변경 내용: `tb_common_code_item.item_nm_abbr VARCHAR(100) NULL` 추가(상세코드명 약어, 선택 입력)
- 적용 대상 테이블: `tb_common_code_item`
- 화면 표시 위치: 공통코드 관리 화면의 상세코드 그리드에서 정렬순서와 비고 사이(DB 물리 컬럼 순서는 테이블 끝에 추가, 화면 노출 순서만 정렬순서-비고 사이로 둔다)
- 영향 범위: 공통코드 상세 목록/단건 응답에 `itemNmAbbr` 필드 추가, 배치 저장(`save-batch`)·단건 생성/수정 API 모두 반영
- 롤백: `20261202_013_rollback_add_common_code_item_nm_abbr.sql`(컬럼 삭제)
- 멱등성: `IF NOT EXISTS`/`IF EXISTS`라 재실행해도 안전하다.
- 이 스크립트는 작성 시점에 실제 DB에 적용하지 않았다.
