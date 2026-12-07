# 영업 출하 동시 처리 교착 방지 결과

- 작업일: 2026-12-07
- 상태: 코드 수정 및 회귀 검증 완료
- 작업지시서: [20261207_002 영업 출하 교착 방지](../../../directions/20261207/20261207_002_영업출하_교착방지_작업지시서.md)
- 계획서: [20261207_002 영업 출하 교착 방지](../../../plan/20261207/20261207_002_영업출하_교착방지_계획서.md)
- 상세사양서: [20261207_002 영업 출하 교착 방지](../../../spec/20261207/20261207_002_영업출하_교착방지_상세사양서.md)

## 작업 내용

출하 수정·삭제와 명세서 발행·매출마감 경로가 같은 출하와 수주를 처리할 때, 기존 잠금 순서가 서로 반대여서 교착 대기 순환이 가능했다. 출하 수정·삭제가 먼저 출하 헤더를 잠근 뒤 최신 aggregate와 상세를 읽고, 연결된 수주 헤더를 잠그도록 변경했다. 여러 수주 헤더는 기존과 같이 ID 오름차순으로 잠근다.

수정 범위는 서비스 잠금 순서와 해당 회귀 테스트다. 기존 검증, 수량 보정, 상태 재계산, soft delete 및 변경 이력 흐름은 유지했다. DB 스키마와 API 계약은 변경하지 않았다. 사용자가 처리 완료한 거래명세서 상세 링크 404는 이 작업에서 다루지 않았다.

## 변경 파일

- `backend/src/main/java/egovframework/let/sales/shipment/delivery/service/impl/SalesDeliveryServiceImpl.java`
  - `updateDelivery`, `deleteDelivery`가 출하 헤더 잠금 후 최신 aggregate·상세를 조회하고 수주 헤더를 잠그도록 순서를 변경했다.
- `backend/src/test/java/egovframework/let/sales/shipment/delivery/service/impl/SalesDeliveryServiceImplTest.java`
  - 수정·삭제 경로의 잠금 순서를 검증하고, 삭제 시 헤더 잠금 후 확인한 최신 상세의 수주 ID가 잠금 요청에 사용되는지 검증한다.
- `docs/plan/20261207/20261207_002_영업출하_교착방지_계획서.md`
- `docs/superpowers/plans/2026-12-07-sales-lock-order.md`
- `docs/result/20261207/sales-delivery-deadlock/result.md`

## 검증 결과

- 테스트 우선 확인: 구현 전 수정·삭제 잠금 순서 회귀 테스트가 기존 구현에서 실패했다.
- `mvn -Dtest=SalesDeliveryServiceImplTest test`: 31건 실행, 30건 통과, 1건 skip, 실패 0건, 오류 0건.
- `mvn -DskipTests compile`: `BUILD SUCCESS`.
- `javac --release 8 -proc:none`으로 수정된 운영 서비스 클래스를 Java 8 API 대상으로 별도 컴파일: 종료 코드 0.
- `git diff --check`: 통과. 출력에 나타난 LF/CRLF 경고는 기존 프론트엔드 파일에 관한 것이며 해당 파일들은 수정하지 않았다.

## 미검증 범위 및 이슈

- 격리 PostgreSQL에서 동시 트랜잭션 검증을 실행하지 않았고, 실제 PostgreSQL `40P01` 로그나 재현도 확보하지 않았다. 확인 결과는 DAO 잠금 호출 순서를 검증하는 회귀 테스트와 코드 분석에 한정되며, 실 DB에서의 교착 해소를 재현으로 입증한 것은 아니다.
- 업무 DB 쓰기 및 스키마 변경은 없었다.
- 공유 작업 트리에 있던 작업표준서 관련 무관한 변경은 수정하거나 되돌리지 않았다.
- 커밋과 push는 수행하지 않았다.

## 복사 가능한 커밋 문구

**제목:** `fix(sales): align delivery lock ordering`

**내용:** `출하 수정·삭제의 헤더 및 수주 잠금 순서를 정렬하고 회귀 테스트를 추가`
