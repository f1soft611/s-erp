package egovframework.let.groupware.community.workspace.service;

import java.util.List;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceFavoriteVO;

/** 사용자별 관심 협업방·업무 표. */
public interface WorkspaceFavoriteService {

    List<WorkspaceFavoriteVO> list(LoginVO user) throws Exception;

    /** 조회 권한이 없는 대상은 404. 이미 등록돼 있으면 그대로 둔다. */
    void add(LoginVO user, String type, Long targetId) throws Exception;

    /** 권한을 잃은 대상도 해제할 수 있다. */
    void remove(LoginVO user, String type, Long targetId) throws Exception;
}
