# 20261130_002 거래처 분류 시스템 코드·거래처 항목 추가 변경 이력

- 날짜: 2026-11-30
- 작업: 거래처 관리 분류 체계 정비·본사 연동·항목 확장 ([사양서 3.1](../../spec/20261130/20261130_010_거래처관리_분류체계_본사연동_항목확장_상세사양서.md))
- 스크립트: `20261130_002_extend_customer_partner_classification.sql` / 롤백 `20261130_002_rollback_extend_customer_partner_classification.sql`
- 선행: `tb_cls_partner`, `tb_customer_info`, `tb_user` 존재. 이후 `20261130_003`(분류 시드) 적용

## 변경 내용
| 대상 | 변경 |
|---|---|
| `tb_cls_partner.system_code` | `VARCHAR(20) NULL` 추가. 분류1에만, 값은 HQ·BRANCH·PURCHASE·SALES·BOTH. 테넌트 안에서 유일(부분 유니크 인덱스 `ux_tb_cls_partner_tenant_system_code`) |
| `tb_customer_info.telephone_no2` | `VARCHAR(50) NULL` 추가 |
| `tb_customer_info.sales_manager_user_id` | `BIGINT NULL` 추가, `tb_user(user_id)` FK |

## 영향 범위
- 기존 행 값은 바뀌지 않는다. 서버가 새 컬럼을 읽고 쓰므로 **이 스크립트를 적용한 뒤** 백엔드를 배포한다.

## 롤백
제약·인덱스·컬럼을 제거한다. 시스템 코드와 입력된 전화번호2·영업담당자 값은 사라진다.
