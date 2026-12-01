# 20261124_001 구매자재 출고 테이블·메뉴 변경 이력

- 날짜: 2026-11-24
- 작업: 구매자재 출고(출고의뢰등록·출고등록·출고의뢰별출고현황) 기본 버전 ([사양서](../../spec/20261124/20261124_001_purchase-outbound_상세사양서.md))
- 상태: **적용·MCP 확인 완료(2026-11-24)**. 사용자가 테이블 생성과 메뉴 seed를 실행했고, 읽기 전용 MCP로 확인했다.
  - 테이블 4개: 컬럼 수 request_hd 12, request_dt 15, hd 11, dt 12, 복합 FK·UNIQUE·CHECK가 사양과 일치.
  - 메뉴(테넌트 1): 메뉴 ID 76(출고관리), 77·78·79(하위 3개), 권한은 출고의뢰등록·출고등록 각 8건, 출고의뢰별출고현황 4건. 상위 메뉴는 기존 상위 메뉴처럼 권한 행이 없다.
  - 메뉴가 먼저 적용되어 화면 코드 반영 전에는 메뉴를 눌러도 화면이 열리지 않는다.

## 실행 순서
| 순서 | 스크립트 | 내용 |
|---|---|---|
| 1 | [20261124_001_create_purchase_outbound.sql](20261124_001_create_purchase_outbound.sql) | 테이블 4개 생성 |
| 2 | [20261124_001_seed_purchase_outbound_menu.sql](20261124_001_seed_purchase_outbound_menu.sql) | 메뉴 4개·권한 (**화면 코드 반영 후** 실행) |

롤백은 역순이다: [메뉴 롤백](20261124_001_rollback_purchase_outbound_menu.sql) → [테이블 롤백](20261124_001_rollback_purchase_outbound.sql).

## 변경 내용
| 대상 | 변경 | MES |
|---|---|---|
| `tb_purchase_outbound_request_hd` | 신규. 의뢰번호(MQ), 의뢰일, 요청자·부서, 비고, `use_at` | TPR501 |
| `tb_purchase_outbound_request_dt` | 신규. 품목, 요청량, 불출요청일, 창고, 사용용도, 비고, `close_at` | TPR502 |
| `tb_purchase_outbound_hd` | 신규. 출고번호(MO), 출고일, 출고담당자, 비고, `use_at` | TMA502 |
| `tb_purchase_outbound_dt` | 신규. 의뢰 상세 FK, 출고량, 창고, 비고 | TMA503 |
| `tb_menu` | `MATERIALS_OUTBOUND`(출고관리)와 하위 `MATERIALS_OUTBOUND_REQUEST_CREATE`, `_CREATE`, `_REQUEST_STATUS` 추가 | |
| `tb_role_menu_permission` | 입고관리·구매요청등록·구매요청현황의 역할·권한을 새 메뉴로 복제 | |

주요 제약: 번호 `UNIQUE(tenant_id, no)`, 순번 `UNIQUE(헤더, line_no)`, 수량 CHECK > 0, 출고 상세는 의뢰 상세를 (id, tenant_id) 복합 FK로 참조, 같은 출고에 같은 의뢰 행 중복 불가.

## 영향 범위
- 신규 테이블·메뉴만 추가하고 기존 테이블은 변경하지 않는다.
- 채번용 `tb_id_sequence`는 별도 seed가 없다. 서비스가 `MATERIAL_OUTBOUND_REQUEST_NO`, `MATERIAL_OUTBOUND_NO` 키로 첫 사용 시 만든다(발주와 동일).
- 메뉴 SQL은 화면·API 코드가 반영되기 전에 실행하면 메뉴를 눌렀을 때 화면이 열리지 않는다.
- 사용용도 `use_type`은 공통코드 `PURCHASE_USE_TYPE` 값을 서버가 검증한다(DB FK 없음, 구매요청과 동일).

## 롤백
테이블 롤백은 4개 테이블에 데이터가 있으면 중단한다. 메뉴 롤백은 새 메뉴에 즐겨찾기가 있으면 중단한다. 화면 코드도 함께 되돌려야 한다.
