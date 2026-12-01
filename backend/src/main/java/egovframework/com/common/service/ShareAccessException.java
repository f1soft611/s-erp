package egovframework.com.common.service;

/**
 * 공개 열람 실패. 없는 링크·만료·취소·코드 오입력·잠금을 외부에서 구분할 수 없도록 항상 같은 메시지를 쓴다.
 */
public class ShareAccessException extends RuntimeException {
    private static final long serialVersionUID = 1L;
    public static final String MESSAGE = "열 수 없는 링크이거나 코드가 올바르지 않습니다.";

    public ShareAccessException() {
        super(MESSAGE);
    }
}
