# 에디터 투표·설문

- 날짜: 2027-01-01
- 상태: 미적용. 스크립트를 보여 주고 오너 확인 후 `scripts/apply-migration.sh db/migrations/20270101_1600_create_groupware_poll.sql --confirmed`로 적용한다
- 대상(모두 신규): `tb_groupware_poll_hd`, `tb_groupware_poll_question_dt`, `tb_groupware_poll_option_dt`, `tb_groupware_poll_response_hd`, `tb_groupware_poll_answer_dt`
- 내용: 에디터를 쓰는 글(전자결재 문서 `DOCUMENT`, 공지 `NOTICE`)에 붙이는 공통 투표·설문, 1인 1응답과 문항별 답. 대상 글과는 `owner_type`+`owner_id` 다형 연결이라 FK 없음
- 영향 범위: 기존 테이블·데이터 변경 없음. 적용 전에 새 백엔드를 띄우면 투표·설문 API(`/api/v1/groupware/polls`)만 실패한다
- 테넌트: `V20__create_groupware_poll.sql` (일괄 마이그레이션). 최신 main의 Works 마이그레이션 V14~V19 다음 번호
- 롤백: `20270101_008_rollback.sql` (모든 투표·설문과 응답이 사라진다)
- 설계: [상세사양서](../../../docs/spec/20270101/20270101_012_에디터_투표설문_상세사양서.md)