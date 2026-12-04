# 20261202_002 품목 LOT 마스터 생성 변경 이력

- 날짜: 2026-12-02
- 작업: [품목 LOT 마스터·채번 상세사양서](../../spec/20261202/20261202_002_품목LOT채번_상세사양서.md)
- 스크립트: `20261202_002_create_material_lot_schema.sql` / 롤백 `20261202_002_rollback_material_lot_schema.sql`
- 선행: `tb_tenant`, `tb_material_info`(UNIQUE `(material_id, tenant_id)`), `tb_id_sequence`

## 변경 내용
| 대상 | 변경 |
|---|---|
| `tb_material_lot` | 신규. 품목별 LOT 마스터. PK `lot_id`, UNIQUE `(tenant_id, lot_id)`·`(tenant_id, lot_no)`, FK 테넌트·품목, CHECK LOT번호·사용여부·소비기한 |
| 인덱스 | `ix_material_lot_tenant_material (tenant_id, material_id)`, 부분 인덱스 `ix_material_lot_tenant_expire (tenant_id, expire_dt) WHERE use_at='Y' AND expire_dt IS NOT NULL` |
| `tb_id_sequence` | 스키마 변경 없음. 채번 시 `generator_key='MATERIAL_LOT'` 행이 생긴다 |

## 영향 범위
- 기존 테이블·데이터는 바꾸지 않는다.
- LOT는 `MaterialLotService.issueLot`이 만든다. 입고 화면 연결은 다음 작업이라 지금은 업무 동작 변화가 없다.

## 적용 이력
| 일시 | DB | 결과 |
|---|---|---|
| 2026-12-02 | s-erp_central_dev (로컬 개발) | 결과는 결과 문서에 기록 |

## 롤백
롤백 스크립트는 테이블이 비어 있을 때만 테이블과 `MATERIAL_LOT` 순번 카운터를 삭제한다. 데이터가 있으면 중단한다.
