# 20261207_003 작업표준서 댓글 작성자 보정

- 날짜: 2026-12-07
- 변경 내용: `tb_common_comment`의 `owner_type='WORK_STANDARD'` 시스템 댓글 작성자(`writer_id`, `writer_name`)를 사용자 ID에서 로그인 코드·사용자명으로 보정한다. 스키마 변경은 없다.
- 원인: 작업표준서 서비스가 이력 기록 작성자로 사용자 ID를 넘겨 댓글이 `writer_id='1'`로 저장됐다. 공통 댓글은 `login_code`로 이름·프로필 사진을 조인하므로 표시되지 않았다. 코드는 `WorkStandardServiceImpl.historyActor`로 로그인 코드를 넘기도록 수정했다(신규 건).
- 적용 대상 테이블: `tb_common_comment`(WORK_STANDARD 행만)
- 영향 범위: 작업표준서 상세 댓글 영역의 작성자명·프로필 사진. 업무 데이터 변경 없음. 이미 로그인 코드로 해석되는 행은 건드리지 않는다.
- 롤백 여부: `20261207_003_rollback.sql`로 사용자 ID 표기로 되돌릴 수 있다. 롤백은 SYSTEM 댓글만 대상으로 한다.
- 실행 상태: 작성만 했고 어느 DB에도 실행하지 않았다.
