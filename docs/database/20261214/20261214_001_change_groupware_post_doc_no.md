# 그룹웨어 글 문서번호(doc_no) 추가 변경 이력

- 날짜: 2026-12-14
- 상태: **미적용(오너 확인 대기)** — 에이전트는 중앙 DB에 접속·적용하지 않는다.
- 스크립트: `20261214_001_add_groupware_post_doc_no.sql` / 롤백 `20261214_001_rollback.sql` (`db/migrations/20261214_1000_*`와 동일)
- 설계: `docs/superpowers/specs/2026-12-14-groupware-document-enhancement-design.md` §4.2

## 변경 내용

| 대상 | 변경 |
|---|---|
| `tb_board_post` | `doc_no varchar(30)` NULL 추가, 부분 UNIQUE `uq_board_post_doc_no (tenant_id, doc_no) WHERE doc_no IS NOT NULL` |
| `tb_groupware_workspace_post` | 동일 컬럼·`uq_workspace_post_doc_no` |
| 기존 데이터 | 테넌트·종류·작성일별 작성 순서로 `NT-`/`AR-`/`WS-YYYYMMDD-NNNN` 채움(삭제 행 포함) |
| `tb_id_sequence` | `NOTICE_POST_NO`, `ARCHIVE_POST_NO`, `WORKSPACE_POST_NO`를 날짜별 건수까지 선반영 |

## 영향 범위

- 작성 시점 확인 건수: 공지 88, 자료실 11, 협업공간 37(적용 전 다시 확인).
- 컬럼은 NULL 허용: 적용과 백엔드 배포 사이 기존 서버가 번호 없이 INSERT해도 실패하지 않는다. 전부 채워진 것을 확인한 뒤 NOT NULL 전환은 후속.
- **적용 순서: 이 스크립트 적용 → 백엔드 배포**(역순이면 새 코드의 INSERT가 `doc_no` 컬럼 부재로 실패).

## 롤백

`20261214_001_rollback.sql`: 인덱스·채번 키 행·컬럼 삭제. 컬럼 삭제 시 부여된 번호가 사라지므로 번호를 화면·이력에 이미 쓰고 있으면 사전 백업이 필요하다.

## 적용 후 확인(오너 적용 뒤, 읽기 전용 MCP)

`doc_no IS NULL` 0건, `(tenant_id, doc_no)` 중복 0건, 종류별 건수 일치, `tb_id_sequence` 세 키 존재.
