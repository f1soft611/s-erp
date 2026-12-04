# 불량항목 마스터·공정 연결 테이블 추가

- 날짜: 2026-12-04
- 대상: `tb_defect_item`(신규), `tb_process_defect_item`(신규), 참조 `tb_process`, `tb_tenant`
- 내용: 기존 MES의 불량코드등록(WPR110)·공정별 불량코드설정(WPR107 불량 탭)을 하나로 합치기 위해 불량항목 마스터와 공정-불량항목 연결 테이블을 새로 만든다. 단위는 기존 공통코드 그룹 `ITEM_UNIT`을 재사용(새 공통코드 그룹 없음, FK 없이 코드 문자열만 저장 — 품목 마스터 방식과 동일).
- 제약: `tb_defect_item`은 `UNIQUE(tenant_id, name)`로 이름 중복을 막는다(MES에는 없던 제약, 기본 위생으로 추가). `tb_process_defect_item`은 `UNIQUE(tenant_id, process_id, defect_item_id)`로 중복 연결을 막고 `(tenant_id, process_id)` 복합 FK는 `tb_process_group_process`와 같은 패턴. 불량항목 사용중지(`use_at='N'`)는 연결을 지우지 않는다(서비스 레이어에서 신규 연결만 차단).
- 영향: 신규 테이블이라 기존 데이터·기능에 영향 없음.
- 스크립트: [20261204_002_create_process_defect.sql](20261204_002_create_process_defect.sql). 둘 중 하나라도 이미 있으면 중단한다.
- 롤백: [20261204_002_rollback_process_defect.sql](20261204_002_rollback_process_defect.sql). 데이터가 있으면 중단한다.
- 확인 범위: 읽기 전용 MCP로 `tb_process`(`UNIQUE(tenant_id, process_id)` 존재), `tb_common_code_item`/`tb_common_code_group`(`ITEM_UNIT` 그룹에 EA/KG/BOX 등 기존 데이터)을 확인했다. 실제 DB에는 적용하지 않았다.
