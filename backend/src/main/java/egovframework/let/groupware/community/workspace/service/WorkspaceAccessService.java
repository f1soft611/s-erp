package egovframework.let.groupware.community.workspace.service;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;

/**
 * 협업공간 접근 판정. 메뉴 권한(GW_WORKSPACE)과 방 권한(read &lt; write &lt; admin)을 서버에서 확인한다.
 */
public interface WorkspaceAccessService {

    int LEVEL_READ = 1;
    int LEVEL_WRITE = 2;
    int LEVEL_ADMIN = 3;

    /** 인증과 메뉴 read 권한을 확인한다. 없으면 401/403. */
    MenuPermissionVO requireMenuPermission(LoginVO user) throws Exception;

    /** 로그인 사용자를 tb_user 기준으로 확인한다. */
    WorkspaceUserVO requireUser(LoginVO user) throws Exception;

    /** 방 수준 순위. 구성원이 아니거나 방이 없으면 404(존재 숨김), 최소 수준 미만이면 403. */
    int requireRoomLevel(LoginVO user, WorkspaceUserVO workspaceUser, Long roomId, int minLevel, String forbiddenMessage) throws Exception;

    String levelName(int rank);

    int levelRank(String level);
}
