# 20261202_001 이력관리 공통코드 시드

- 날짜: 2026-12-02
- 변경 내용: 이력관리 선택지용 공통코드 그룹 4개 시드(스키마 변경 없음, 데이터만 추가)
  - `CHANGE_ACTION` 변경 구분: CREATE 등록 / UPDATE 변경 / DELETE 삭제
  - `CHANGE_DOC_TYPE` 변경 이력 문서 종류: SALES_ORDER 수주
  - `MAIL_STATUS` 메일 발송 상태: REQUESTED 발송 요청 / SENT 발송 완료 / FAILED 발송 실패
  - `MAIL_TYPE` 메일 종류: DOCUMENT_SHARE 문서 공유
- 적용 대상 테이블: `tb_common_code_group`, `tb_common_code_item` (모든 테넌트, `module_cd = 'SETTINGS'`)
- 영향 범위: 이력관리 > 업무 변경 이력(구분·문서 종류), 메일 발송 이력(발송 상태·메일 종류) 선택박스와 그리드 표시명. 모듈 선택박스는 모듈관리 데이터를 그대로 사용하므로 시드 없음.
- 롤백: `20261202_001_rollback_history_common_codes.sql` (표식 `history-code-seed:20261202-001` 행만 삭제)
- 멱등성: `ON CONFLICT DO NOTHING`이라 재실행해도 기존 값을 바꾸지 않는다.
- 개발 규칙: `ChangeDoc` enum에 문서 종류를 추가하는 개발자는 `CHANGE_DOC_TYPE` 그룹에 같은 코드(enum 이름)의 항목을 공통코드로 등록해야 한다. 등록하지 않으면 목록에는 서버가 내려준 표시명이, 검색 선택지에는 나타나지 않는다.
