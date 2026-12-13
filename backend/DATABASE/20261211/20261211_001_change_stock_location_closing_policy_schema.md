# 20261211_001 재고 정책 시드(WMS 사용·재고마감 기준) 변경 이력

- 일자: 2026-12-11
- 근거: 오너 지시(정책관리의 Location 정책과 재고마감 정책을 시스템 필수 정책으로 seed), [창고 Location 상세사양서 5절](../../spec/20261204/20261204_014_창고Location_품목기본위치_상세사양서.md), [재고입출마감 상세사양서 2절](../../spec/20261207/20261207_008_재고입출마감_상세사양서.md)
- 상태: **작성만, 미적용**. 오너가 채팅에서 확인하면 `scripts/apply-central-migration.sh db/migrations/20261211_1000_stock_location_closing_policy_seed.sql --confirmed`로 적용한다(파일 한 건 승인).

## 1. 파일

| 이력 폴더 파일 | `db/migrations` 파일 | 내용 |
|---|---|---|
| `20261211_001_seed_stock_location_closing_policy.sql` | `20261211_1000_stock_location_closing_policy_seed.sql` | 정책 2행 추가 |
| `20261211_001_rollback_stock_location_closing_policy.sql` | `20261211_1000_stock_location_closing_policy_seed_rollback.sql` | 시드가 넣은 행 삭제(가드 포함) |

## 2. 변경 내용

적용 대상 테이블: `tb_system_policy`(행 추가만, 스키마 변경 없음). 대상 테넌트: `tenant_id 1`(스크립트 머리의 "대상 테넌트" 블록).

| 정책 코드 | 이름 / 분류 | 값 유형 | 값 | 선택지 | system_policy_at | platform_only_at |
|---|---|---|---|---|---|---|
| `WAREHOUSE_MANAGE_LOCATION` | WMS(창고 Location) 사용 / 재고관리 | BOOLEAN | `true` | `[]` | Y | N |
| `STOCK_CLOSING_TYPE` | 재고마감 기준 / 재고관리 | SELECT | `"month"` | day 일 마감, month 월 마감, year 년 마감 | Y | N |

- 같은 정의의 행이 이미 있으면 건너뛴다(값 덮어쓰기 없음). 다른 정의(값 유형·필수·플랫폼 전용)로 있으면 중단한다.
- `tb_stock_closing`에는 아무것도 쓰지 않는다. 마감은 재고입출마감 화면에서 지정할 때만 생긴다.
- `docs/database/db-schema.md`는 갱신하지 않는다(스키마 변경 없는 정책 시드. 20261209_001과 같은 방식).

## 3. 시스템 필수 정책의 동작 (코드 확인)

- 화면: "시스템 필수" 표시, 삭제 버튼 숨김, 정책 정의(이름·분류·설명·선택지·범위) 입력 잠금, 플랫폼 전용 스위치 숨김.
- 서비스(`SystemPolicyServiceImpl`): `deletePolicy`는 400 "시스템 기본 정책은 삭제할 수 없습니다.". `updatePolicy`는 `normalizeLockedSystemDefinition`으로 정의 변경을 400으로 막고 값만 일반 검증(BOOLEAN true/false, SELECT 선택지 중 하나)으로 바꾼다. 플랫폼 전용 Y 지정은 400.
- WMS 해제 제한은 그대로 적용된다: 현재 값 `true`에서 다른 값으로 바꿀 때 Location이 지정된 현재고(수량 ≠ 0)가 있으면 409.
- 플랫폼 전용으로 하지 않은 이유: 서비스가 시스템 필수 정책의 플랫폼 전용 지정을 거부하고, 화면 편집기가 저장 때마다 `platformOnlyAt`을 보내므로 `Y`로 두면 플랫폼 관리자의 값 저장이 400으로 실패한다. 기존 시스템 필수 12행도 모두 `N`이다.

## 4. 영향 범위

- WMS `true`: 재고 업무(입고·출고·이동·납품)에서 Location 지정이 활성화된다. Location 재고가 생기면 해제할 수 없다.
- 마감 기준 `month`: 정책이 없을 때 기본값과 같아 동작 변화가 없다. 화면에서 day/year로 바꿀 수 있다.

## 5. 롤백

`20261211_001_rollback_stock_location_closing_policy.sql`: 대상 테넌트에서 이 시드가 넣은 행(`created_by IS NULL`)만 지운다. 다음 중 하나라도 있으면 아무것도 지우지 않고 중단한다.

- Location이 지정된 현재고 또는 수불 이력(`location_code <> ''`)
- 마감 정책 행 생성 이후의 재고마감 이력
- 마감 기준 값이 `month`가 아님(삭제하면 기본 month로 바뀌므로 화면에서 먼저 되돌린다)

정책 이력(`tb_system_policy_history`)은 FK가 없어 남는다.

## 6. 적용 전 읽기 전용 MCP 확인 (2026-12-11, `s-erp_central`)

| 항목 | 결과 |
|---|---|
| `current_database()` | `s-erp_central` |
| 테넌트 | 1개(`tenant_id 1`), STOCK 모듈 사용 |
| 정책 행 | 테넌트 1에 15행. 시스템 필수 12행(소수점 9·영업 3), 전 15행 모두 `platform_only_at = N` |
| 대상 코드 | `WAREHOUSE_MANAGE_LOCATION`·`STOCK_CLOSING_TYPE` 0행(모든 테넌트), 이력 0행 |
| 제약 | `uq_system_policy_tenant_code`, `ck_system_policy_value_shape`(BOOLEAN→boolean, SELECT→string), `ck_system_policy_system_at`·`platform_only_at` Y/N |
| Location 사용 | Location 지정 현재고 0행, 수불 0행, 사용자 Location 0개 |
| 재고마감 이력 | 4행(CLOSE 2 `month`, RELEASE 2). 최신 행이 RELEASE라 현재 마감 없음 |

## 7. 적용 후 확인 (읽기 전용)

```sql
SELECT tenant_id, policy_code, value_type, value_json::text AS value, system_policy_at, platform_only_at, version,
       (created_by IS NULL) AS seeded
  FROM tb_system_policy
 WHERE policy_code IN ('WAREHOUSE_MANAGE_LOCATION', 'STOCK_CLOSING_TYPE')
 ORDER BY tenant_id, policy_code;
-- 기대: 테넌트 1에 2행. BOOLEAN true Y/N v1, SELECT "month" Y/N v1
SELECT tenant_id, count(*) FROM tb_system_policy GROUP BY tenant_id;   -- 기대: 17
```
