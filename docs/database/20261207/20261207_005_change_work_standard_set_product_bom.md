# 2026-12-07 작업표준서 셋트제품 항목을 부재료와 동일하게 관리

## 변경 내용 및 대상

- `tb_co_work_standard_set_product_dt`: `consume_process text NOT NULL DEFAULT ''`, `bom_type text NOT NULL DEFAULT ''` 컬럼을 추가한다. 기존 행은 `bom_type = 'SET'`, 소모공정은 빈 값으로 채운다.
- 셋트제품 화면은 부재료와 같은 항목(품목코드, 원료명, 기본단위, 소요량(`qty`), 소모공정, BOM구분)을 쓰고, 기존 `비고`는 그대로 유지한다. 소모공정은 공정절차 탭의 공정 목록에서, BOM구분은 공통코드 `SET`(셋트제품)·`SUB`(부재료)에서 고른다.

## 영향 범위 및 적용

- SQL 작성만 했으며 업무 DB에 적용하지 않았다. 컬럼이 없는 DB에서 새 백엔드를 실행하면 셋트제품 조회·저장이 실패하므로 코드 배포 전에 적용한다. `20261207_004`(SET 공통코드) 선행 권장.
- 읽기 전용 MCP로 `tb_co_work_standard_set_product_dt` 구조(수량 `qty`, `remark`만 있고 두 컬럼 없음)를 확인했다.

## 롤백

`20261207_005_rollback.sql`: 추가한 두 컬럼을 삭제한다(값 소실).
