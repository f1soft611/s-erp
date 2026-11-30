package egovframework.let.groupware.community.workspace.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.groupware.community.workspace.domain.model.WorkspaceColumnVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceColumnCountVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceCommentLocationVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceCommentVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceGroupVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceMemberVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceRoomVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;

@Repository("workspaceDAO")
public class WorkspaceDAO extends EgovAbstractMapper {

    public WorkspaceUserVO selectUserContext(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.selectUserContext", params);
    }

    public List<WorkspaceRoomVO> selectAccessibleRooms(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectAccessibleRooms", params);
    }

    public WorkspaceRoomVO selectRoomById(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.selectRoomById", params);
    }

    /** 사용자 수준 순위(1 read, 2 write, 3 admin). 구성원이 아니면 null. */
    public Integer selectRoomLevelRank(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.selectRoomLevelRank", params);
    }

    public List<WorkspaceColumnVO> selectColumns(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectColumns", params);
    }

    public List<WorkspaceGroupVO> selectGroups(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectGroups", params);
    }

    public List<Map<String, Object>> selectMembers(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectMembers", params);
    }

    public Long insertRoom(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.insertRoom", params);
    }

    public int updateRoom(Map<String, Object> params) throws Exception {
        return update("WorkspaceDAO.updateRoom", params);
    }

    public Long insertColumn(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.insertColumn", params);
    }

    public int updateColumn(Map<String, Object> params) throws Exception {
        return update("WorkspaceDAO.updateColumn", params);
    }

    public int softDeleteColumn(Map<String, Object> params) throws Exception {
        return update("WorkspaceDAO.softDeleteColumn", params);
    }

    public int countPostsInColumn(Map<String, Object> params) throws Exception {
        Integer count = selectOne("WorkspaceDAO.countPostsInColumn", params);
        return count == null ? 0 : count;
    }

    public int assignUnplacedPostsToColumn(Map<String, Object> params) throws Exception {
        return update("WorkspaceDAO.assignUnplacedPostsToColumn", params);
    }

    public int deleteGroupsByRoom(Map<String, Object> params) throws Exception {
        return delete("WorkspaceDAO.deleteGroupsByRoom", params);
    }

    public Long insertGroup(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.insertGroup", params);
    }

    public int insertMember(Map<String, Object> params) throws Exception {
        return insert("WorkspaceDAO.insertMember", params);
    }

    public List<Long> selectExistingUserIds(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectExistingUserIds", params);
    }

    public List<Long> selectExistingDepartmentIds(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectExistingDepartmentIds", params);
    }

    public List<WorkspacePostVO> selectPosts(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectPosts", params);
    }

    public long selectPostCount(Map<String, Object> params) throws Exception {
        Long count = selectOne("WorkspaceDAO.selectPostCount", params);
        return count == null ? 0L : count.longValue();
    }

    public List<WorkspaceColumnCountVO> selectColumnPostCounts(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectColumnPostCounts", params);
    }

    public WorkspacePostVO selectPostById(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.selectPostById", params);
    }

    public Long insertPost(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.insertPost", params);
    }

    public int updatePost(Map<String, Object> params) throws Exception {
        return update("WorkspaceDAO.updatePost", params);
    }

    public int updatePostColumn(Map<String, Object> params) throws Exception {
        return update("WorkspaceDAO.updatePostColumn", params);
    }

    public List<Long> selectRoomAudienceUserIds(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectRoomAudienceUserIds", params);
    }

    public List<WorkspaceCommentVO> selectComments(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectComments", params);
    }

    public WorkspaceCommentLocationVO selectCommentLocation(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.selectCommentLocation", params);
    }

    public WorkspaceCommentVO selectCommentById(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.selectCommentById", params);
    }

    public Long insertComment(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.insertComment", params);
    }

    public int updateComment(Map<String, Object> params) throws Exception {
        return update("WorkspaceDAO.updateComment", params);
    }

    public int softDeleteComment(Map<String, Object> params) throws Exception {
        return update("WorkspaceDAO.softDeleteComment", params);
    }
}
