package egovframework.com.common.service;

import com.fasterxml.jackson.databind.JsonNode;

import egovframework.com.cmm.LoginVO;

/**
 * 공유할 문서의 스냅샷을 서버가 직접 만드는 문서 종류별 공급자.
 * 클라이언트가 보낸 내용을 저장하지 않고, 사용자의 문서 권한을 확인한 뒤 원본에서 읽어 만든다.
 * 새 문서 종류는 이 인터페이스를 구현한 빈을 추가하면 공유 API가 자동으로 받아들인다.
 */
public interface ShareDocumentProvider {

    /** 공유 링크의 문서 종류 코드(예: SALES_STATEMENT) */
    String docType();

    /**
     * 사용자가 이 문서를 볼 권한이 있는지 확인하고 공유 시점의 제목·내용을 돌려준다.
     * 권한이 없으면 AccessDeniedException, 입력이 잘못되면 IllegalArgumentException,
     * 문서가 없으면 ResponseStatusException(404)을 던진다.
     *
     * @param options 클라이언트가 보내는 표시 옵션(소수점 규칙 등). 문서 내용은 여기에 담지 않는다.
     */
    SharedDocument load(LoginVO user, Long docRefId, JsonNode options) throws Exception;

    class SharedDocument {
        private final String title;
        private final Object payload;

        public SharedDocument(String title, Object payload) {
            this.title = title;
            this.payload = payload;
        }

        public String getTitle() { return title; }
        public Object getPayload() { return payload; }
    }
}
