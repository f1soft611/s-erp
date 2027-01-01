package egovframework.let.groupware.community.workspace.service;

import java.util.List;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceRoomSaveRequestVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceRoomVO;

public interface WorkspaceRoomService {

    List<WorkspaceRoomVO> listRooms(LoginVO user) throws Exception;

    WorkspaceRoomVO createRoom(LoginVO user, WorkspaceRoomSaveRequestVO request) throws Exception;

    WorkspaceRoomVO updateRoom(LoginVO user, Long roomId, WorkspaceRoomSaveRequestVO request) throws Exception;

    /** 방 관리자만. 데이터는 남기고 숨긴다. */
    void deleteRoom(LoginVO user, Long roomId) throws Exception;
}
