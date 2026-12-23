# 자료실 파일 즐겨찾기 테이블 추가

- 이슈: #241
- 상태: 개발 DB 미적용 (오너 확인 대기)
- 스크립트: `20261223_001_create_archive_file_favorite.sql` / 롤백 `..._rollback.sql` (적용 파일은 `db/migrations/20261223_1000_*`)
- 변경: 신규 `tb_archive_file_favorite(tenant_id, user_id, file_id, created_at)`, PK(tenant_id,user_id,file_id)
