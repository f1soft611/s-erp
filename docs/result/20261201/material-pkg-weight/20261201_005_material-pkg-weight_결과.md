# 품목 단위중량·PKG중량·PKG수량 결과

- 작업지시서: [20261201_005](../../../directions/20261201/20261201_005_품목_패키지중량수량_작업지시서.md)
- 계획서: [20261201_005](../../../plan/20261201/20261201_005_품목_패키지중량수량_계획서.md)
- 사양서: [20261201_005](../../../spec/20261201/20261201_005_품목_패키지중량수량_상세사양서.md)
- DB 스크립트: [20261201_005_alter_material_weight_add_pkg.sql](../../../../backend/DATABASE/20261201/20261201_005_alter_material_weight_add_pkg.sql) · [롤백](../../../../backend/DATABASE/20261201/20261201_005_rollback.sql) · [변경 이력](../../../../backend/DATABASE/20261201/20261201_005_change_alter_material_weight_add_pkg.md) (`docs/database/20261201`에 같은 파일)

## 변경 내용
- 기존 `중량`을 `단위중량`(낱개 1개의 무게, 소수 허용)으로 확장하고 `PKG중량`·`PKG수량`을 추가했다. 라벨에는 기본단위가 붙는다: `단위중량(KG/EA)`, `PKG중량(KG/BOX)`, `PKG수량(EA/BOX)`.
- 계산: `PKG수량 = PKG중량 ÷ 단위중량`, `PKG중량 = PKG수량 × 단위중량`. 단위중량 5에서 PKG중량 10 → PKG수량 2, PKG수량 2 → PKG중량 10.
- 자릿수·반올림은 시스템 소수점 정책(모듈 `COMMON`)을 따른다. 화면 코드에 자릿수를 직접 쓰지 않는다.
- 단위중량을 바꾸면 마지막에 직접 입력한 쪽을 유지하고 다른 쪽을 다시 계산한다. 단위중량이 비거나 0이면 PKG 두 칸을 비우고 입력을 막는다(칸은 보이되 비활성).
- 서버는 최종 검증한다: 0 이상·정책 자릿수, PKG 둘 다/둘 다 비움, 단위중량 없이 PKG 거부, 한쪽이 다른 쪽의 정책 반올림값인지 확인.
- 행 폼 배치(규격·분류): `품목규격 · 품목규격2 · 품목재질 / 단위 · 단위중량 / PKG중량 · PKG수량 / 품목유형 · 품목분류(2칸)`.
- 정책 모듈 불일치 수정: 기준정보 화면의 모듈 ID(`co`)와 서버가 검증하는 정책 모듈(`COMMON`)이 달라 화면이 정책을 못 찾고 계산이 되지 않았다. 품목 화면은 `useMaterialDecimalRule`과 `GridDecimalModuleProvider moduleCode="COMMON"`으로 서버와 같은 정책을 쓴다. 이에 따라 품목 그리드의 `안전재고수량` 등 소수 컬럼도 COMMON 정책으로 표시된다(서버 검증과 일치).
- 소수점 계약 `co.material`에 `materialWeight`·`pkgWeight`·`pkgQty`(decimal)를 추가했고 골든 파일과 서버 가드가 반영됐다.
- 문서: F1-GRID.md 품목 절, `docs/database/db-schema.md`.

## 검증
| 항목 | 결과 |
| --- | --- |
| 백엔드 `MaterialInfoPackagingTest`(8)와 기존 품목 테스트(계층 17·서비스 18·양식 5·배치 4·컨트롤러 5·Java 8 호환 1), `DecimalColumnContractGuardTest`(4) | 통과(JDK 21) |
| 프론트 `material-packaging`·`material-form-items`·`material-management`(27)·`material-hierarchy`, 계약 가드·골든, `co-master-decimal-contract`, 공통 폼 `f1-grid-form-modal`·`f1-grid-form-newrow`, `f1-grid-storage-keys`, `page-search-area-dependent`, `grid-decimal-policy` | 통과 |
| `tsc -b`, `npm run ci:rules`(차단 0), `npm run lint`(변경 파일 지적 없음) | 통과 |
| 브라우저(임시 하네스, 합성 응답, 1920px) | 14건 통과: 중량→수량·수량→중량 계산, 정책 반올림, 마지막 입력 기준 재계산, 단위중량 비면 비활성·비움, 저장 요청 값, 저장된 품목 수정 |

- 캡처: [단위중량 없음(비활성)](screenshots/A-disabled-1920.png) · [PKG중량 입력 → 수량 계산](screenshots/B-weight-to-qty-1920.png) · [최종 폼](screenshots/C-final-1920.png)
- 실서버 확인(2026-12-01, 개발 서버 4173·8080, 실DB, 1920px): DB 스크립트 적용 후 목록 조회 정상, 기존 품목 폼의 라벨·배치·비활성 동작, 계산(5→10/2, 수량 3→15, 7→1.4, 단위중량 변경 재계산, 비움). 새 품목 `PKG 테스트 품목 001`(품목코드 000107)을 등록(단위중량 5·PKG중량 10·PKG수량 2)해 DB에 `5.000000/10.000000/2.000000`으로 저장됨을 확인했고, 재조회 후 수정(단위중량 4, PKG중량 7 → PKG수량 1.75)도 `4/7/1.75`로 저장됨을 확인했다. 테스트 품목은 개발 DB에 남겨 두었다.
- 하네스(임시 스크립트)는 저장소에 남기지 않았다.
- 테스트 보정: `material-management` 한 케이스가 소수점 정책 요청을 목록 요청으로 세던 문제를 정책 요청 제외로 고쳤다.

## 적용 순서(중요)
1. DB 스크립트 `20261201_005_alter_material_weight_add_pkg.sql`을 먼저 적용한다. 적용 전에 새 백엔드를 띄우면 품목 목록·저장이 실패한다(컬럼 `pkg_weight`·`pkg_qty` 없음).
2. 백엔드를 재시작한다.
3. 프론트는 새로고침한다.

## 한계·결정이 필요한 점
- `하위 품목 추가` 시 단위중량·PKG중량·PKG수량은 상위 값을 복사한다(비우지 않음). 비우려면 알려 달라.
- "마지막 입력" 기준은 화면 상태로만 유지한다. 저장된 품목을 다시 열면 PKG수량 기준으로 시작한다.
- 기존 단위중량 값(샘플 1001~1100)은 그대로 유지된다. 의미 있는 값으로 바뀌는 것은 아니다.
- 제조사 도움창 기본 필터, 통합검색 범위, 제거 컬럼 삭제 여부 등 앞선 미결정 항목은 그대로다.

## 커밋 제안
- 제목: `feat(co): 품목 단위중량·PKG중량·PKG수량 추가와 자동 계산`
- 내용: material_weight 소수 확장과 pkg_weight·pkg_qty 컬럼 추가(DB 스크립트·롤백), 서버 소수점 정책 검증·일관성 검증, 화면 계산·비활성 처리·라벨, 품목 정책 모듈 COMMON 정렬, 계약·테스트·문서.
