package egovframework.let.system.tenants.service;

/** 화면에 그대로 보여 줘도 되는 생성 실패 사유. 접속 주소·계정 같은 값을 넣지 않는다. */
public class TenantProvisionException extends RuntimeException {
    private static final long serialVersionUID = 1L;

    public TenantProvisionException(String message) {
        super(message);
    }
}
