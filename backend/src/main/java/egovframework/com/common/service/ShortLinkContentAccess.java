package egovframework.com.common.service;

import java.util.Map;

import egovframework.com.cmm.LoginVO;

public interface ShortLinkContentAccess {
    void requireReadable(LoginVO user, String contentType, Long contentId) throws Exception;
    Map<String, Object> noticePreview(LoginVO user, Long contentId) throws Exception;
    Map<String, Object> workspacePostPreview(LoginVO user, Long contentId) throws Exception;
}
