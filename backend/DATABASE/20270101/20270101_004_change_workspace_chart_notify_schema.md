# Works 방 차트·알림

- 날짜: 2027-01-01
- 내용: `tb_groupware_workspace_chart_dt`·`tb_groupware_workspace_notify_dt` 신규, `..._room.notify_yn` 추가, 기본 보기에 `grid`·`gantt`, 알림 허용 조합에 `WORKSPACE_POST_CHANGED`
- 영향 범위: Works 방 조회·저장, 알림함. **차트·알림 서버 코드보다 먼저 적용해야 한다**
- 롤백: 가능(차트 설정·방 알림 삭제, 표·간트 기본 보기는 피드로)
- 확인 근거: 중앙 DB 읽기 전용 MCP로 현재 알림 제약(8개 조합, `TODO_REMINDER` 포함)과 기본 보기 제약을 확인
- 적용 상태: 중앙 DB 적용 확인(2027-01-01, 읽기 전용 MCP)
