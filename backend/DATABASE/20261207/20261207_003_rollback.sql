-- 20261207_003 롤백: 보정한 작업표준서 시스템 댓글 작성자를 사용자 ID 표기로 되돌린다.
-- 보정 전에는 writer_id, writer_name 모두 사용자 ID 문자열이었다.
BEGIN;

UPDATE tb_common_comment c
   SET writer_id = u.user_id::text,
       writer_name = u.user_id::text
  FROM tb_user u
  JOIN tb_login_account la
    ON la.login_id = u.login_id
   AND la.tenant_id = u.tenant_id
 WHERE c.owner_type = 'WORK_STANDARD'
   AND c.comment_type = 'SYSTEM'
   AND c.tenant_id = u.tenant_id
   AND c.writer_id = la.login_code;

COMMIT;
