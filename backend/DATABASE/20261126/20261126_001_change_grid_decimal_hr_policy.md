# 20261126_001 인사관리 그리드 소수점 정책 시드 변경 이력

- 날짜: 2026-11-26
- 변경 내용: 인사관리 모듈용 `GRID_DECIMAL_HR` 정책을 `tb_system_policy`에 추가한다. 값은 number(수량) 0자리, decimal(단가) 1자리, currency(금액) 0자리이고 반올림은 HALF_UP, 0 표시는 FIXED다. 형식은 기존 모듈 정책(`GRID_DECIMAL_SALES` 등)과 같은 객체 값이며 `value_type=NUMBER`, 범위 0~6, 단위 "자리"다.
- 적용 대상 테이블: `tb_system_policy` (데이터만 추가, 스키마 변경 없음)
- 영향 범위: 정책 관리 화면의 소수점 관리 목록에 "인사관리 소수점 자릿수"가 추가된다. `GET /api/v1/system/policies/grid-decimals`가 HR 규칙을 함께 내려준다. 인사관리 화면의 숫자 컬럼은 이 정책을 따른다(계약 JSON 적용은 별도 작업).
- 재실행: `tb_module`의 사용 중 HR 모듈이 있는 테넌트만 대상이며, 이미 정책이 있으면 건너뛴다.
- 롤백: `20261126_001_rollback_grid_decimal_hr_policy.sql` (`GRID_DECIMAL_HR` 삭제)
- MCP 확인(`s-erp-postgresql-readonly`, 적용 전): `tb_module`에 테넌트 1의 `HR`(인사관리, 사용) 확인, `GRID_DECIMAL_HR` 정책 없음 확인. 기존 모듈 정책 행의 컬럼 값(`category_nm` 소수점 관리, `value_type` NUMBER, 0~6, 자리)을 확인하고 같은 형식으로 작성했다. 적용 후 확인은 사용자가 SQL 적용한 뒤 진행한다.
- 참고: 기존 정책 행의 설명(`policy_dc`)은 모두 "영업관리 모듈 ..."로 저장돼 있다. 이 시드는 인사관리 설명으로 작성했다.
