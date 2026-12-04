# 2026-12-04 수주 라인 진행상태 공통코드 시드

- **변경 내용:** 활성 전 테넌트에 공통코드 그룹 `SALES_LINE_STATUS`(`code_lock_yn='Y'`)와 항목 6개(`대기` 10, `출하계획` 20, `부분출하` 30, `출하완료` 40, `명세서발행` 50, `매출마감` 60)를 등록한다. 항목 코드는 `tb_sales_order_dt.line_status`에 저장되는 한글 값과 같다. 생산 단계는 정렬순서 사이에 삽입한다.
- **적용 대상 테이블:** `tb_common_code_group`, `tb_common_code_item` (데이터 시드만, 스키마 변경 없음)
- **영향 범위:** 서버 재계산(`SalesLineStatusService`)의 상태값 기준이며 화면 상태 필터·표시명의 출처. 그룹은 잠겨(`code_lock_yn='Y'`) 화면·API로 상세코드를 바꿀 수 없다. 기존 데이터·동작 변화 없음.
- **전제:** `20261204_001`(code_lock_yn) 적용.
- **멱등성:** 그룹은 `ON CONFLICT (tenant_id, group_code) DO UPDATE SET code_lock_yn='Y'`, 항목은 `ON CONFLICT (group_id, item_code) DO NOTHING`. 격리 DB에서 2회 실행해 항목 12건(테넌트 2 × 6) 유지 확인.
- **롤백 여부:** 가능(`20261204_002_rollback.sql`). 항목→그룹 순 삭제, 수주 라인 값은 그대로 남는다. 격리 DB에서 롤백 후 재적용 확인.
- **적용 상태:** 업무 DB 미적용(작성만). 적용 주체는 사용자. 격리 테스트 DB(`s_erp_mcp_test`)에는 적용·검증함.
