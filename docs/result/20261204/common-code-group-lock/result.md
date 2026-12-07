# 공통코드 그룹 잠금 결과

- 작업일: 2026-12-04
- 설계: [design](../../../superpowers/specs/2026-12-04-common-code-group-lock-design.md) / 계획: [plan](../../../superpowers/plans/2026-12-04-common-code-group-lock.md) / 사양: [spec](../../../spec/20261204/20261204_005_공통코드그룹잠금_상세사양서.md)

## 변경 요약
- `tb_common_code_group.code_lock_yn`(Y/N, 기본 N) 추가 SQL·변경이력·롤백: `docs/database/20261204/20261204_001_*`, `backend/DATABASE/20261204/` 동일 사본, `db-schema.md` 갱신.
- 서버: 잠긴 그룹에서 상세코드 추가/삭제/코드·사용여부·상위코드 변경, 그룹 삭제/그룹코드·상위 그룹 변경/비활성화를 409로 거부. 이름·약어·비고·정렬순서는 허용. `codeLockYn`은 저장 SQL에 없음.
- 화면: 잠금 안내, 코드·사용여부·상위코드 읽기 전용, 행 추가·삭제 메뉴 비활성, 잠긴 그룹의 그룹코드 편집·행 삭제 불가, 저장 요청에서 `codeLockYn` 제거.

## 완료 기준별 검증
| 기준 | 결과 |
|---|---|
| 1. SQL·이력·롤백 존재 | 양쪽 폴더에 3파일. 읽기 전용 MCP `describe_table`로 컬럼 부재 확인. 격리 DB(`s_erp_mcp_test`, 127.0.0.1, 비슈퍼유저)에 최소 대체 테이블로 적용·CHECK 거부('X')·롤백(컬럼 0건)·재적용 확인 |
| 2. 서버 금지 동작 409 | `CommonCodeItemServiceImplLockTest`(9), `CommonCodeGroupServiceImplLockTest`(10), `CommonCodeBatchServiceImplLockTest`(1), `CommonCodeApiControllerTest`(409 전달) 통과. `mvn -q test -Dtest="CommonCode*Test"` 57건 통과, 전체 `mvn test` 종료 코드 0(최종 수정 전 실행, 이후 공통코드 테스트만 재실행) |
| 3. 이름·순서 수정 허용 | 위 테스트의 허용 케이스 통과 |
| 4. 화면 잠금 | `tests/common-code-group-lock.test.ts`(6), `tests/common-code-management-page.test.tsx`(잠금 안내·체크박스 비활성·삭제 메뉴 비활성) 통과. `npm run build` 통과 |

## 미확인·한계 (정직하게 기록)
- **트랜잭션 롤백·실제 컬럼 대상 매퍼는 미실행.** JDBC 통합 테스트는 별도 환경변수 자격증명과 `work_standard_isolated_test` DB가 필요하고, MCP 테스트 DB는 스키마가 비어 있어 실행하지 못했다. 일괄 저장의 "전체 거부"는 409 전파(단위 테스트)와 `@Transactional` 코드 확인까지만 근거가 있다.
- **업무 DB에는 컬럼과 CHECK가 이미 존재한다**(읽기 전용 MCP 재조회로 확인, 잠금 그룹 0건, 적용 주체 미확인). 다른 환경(스테이징·운영)에는 서버가 `code_lock_yn`을 SELECT하므로 배포 전에 `20261204_001` 적용 여부를 확인해야 한다.
- **스크린샷 없음.** 잠긴 그룹(`Y`)이 업무 DB에 0건이라 화면에 띄울 수 없고(업무 DB는 읽기 전용), 격리 DB에는 앱 스키마가 없어 브라우저 검증을 못 했다. 화면 근거는 jsdom 테스트다.
- 전체 `npm run test`: 31건 실패/15파일. HEAD 기준선에서도 `dashboard-sidebar`, `draft-form-template-dialog`가 실패하며, 나머지는 전체 실행 부하의 10초 타임아웃으로 재실행 시 통과했다.
- 잠긴 그룹의 `moduleCd` 변경은 허용(분류 값, 사양 침묵). F1Tree의 Delete 키가 `isDeleteDisabled`를 우회하는 기존 동작은 서버 409가 막지만 저장 전체가 실패한다(F1Grid 별도 작업 필요).

## 복사용 커밋 제목/내용
- 제목: `feat: 공통코드 그룹 상세코드 잠금`
- 내용: 그룹 `code_lock_yn` 추가(날짜별 SQL·롤백 포함), 잠긴 그룹의 상세코드·그룹 구조 변경을 서버 409로 차단, 화면 잠금 표시와 읽기 전용 적용
