# 20261202_002 변경 이력 문서 종류 공통코드 추가(구매자재·품질·기준정보)

- 날짜: 2026-12-02
- 변경 내용: 공통코드 그룹 `CHANGE_DOC_TYPE`에 항목 11개 추가(스키마 변경 없음, 데이터만 추가)
  - PURCHASE_REQUEST 구매요청 / PURCHASE_CONFIRM 구매요청확정 / PURCHASE_ORDER 발주 / PURCHASE_ARRIVAL 가입고 / PURCHASE_RECEIPT 입고 / PURCHASE_OUTBOUND_REQUEST 출고의뢰 / PURCHASE_OUTBOUND 출고 / QUALITY_INSPECTION 수입검사 / MATERIAL 품목 / ITEM_PURCHASE_PRICE 매입단가 / ITEM_SALES_PRICE 매출단가
- 적용 대상 테이블: `tb_common_code_item` (모든 테넌트의 `CHANGE_DOC_TYPE` 그룹)
- 선행 조건: `20261202_001_seed_history_common_codes.sql`(그룹 `CHANGE_DOC_TYPE`과 `SALES_ORDER` 시드)을 먼저 적용한다. 그룹이 없는 테넌트에는 아무 행도 추가되지 않는다.
- 영향 범위: 이력관리 > 업무 변경 이력의 문서 종류 선택박스(미등록이면 선택지에 나타나지 않고 목록에는 서버 표시명이 보인다). `ChangeDoc` enum 등록과 `changeFieldLabels` 컬럼명 등록은 별도로 이미 되어 있다.
- 롤백: `20261202_002_rollback_change_doc_types_purchase_quality_master.sql` (표식 `history-code-seed:20261202-002` 행만 삭제)
- 멱등성: `ON CONFLICT DO NOTHING`이라 재실행해도 기존 값을 바꾸지 않는다.
- 정렬: SALES_ORDER(10) 다음 20~120.
