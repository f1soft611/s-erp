package egovframework.com.common.service;

/** 같은 문서에 이미 유효한 공유가 있어 새 공유를 만들 수 없을 때. 기존 공유를 취소해야 한다. */
public class ShareConflictException extends RuntimeException {
    private static final long serialVersionUID = 1L;
    public static final String MESSAGE = "이미 공유 중인 문서입니다. 기존 공유를 취소한 뒤 다시 공유하세요.";

    public ShareConflictException() {
        super(MESSAGE);
    }
}
