package egovframework.let.groupware.community.workspace.service;

import java.util.List;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUnreadVO;

/** 방 목록의 안 읽은 글 표시. */
public interface WorkspaceUnreadService {

    List<WorkspaceUnreadVO> list(LoginVO user) throws Exception;

    void markRead(LoginVO user, Long roomId) throws Exception;
}
