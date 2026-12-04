# 거래처담당자 테이블 추가 변경 이력

- 날짜: 2026-12-04
- 대상: `tb_customer_contact`(신규), 참조 `tb_customer_info`, `tb_tenant`
- 내용: 거래처등록(co/master/customers) 화면의 "추가정보관리" 도움창에서 거래처 1건에 담당자 여러 명을 등록하기 위한 자식 테이블. MES 거래처등록 화면의 "거래처담당자" 탭(기본사용/거래처담당자명/성별/직함/담당구분/소속및직위/핸드폰/Email/전화번호1·2/Fax/비고/명함사진)을 참고했다.
- 담당구분(`duty_type`)은 별도 공통코드 없이 자유 텍스트로 둔다(사용자 결정, 추후 필요 시 코드화).
- 명함사진은 담당자 1명당 1장이라 품목이미지(`tb_material_images`)처럼 별도 테이블로 분리하지 않고 `card_image` 컬럼을 테이블에 직접 둔다. 처음에는 BYTEA + 파일명/타입 컬럼(품목이미지 방식)으로 설계했으나, F1Grid가 이미 네이티브로 지원하는 "그리드 행 1개에 이미지 1장" 패턴(`type: 'image'` 컬럼, `tb_process.image TEXT`처럼 `data:image/...;base64,...` 문자열을 그대로 저장)이 더 단순하다는 리뷰 결과에 따라 `card_image TEXT` 단일 컬럼으로 바꿨다. 압축·인코딩은 클라이언트에서 처리하고, 값은 일반 배치 저장 payload의 문자열 필드로 함께 오가므로 별도 업로드/다운로드/삭제 API가 필요 없다.
- 감사컬럼(`created_by`/`updated_by`)은 `tb_customer_info`가 실제로는 VARCHAR 컬럼에 사용자 ID 숫자를 문자열로 저장하는 것과 같은 방식(`tb_item_default_supplier`와 동일 패턴)을 그대로 따라 VARCHAR(100)로 둔다. 서비스 코드의 Java 필드 타입은 `CustomerInfoVO`처럼 `Long`을 쓰면 된다(기존 거래처 저장 코드에서 이미 검증된 방식).
- 제약: FK는 `(customer_id, tenant_id)` 복합키로 `tb_customer_info`의 `uq_customer_id_tenant_id`를 참조(테넌트 격리). `gender`는 `CHECK IN ('M','F')`, `use_at`은 `CHECK IN ('Y','N')`.
- 영향: 신규 테이블이라 기존 데이터·기능에 영향 없음.
- 스크립트: [20261204_006_create_customer_contact.sql](20261204_006_create_customer_contact.sql). 이미 테이블이 있으면 중단한다.
- 롤백: [20261204_006_rollback_customer_contact.sql](20261204_006_rollback_customer_contact.sql). 데이터가 있으면 중단한다.
- 확인 범위: 읽기 전용 MCP로 `tb_customer_info`의 실제 컬럼 타입(특히 `created_by`/`updated_by`가 VARCHAR라는 점)과 `uq_customer_id_tenant_id` 제약을 확인했다. 실제 DB에는 적용하지 않았다.
