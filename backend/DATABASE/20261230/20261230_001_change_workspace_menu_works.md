# 협업공간 → Works 명칭 변경 seed

- 날짜: 2026-12-30
- 내용: GW_WORKSPACE 메뉴명 `협업공간` → `Works`, CHANGE_DOC_TYPE 의 WORKSPACE_POST 이름 `협업공간 글` → `Works 글`
- 대상 테이블: `tb_menu`, `tb_common_code_item` (스키마 변경 없음)
- 영향 범위: 메뉴·변경 이력 문서 종류 표시명. URL, 메뉴 코드, 권한은 그대로
- 상태: 미적용 (중앙 DB는 오너가 적용)
- 테넌트 DB: `V3__rename_workspace_to_works.sql` (배포 후 테넌트관리의 일괄 마이그레이션)
- 롤백: `20261230_001_rollback.sql` (중앙 DB만. 테넌트 DB는 새 V 파일이 필요)
