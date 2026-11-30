# 협업공간 백엔드 연동 스키마 변경 이력 (초안)

- 상태: **초안(미적용, 검토 대기)**. 사양서 7절 결정 사항(D1~D15) 확정 전이다. 확정 내용에 따라 테이블 이름·컬럼이 바뀔 수 있다.
- 작성일: 2026-11-30
- 근거: [상세사양서 20261130_001](../../spec/20261130/20261130_001_협업공간_백엔드연동_상세사양서.md) 2절
- 변경 내용: 그룹웨어 협업공간의 방·칸반 컬럼·권한 그룹·구성원·글 테이블 5개를 신설한다.

| 테이블 | 용도 |
|---|---|
| `tb_groupware_workspace_room` | 협업방(이름, 기본 보기) |
| `tb_groupware_workspace_column` | 칸반 컬럼(이름, 색, 순서, 소프트 삭제) |
| `tb_groupware_workspace_group` | 방 권한 그룹(read/write/admin) |
| `tb_groupware_workspace_member` | 그룹 구성원(사용자 `tb_user` 또는 부서 `tb_department`) |
| `tb_groupware_workspace_post` | 글(칸반 카드, 서식 본문) |

- 재사용(구조 변경 없음): `tb_common_comment`(owner_type `WORKSPACE`, 글 댓글), `tb_common_file`(owner_type `WORKSPACE` 글 첨부, `WORKSPACE_COMMENT` 댓글 첨부).
- 영향 범위: 신규 테이블만 추가한다. 기존 테이블 구조·데이터는 바꾸지 않는다. 메뉴(`GW_WORKSPACE`)는 [20261126_001](../20261126/20261126_001_change_workspace_menu_schema.md)에서 등록되어 있어 seed를 추가하지 않는다. 백엔드 공통 댓글·파일 API와 공통 Mapper는 협업공간 소유 유형을 차단하도록 코드가 바뀐다(스키마 변경 아님).
- 대상 테넌트: 전체(테이블 생성). 데이터 시드 없음.
- MCP 확인: `s-erp-postgresql-readonly`의 `list_tables`로 협업공간·`tb_groupware_*` 테이블이 없음을 확인했고, `describe_table`로 `tb_common_comment`, `tb_common_file`, `tb_common_comment_like`, `tb_board_post`, `tb_department`, `tb_login_account`, `tb_direct_message_thread`, `tb_drafting_work_category_authority`를, `query_readonly`로 `tb_user` 주요 컬럼·제약·인덱스·문자열 길이와 공통 테이블에서 사용 중인 소유 유형 종류를 확인했다. 테넌트 ID, 개인정보, 데이터 행은 조회하지 않았다.
- 적용 전 확인: 적용 직전 같은 MCP로 5개 테이블 부재, `tb_tenant(tenant_id)`·`tb_user(user_id)`·`tb_department(department_id)` PK를 다시 확인한다.
- 적용 후: `docs/database/db-schema.md`에 5개 테이블 항목과 변경 이력 줄을 추가한다(초안 단계에서는 갱신하지 않음).
- 롤백 여부: 제공함(`20261130_001_rollback.sql`). 승인 플래그가 필요하며, 공통 테이블에 협업공간 댓글·첨부가 있으면 중단한다. 그 행과 MinIO 객체 정리는 별도 승인 후 처리한다.

적용 SQL: `20261130_001_create_groupware_workspace_schema.sql`

롤백 SQL: `20261130_001_rollback.sql`
