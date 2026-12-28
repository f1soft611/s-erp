package egovframework.let.co.master.workday.service.impl;

/** 공휴일 API 를 사용할 수 없을 때의 오류. 메시지는 화면에 그대로 보여 주므로 URL·인증키를 담지 않는다. */
public class HolidayApiException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public HolidayApiException(String message) {
        super(message);
    }
}
