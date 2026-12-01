package egovframework.com.common.service;

/**
 * 사용하려는 공유가 없거나 취소·만료되었거나 코드가 맞지 않을 때(화면이 들고 있던 공유가 낡았다는 뜻).
 * 기존 입력 오류 처리와 호환되도록 IllegalArgumentException을 상속한다.
 */
public class ShareUnavailableException extends IllegalArgumentException {
    private static final long serialVersionUID = 1L;
    public static final String MESSAGE = "공유가 취소·만료되었거나 더 이상 사용할 수 없습니다. 다시 공유해 주세요.";

    public ShareUnavailableException() {
        super(MESSAGE);
    }
}
