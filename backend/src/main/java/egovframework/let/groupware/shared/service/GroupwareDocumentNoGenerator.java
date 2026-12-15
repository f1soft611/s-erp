package egovframework.let.groupware.shared.service;

/**
 * 그룹웨어 글(공지사항·자료실·협업공간)의 문서번호 발급기. 형식은 {@code PREFIX-YYYYMMDD-NNNN}이며
 * 전자결재 문서번호({@code EA-})와 같은 {@code IdSequenceService} 채번을 쓴다. 한 번 발급한 번호는 바꾸지 않는다.
 * @since 2026.12.14
 */
public interface GroupwareDocumentNoGenerator {

    /** 문서 종류: 번호 접두어와 채번 키(tb_id_sequence.generator_key). */
    enum DocType {
        NOTICE("NT", "NOTICE_POST_NO"),
        ARCHIVE("AR", "ARCHIVE_POST_NO"),
        WORKSPACE("WS", "WORKSPACE_POST_NO");

        private final String prefix;
        private final String generatorKey;

        DocType(String prefix, String generatorKey) {
            this.prefix = prefix;
            this.generatorKey = generatorKey;
        }

        public String getPrefix() {
            return prefix;
        }

        public String getGeneratorKey() {
            return generatorKey;
        }
    }

    /** 테넌트·오늘 날짜 기준 다음 번호를 발급한다(예: {@code NT-20261214-0001}). */
    String issue(DocType type, Long tenantId) throws Exception;
}
