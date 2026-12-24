-- 20261224_1000 나의 담당업무 위젯 설정 테이블 tb_user_dashboard_widget 생성
-- 목적: 사용자별 위젯 활성 여부와 배치 좌표를 저장한다.
-- 설계: docs/spec/20261224/20261224_005_담당업무_위젯설정_상세사양서.md
-- 대상 테이블: tb_user_dashboard_widget(신규)
-- 영향 범위: 신규 테이블 1개. 기존 테이블·데이터 변경 없음.
-- 선행 스크립트: 없음. 미적용 상태에서는 화면이 기본 배치로 열리고 위젯 설정이 비활성화된다.
-- 적용: 오너가 직접 적용한다.
-- 롤백: 20261224_1000_create_user_dashboard_widget_rollback.sql (저장된 위젯 설정이 사라진다)
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $pre$
BEGIN
    IF to_regclass('public.tb_user_dashboard_widget') IS NOT NULL THEN
        RAISE EXCEPTION 'tb_user_dashboard_widget이 이미 있습니다. 중단합니다.';
    END IF;
END
$pre$;

CREATE TABLE public.tb_user_dashboard_widget (
    tenant_id  bigint      NOT NULL,
    user_id    bigint      NOT NULL,
    widget_key varchar(60) NOT NULL,
    pos_x      smallint    NOT NULL,
    pos_y      smallint    NOT NULL,
    enabled_yn char(1)     NOT NULL DEFAULT 'Y',
    updated_at timestamp   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_tb_user_dashboard_widget PRIMARY KEY (tenant_id, user_id, widget_key),
    CONSTRAINT chk_tb_user_dashboard_widget_pos CHECK (pos_x BETWEEN 0 AND 2 AND pos_y BETWEEN 0 AND 199),
    CONSTRAINT chk_tb_user_dashboard_widget_enabled CHECK (enabled_yn IN ('Y', 'N'))
);

COMMENT ON TABLE public.tb_user_dashboard_widget IS '사용자별 나의 담당업무 위젯 설정(활성 여부·배치)';
COMMENT ON COLUMN public.tb_user_dashboard_widget.user_id IS '사용자 PK(LoginVO.getUniqId())';
COMMENT ON COLUMN public.tb_user_dashboard_widget.widget_key IS '프론트 위젯 목록의 키';
COMMENT ON COLUMN public.tb_user_dashboard_widget.pos_x IS '3칸 격자의 가로 위치(0~2)';
COMMENT ON COLUMN public.tb_user_dashboard_widget.pos_y IS '격자의 세로 위치(0부터)';
COMMIT;
