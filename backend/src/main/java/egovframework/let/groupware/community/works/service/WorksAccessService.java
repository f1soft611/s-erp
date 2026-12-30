package egovframework.let.groupware.community.works.service;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;

/** 업무 표 권한(read &lt; write &lt; admin). 메뉴 권한과 사용자 확인은 WorkspaceAccessService 를 함께 쓴다. */
public interface WorksAccessService {

    /** 구성원이 아니거나 표가 없으면 404(존재 숨김), 최소 수준 미만이면 403. */
    int requireAppLevel(LoginVO user, WorkspaceUserVO me, Long appId, int minLevel, String forbiddenMessage)
            throws Exception;
}
