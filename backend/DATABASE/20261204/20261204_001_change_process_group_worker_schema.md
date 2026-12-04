# 작업장별 작업자 매핑 테이블 추가

- 날짜: 2026-12-04
- 대상: `tb_process_group_worker`(신규), 참조 `tb_process_group`, `tb_user`, `tb_tenant`
- 내용: 작업장(`tb_process_group`)에 소속 작업자(`tb_user`)를 등록하는 매핑 테이블을 추가한다. `team_leader`(조장)는 제한 없이 여러 명 체크할 수 있다. `sort_seq`는 화면 표시 순서.
- 제약: `UNIQUE (tenant_id, group_id, user_id)`로 같은 작업장에 같은 작업자 중복 등록을 막는다. `(tenant_id, group_id)` 복합 FK는 `tb_process_group_process`와 같은 패턴. `user_id`는 `tb_purchase_request_hd.requester_id` 사례처럼 단일 컬럼 FK만 건다.
- 영향: 신규 테이블이라 기존 데이터·기능에 영향 없음.
- 스크립트: [20261204_001_create_process_group_worker.sql](20261204_001_create_process_group_worker.sql). 이미 테이블이 있으면 중단한다.
- 롤백: [20261204_001_rollback_process_group_worker.sql](20261204_001_rollback_process_group_worker.sql). 데이터가 있으면 중단한다.
- 확인 범위: 읽기 전용 MCP로 `tb_process_group`(`UNIQUE(tenant_id, group_id)` 존재), `tb_user`(PK `user_id`, FK 패턴), 관련 FK 네이밍을 확인했다. 실제 DB에는 적용하지 않았다.
