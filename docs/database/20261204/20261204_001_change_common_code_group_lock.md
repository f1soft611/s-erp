# 2026-12-04 공통코드 그룹 잠금 컬럼 추가

- **변경 내용:** `tb_common_code_group.code_lock_yn CHAR(1) NOT NULL DEFAULT 'N'` 컬럼과 CHECK 제약(`ck_common_code_group_code_lock`, 'Y'/'N')을 추가한다.
- **적용 대상 테이블:** `tb_common_code_group`
- **영향 범위:** 기존 모든 그룹은 'N'(잠금 없음)이 되어 동작 변화가 없다. 'Y' 그룹은 서버가 상세코드 추가/삭제/코드·사용여부·상위코드 변경과 그룹 삭제/코드 변경/비활성화를 409로 거부한다. 이름·정렬순서·약어·비고 수정은 허용한다. 값은 화면·API로 변경할 수 없고 날짜별 SQL로만 지정한다.
- **DB 확인:** 작성 시점(2026-12-04 초반)에는 읽기 전용 MCP `describe_table(tb_common_code_group)`로 `code_lock_yn` 컬럼이 없음을 확인했다. 이후 같은 MCP로 다시 조회한 결과 컬럼 `code_lock_yn`과 CHECK `ck_common_code_group_code_lock`이 업무 DB에 존재하고 잠금(`Y`) 그룹은 0건이다. 적용 주체는 확인하지 못했다(이 작업에서 업무 DB를 수정하지 않았다).
- **멱등성:** `ADD COLUMN IF NOT EXISTS`, 제약은 존재 확인 후 추가. 재실행해도 안전하다.
- **롤백 여부:** 가능(`20261204_001_rollback.sql`). 컬럼 삭제이므로 잠금 지정 값은 사라진다.
- **적용 상태:** 업무 DB 적용 확인됨(적용 주체 미확인, 위 MCP 조회 기준). 잠금 지정 시드는 별도 날짜별 SQL로 한다.
