# tb_menu 플랫폼 전용 표시 컬럼 추가

- 날짜/작업: 2026-12-01 / 006. 근거: `docs/spec/20261201/20261201_008_환경설정_메뉴권한전환_상세사양서.md` 3절. 대상 DB는 `s-erp_central`.
- 변경 내용: `tb_menu.platform_only_at CHAR(1) NOT NULL DEFAULT 'N'`과 CHECK `ck_menu_platform_only_at`('Y'/'N')를 추가하고, `menu_url='/settings/system/modules'`(모듈관리) 행을 `'Y'`로 갱신한다.
- 적용 대상 테이블: `tb_menu`.
- 영향 범위: 기존 행은 모두 `'N'`(모듈관리만 `'Y'`). 백엔드는 이 컬럼으로 비플랫폼 사용자의 메뉴 노출·권한 저장 대상을 제한한다. 하드코딩된 모듈관리 URL 판정을 대체한다.
- 적용 전제: 승인된 DB에 적용. 재실행해도 결과는 같다(멱등).
- 롤백: `20261201_006_rollback_menu_platform_only_flag.sql`. 모듈관리 외 `'Y'` 행이 있으면 중단한다.
- MCP 확인(2026-12-01): `describe_table`로 `tb_menu`에 `platform_only_at`이 없음을 확인했다. 메뉴 행 중 `menu_url`이 `/settings`로 시작하는 7건만 조회했고 테넌트 데이터는 조회하지 않았다.
- 미적용 사항: 이 작업에서 SQL을 실행하지 않았다(MCP는 읽기 전용). 이후 리뷰 시점(2026-12-01) 읽기 전용 MCP 조회로 central DB에는 이미 반영돼 있음을 확인했다(적용 주체·시점 미확인). 다른 테넌트 DB는 별도 적용이 필요하다.
- 사본: `backend/DATABASE/20261201`에 동일 파일 유지.
