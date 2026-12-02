package egovframework.com.common.service;

import java.util.Map;

import egovframework.com.cmm.LoginVO;

public interface CommonShortLinkService {
    String issueInternal(LoginVO user, String contentType, Long contentId) throws Exception;
    Map<String, Object> resolveInternalDetails(LoginVO user, String code) throws Exception;
    String scopeOf(String code);
}
