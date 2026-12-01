package egovframework.com.common.service;

/** 같은 공유를 같은 수신자에게 방금 이미 보냈을 때(두 탭 동시 발송, 요청 재전송 방지). */
public class DuplicateMailException extends RuntimeException {
    private static final long serialVersionUID = 1L;
    public static final String MESSAGE = "같은 수신자에게 방금 메일을 보냈습니다. 잠시 후 다시 시도해 주세요.";

    public DuplicateMailException() {
        super(MESSAGE);
    }
}
