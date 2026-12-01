package egovframework.com.common.service;

/** 공개 열람 실패 사유. 존재하지 않는 링크는 일반적인 이용 불가로 처리한다. */
public class ShareAccessException extends RuntimeException {
    private static final long serialVersionUID = 1L;
    public static final String MESSAGE = "열 수 없는 링크이거나 코드가 올바르지 않습니다.";

    public enum Reason { UNAVAILABLE, CANCELED, EXPIRED, CODE_INVALID, LOCKED }

    public ShareAccessException() {
        this(Reason.UNAVAILABLE);
    }

    public ShareAccessException(Reason reason) {
        super(reason.name());
    }
}
