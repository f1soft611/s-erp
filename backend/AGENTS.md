# AGENTS

## 백엔드 작업 가이드

이 파일은 [backend](../backend) 영역에서 작업할 때 AI 에이전트가 따라야 할 규칙을 정리한 문서입니다.

## 기본 원칙

- 작업 전에 [docs](../docs) 의 요구사항 문서와 작업지시서를 먼저 확인합니다.
- 구현은 문서 기준으로 수행하고, API 설계나 동작을 추측하지 않습니다.
- 변경 범위는 [backend/src/main/java](src/main/java) 와 관련 리소스에만 제한합니다.
- 기존 Spring Boot / eGovFrame 구조와 레이어 분리를 우선 유지합니다.

## 작업 순서

1. 작업지시서와 요구사항 문서 확인
2. [docs/plan](../docs/plan) 에서 계획 수립
3. [docs/spec](../docs/spec) 에서 API/필드/검증 기준 정의
4. 실제 구현
5. 테스트 또는 빌드 검증
6. DB 변경이 있으면 스크립트와 이력 관리

## 백엔드 개발 규칙

- 서버 코드는 [backend/src/main/java](src/main/java) 에 작성합니다.
- Controller, Service, Mapper/DAO, Config, Resource 계층을 명확히 유지합니다.
- 비즈니스 로직을 UI와 섞지 않고 서버 책임을 분리합니다.
- 설정값과 보안 민감 정보는 하드코딩하지 않고 환경변수 또는 설정 파일을 사용합니다.
- 새로운 API는 기존 컨트롤러/서비스/매퍼 패턴과 일관되게 구성합니다.
- 신규·변경 기능은 같은 업무의 기존 구현(예: 창고관리)을 먼저 확인하고 기능별 `controller`, `service` 인터페이스와 `service/impl` 구현, `domain/model`, `domain/repository`로 책임을 분리합니다. 컨트롤러에 저장·검증 로직이나 도메인 모델·DAO를 몰아넣지 않으며 기존 계약과 트랜잭션 경계를 유지합니다.
- 응답 구조, 파라미터명, 상태 코드, 보안 정책은 기존 API 스타일과 맞춥니다.

### Java 8 호환성 (필수)

- 신규·수정 Java 운영 코드는 **Java 8 문법과 표준 API**만 사용합니다. 개발·테스트 도구용 JDK 버전과 운영 코드의 호환성 기준을 구분합니다.
- Java 9+ API인 `List.of`, `Set.of`, `Map.of`, `List.copyOf`, `String.isBlank`, `String.repeat`, `Stream.toList` 등을 사용하지 않습니다. `var`, record, text block, switch expression 등 Java 8 이후 문법도 사용하지 않습니다.
- 컬렉션은 `Arrays.asList`, `Collections.singletonList`, `Collections.emptyList`, `Collections.unmodifiableList` 등 Java 8 API로 처리합니다. 대체 시 변경 가능 여부, null 허용, 요소 순서 등 기존 의미를 보존합니다.
- 문자열 처리는 Java 8 API 또는 기존 호환 라이브러리를 사용합니다. `String.isBlank`를 무조건 `trim().isEmpty()`로 바꾸지 말고 null·Unicode 공백 처리 등 기존 동작을 확인합니다.
- 의존성을 추가·업데이트할 때 Java 8 지원 여부를 확인합니다. 호환성 문제를 피하려고 운영 JDK, 배포 설정 또는 컴파일 타깃을 임의 상향하지 않습니다.
- 현재 `pom.xml`의 `source/target=1.8`은 최신 JDK API 사용까지 차단하지 않습니다. Java 변경 시 관련 Maven 테스트 외에 JDK 9+의 `javac --release 8` 또는 JDK 8 컴파일 등으로 변경한 운영 코드의 Java 8 API 호환성을 검증합니다.
- 최신 JDK에서 빌드·테스트가 통과했다는 이유만으로 Java 8 운영 호환성을 단정하지 않습니다. 검증 범위와 미확인 사항을 결과 문서에 기록합니다.

## 영업관리 출하 패키지 구조 (필수)

출하 업무는 `sales.shipment`로 묶고 `delivery`, `deliveryplan`, `statement`를 형제 패키지로 둡니다.
이전 `sales.delivery`, `sales.deliveryplan`, `sales.statement`에 새 운영·테스트 패키지를 만들지 않습니다.

```text
src/main/java/egovframework/let/sales/shipment/
  delivery/
  deliveryplan/
  statement/

src/main/resources/egovframework/mapper/let/sales/shipment/
  delivery/
  deliveryplan/
  statement/

src/test/java/egovframework/let/sales/shipment/
  delivery/
  deliveryplan/
  statement/
```

- 각 업무의 내부 계층은 `controller`, `service` 인터페이스, `service/impl`, `domain/model`, `domain/repository`를 기준으로 필요한 책임만 분리합니다. 폴더 통일을 위해 동작과 무관한 계층·VO·인터페이스를 형식적으로 추가하지 않습니다.
- 운영 코드와 대응 테스트·Mapper 리소스의 업무 경로를 일치시킵니다. 다른 업무가 참조하는 import와 Mapper `resultType` 등 완전한 모델 클래스명, 테스트 리소스 경로도 같은 작업에서 갱신합니다.
- 소스 위치 이동만으로 API 주소·DTO 필드·권한·트랜잭션·Bean 이름·MyBatis namespace·SQL을 변경하지 않습니다.
- Mapper 이동은 읽기 전용 DB MCP 사전 확인과 기존 SQL 계약 유지 검증을 포함합니다. 스키마가 바뀌지 않으면 위치 이동만을 위한 SQL 마이그레이션은 만들지 않습니다.
- 패키지/Mapper 이동 후 이전 빌드 산출물이 중복 로드되지 않도록 Maven의 정상 clean 절차로 재빌드하고, 관련 Controller/Service/Mapper 테스트와 Java 8 API 호환 컴파일을 확인합니다.

## 업무 변경 이력 기록 규칙 (공통 서비스)

업무 문서(수주, 구매 등)의 등록·변경·삭제 이력은 업무별 테이블을 만들지 않고 공통 서비스 `SystemChangeHistoryService`(`egovframework.let.system.history.change.service`)로 `tb_system_change_history`에 기록합니다. 상세 계약과 예시는 [업무 변경 이력 상세사양서 §6](../docs/spec/20261201/20261201_003_업무변경이력_상세사양서.md)을 따릅니다.

1. `ChangeDoc` enum에 문서 종류를 등록합니다(`SALES_ORDER("SALES", "수주", "/sales/order/status")`처럼 모듈, 표시명, 문서별 이력 조회에 필요한 메뉴 READ 경로). 등록되지 않은 종류는 기록되지 않습니다. 프론트 `shared/components/change-history/changeFieldLabels.ts`에 화면 컬럼명 등록부(ID류는 숨김)도 함께 추가해야 사용자가 컬럼명으로 이력을 봅니다. **문서 종류는 공통코드 그룹 `CHANGE_DOC_TYPE`에 항목(코드 = enum 이름, 이름 = 표시명)으로도 반드시 등록**해야 합니다(이력관리 문서 종류 선택박스·목록 표시명의 출처이며, 미등록 시 선택박스에 나타나지 않고 목록에는 서버 표시명이 쓰입니다). 시드는 날짜별 `docs/database`·`backend/DATABASE` 스크립트(참고: `20261202_001_seed_history_common_codes.sql`)로 남깁니다. 모듈 선택박스는 모듈관리 등록 데이터, 구분은 `CHANGE_ACTION`, 메일 이력의 발송 상태·종류는 `MAIL_STATUS`·`MAIL_TYPE` 공통코드를 사용합니다.
2. 서비스 구현체의 저장 메서드(`@Transactional`) 안에서 `recordCreate` / `recordUpdate` / `recordDelete`를 호출합니다. 컨트롤러·DAO에서 호출하지 않습니다.
3. 업무 쓰기가 모두 성공한 **뒤** 메서드 마지막 부분에서 호출하고, `before`는 수정·삭제 **전에** 조회해 둔 객체를 씁니다. 헤더와 상세(`details`)를 한 객체로 넘기며 JSON을 직접 만들지 않습니다.
   등록 직후 조회한 값이 필요하면 `recordCreateWithSnapshot`에 조회 콜백을 전달합니다. 조회와 기록 실패는 이력 savepoint에서 격리됩니다.
4. 화면 표시 전용 필드(프로필 이미지, 작성자 여부 등)는 VO 필드에 `@HistoryIgnore`를 붙입니다. `password`·`token`·`secret` 등 이름의 필드는 서비스가 자동으로 제외합니다.
5. 호출을 `try/catch`로 감싸거나 반환값을 확인하지 않습니다. 서비스는 savepoint(NESTED)로 기록하고 어떤 예외도 던지지 않아, 기록 실패(ERROR 로그)가 업무 저장을 막지 않으며 업무가 롤백되면 이력도 함께 롤백됩니다.
6. 변경 내용이 없는 UPDATE(감사 필드 `createdAt/By`, `updatedAt/By` 제외)는 자동으로 기록하지 않습니다.
7. 새 업무에는 (가) 저장 시 기록 메서드가 올바른 인자로 호출되는지, (나) 저장이 실패하면 기록하지 않는지 테스트를 둡니다(참고: `SalesOrderServiceHistoryTest`).
8. 금지: 업무별 이력 테이블 생성, `doc_type` 문자열 직접 지정, 기록 실패를 업무 예외로 전환.
9. 업무 화면 연결은 상세 "더보기"의 "이력보기"에서 공통 `ChangeHistoryPanel`에 `docType`, `docId`를 넘깁니다(프론트 `shared/components/change-history`). 별도 조회 API는 만들지 않습니다.

### 영업관리 삭제 이력 규칙

- 영업관리 최상위 삭제 API(수주, 견적, 출하등록, 거래명세서, 납품처)는 기존 삭제 방식과 검증·연관 갱신을 유지하고, 삭제 전 aggregate를 확보해 모든 업무 쓰기 성공 후 `recordDelete`를 호출합니다.
- 삭제 이력만 남기는 별도 우회 메서드를 만들지 않습니다. 공통 시스템 댓글 대상도 함께 등록한 문서 종류는 표준 `recordDelete`가 `DOC_DELETED` 시스템 댓글을 생성합니다.
- 새 영업 문서 종류를 추가하면 `ChangeDoc`, `CommentOwner`, `CHANGE_DOC_TYPE` 시드, 프론트 이력 필드 레이블, 삭제 성공/실패 테스트를 함께 갱신합니다.
- 상위 문서 편집 중 수행되는 내부 상세행 삭제·재생성은 별도 삭제 API가 아니면 제외합니다.
- 규정 및 테스트 절차: [영업관리 삭제 이력 개발 가이드](../docs/spec/20261203/20261203_010_영업관리_삭제이력_상세사양서.md).

## DB 변경 규칙

백엔드 작업에서 다음이 필요한 경우 반드시 스크립트를 생성합니다.

- 신규 테이블 생성
- 컬럼 추가/수정/삭제
- FK 변경
- 기본값 변경
- 데이터 마이그레이션

DB 변경은 코드 수정만으로 끝내지 않고, 날짜별 스키마 폴더에 이력을 누적 관리해야 합니다.

### 예시 구조

```text
docs/
  database/
    db-schema.md                # 전체 테이블 누적 스키마 문서(단일 파일)
    20260831/
      20260831_001_create_login_schema.sql
      20260831_001_change_login_schema.md
      20260831_001_rollback.sql

backend/
  DATABASE/
    20260831/
      20260831_001_create_login_schema.sql
      20260831_001_change_login_schema.md
      20260831_001_rollback.sql
```

규칙:

- 날짜별 폴더를 만들고 수정 내역을 별도 파일로 남깁니다.
- SQL 스크립트와 변경 이력 문서를 함께 보관합니다.
- 변경 시점/내용/영향 범위/롤백 여부를 기록합니다.

### db-schema.md 최신화 규칙

- [docs/database/db-schema.md](../docs/database/db-schema.md) 는 전체 테이블 구조를 한눈에 보는 누적 스키마 문서입니다. 날짜별 변경 이력 파일과 별개로 항상 최신 상태를 유지해야 합니다.
- 신규 테이블 생성, 컬럼 추가/수정/삭제, FK 변경 등 스키마에 영향을 주는 작업을 완료하면, 같은 작업 안에서 `db-schema.md`의 해당 테이블 항목을 반드시 함께 반영합니다(신규 테이블 추가, 컬럼 설명 갱신, 삭제된 컬럼/테이블 제거 등).
- 날짜별 SQL/변경 이력 문서만 남기고 `db-schema.md` 갱신을 누락하는 것은 DB 변경 작업 완료로 간주하지 않습니다.
- `db-schema.md` 갱신 여부는 [작업 종료 기준](../AGENTS.md) 체크리스트의 DB 변경 확인 항목에 포함해서 점검합니다.

## 테넌트 DB 규칙

테넌트마다 DB가 따로 있다(중앙 DB + `serp_t…`). 로그인한 요청은 서버가 그 테넌트의 DB를 고르므로 일반 화면·API는 평소대로 개발한다.

- **예약 작업·별도 스레드·로그인 없이 여는 API(`/api/public/**`, `/auth/**`)** 는 그대로 두면 중앙 DB만 본다. 테넌트에서는 오류 없이 아무 일도 일어나지 않는다. `TenantDbRoutes` 로 대상을 정해 `TenantDbContext` 를 연 뒤 서비스를 호출한다. 트랜잭션이 시작되기 전에 열어야 한다.
  - 참고: `PushDeliveryWorker`(모든 테넌트를 돌 때는 `useInBackground`), `CommonSharePublicApiController`(링크 코드의 테넌트 표시로 고를 때).
- **중앙 DB에만 있는 정보**(테넌트 DB 등록 등)는 `centralSqlSession` 으로 읽는다.
- **`HttpServletResponse` 를 받는 `*Impl` 메서드**는 트랜잭션이 걸리지 않는다. 그 안에서 저장·수정하지 않는다.
- **연결을 오래 잡지 않는다.** 테넌트 풀은 작다. 트랜잭션 안에서 외부 호출(메일·파일 전송 등)을 기다리지 않는다.
- **DB 구조를 바꾸면** 테넌트 DB용 SQL도 만든다: [DB 마이그레이션 §6](../db/migrations/README.md). 새 SQL에는 `-- tenant:` 표시가 필요하다.
- 메모리 캐시나 브라우저 저장값의 키를 사용자·문서 번호만으로 만들지 않는다. 테넌트마다 번호가 겹친다. 테넌트 번호(또는 테넌트코드)를 함께 쓴다.

## 검증 기준

```bash
cd backend
mvn test
mvn spring-boot:run
```

- 개발·테스트 도구 환경은 Java 17 이상, Maven 3.8.x를 기준으로 하되, 운영 코드는 Java 8 호환성을 유지하고 위의 별도 API 호환 검증을 수행합니다.
- 빌드와 테스트가 정상적으로 통과해야 작업을 완료로 간주합니다.

## 금지 사항

- 문서 없이 API 구조를 임의로 설계하지 않습니다.
- 기존 패턴을 무시한 대규모 리팩터링을 하지 않습니다.
- DB 변경을 스크립트 없이 코드만 수정하지 않습니다.
- DB 스키마 변경 후 [docs/database/db-schema.md](../docs/database/db-schema.md) 를 최신화하지 않은 채 작업을 완료로 간주하지 않습니다.
- 결과물을 문서화하지 않고 완료로 간주하지 않습니다.

## 소수점 계약 규칙 (서버 계산 문서)

- 소수점 계산·저장은 `DecimalColumnContract`와 모듈 정책 진입점(예: `DecimalPolicy`, 영업은 `DecimalPolicy.forModule("SALES", …)`)을 거칩니다. 컬럼별 자릿수·반올림을 서버 코드에 직접 쓰지 않습니다.
- 계약 JSON은 프론트 `src/shared/config/decimal-column-contract.json` 한 파일을 Maven이 복사해 사용합니다. 예외 컬럼 설정 방법과 JSON 예시, 신규 모듈 적용 절차는 [공통 소수점 계약 가드레일 사양](../docs/spec/20261126/20261126_001_공통_소수점_계약_가드레일_상세사양서.md)을 따릅니다.

## 재고 입출고 규칙

재고를 변경하는 서비스는 `StockLedgerService`로만 수불을 기록하고, 현재고 행은 (창고, Location, 품목, LOT) 정렬 순서로 잠근다. 수정·취소는 역분개로 처리하고 LOT 채번은 독립 소형 풀을 쓴다. 상세와 필수 테스트는 [재고 입출고 업무화면 개발 지침](../docs/spec/20261207/20261207_007_재고입출고_업무화면_개발지침.md)을 따른다.
