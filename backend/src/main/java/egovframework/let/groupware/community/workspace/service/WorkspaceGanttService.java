package egovframework.let.groupware.community.workspace.service;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceGanttVO;

public interface WorkspaceGanttService {

    /** 화면 기간과 겹치는 글. 시작일·종료일 항목을 지정한 방만 쓸 수 있다. */
    WorkspaceGanttVO gantt(LoginVO user, Long roomId, String from, String to) throws Exception;
}
