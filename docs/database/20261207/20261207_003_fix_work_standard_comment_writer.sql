-- 20261207_003 작업표준서 시스템 댓글 작성자 보정
-- 작업표준서 이력 댓글이 작성자를 사용자 ID(예: '1')로 저장해 댓글의 이름·프로필 사진 조인이 실패했다.
-- 다른 업무와 같이 로그인 코드(tb_login_account.login_code)와 사용자명(tb_user.user_nm)으로 보정한다.
-- 대상: owner_type = 'WORK_STANDARD' 이면서 writer_id 가 사용자 ID로 해석되고 로그인 코드로는 해석되지 않는 행.
BEGIN;

UPDATE tb_common_comment c
   SET writer_id = la.login_code,
       writer_name = COALESCE(NULLIF(u.user_nm, ''), la.login_code)
  FROM tb_user u
  JOIN tb_login_account la
    ON la.login_id = u.login_id
   AND la.tenant_id = u.tenant_id
 WHERE c.owner_type = 'WORK_STANDARD'
   AND c.writer_id ~ '^[0-9]+$'
   AND u.tenant_id = c.tenant_id
   AND u.user_id = c.writer_id::bigint
   AND NOT EXISTS (
         SELECT 1 FROM tb_login_account x
          WHERE x.tenant_id = c.tenant_id AND x.login_code = c.writer_id);

COMMIT;
