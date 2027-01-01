package egovframework.let.groupware.community.workspace.service;

import java.util.List;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUnreadVO;

/** 방 목록의 안 읽은 글 표시. */
public interface WorkspaceUnreadService {

    List<WorkspaceUnreadVO> list(LoginVO user) throws Exception;

    void markRead(LoginVO user, Long roomId) throws Exception;

    /** 글을 읽었다고 남기고 지금까지 읽은 사람 수를 돌려준다. 한 사람은 한 번만 센다. */
    int markPostRead(LoginVO user, Long postId) throws Exception;
}
