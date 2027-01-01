package egovframework.let.groupware.community.workspace.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.groupware.community.workspace.domain.model.WorkspaceGanttItemVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceColumnVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceColumnCountVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceCommentLocationVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceCommentVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceFavoriteVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUnreadVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceGroupVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceMemberVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceRoomVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;

@Repository("workspaceDAO")
public class WorkspaceDAO extends EgovAbstractMapper {

    public String selectChartSettings(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.selectChartSettings", params);
    }

    public int upsertChartSettings(Map<String, Object> params) throws Exception {
        return insert("WorkspaceDAO.upsertChartSettings", params);
    }

    public int deleteChartSettings(Map<String, Object> params) throws Exception {
        return delete("WorkspaceDAO.deleteChartSettings", params);
    }

    public List<Map<String, Object>> selectChartData(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectChartData", params);
    }

    public Long insertNotify(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.insertNotify", params);
    }

    public Long selectUserIdByLoginCode(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.selectUserIdByLoginCode", params);
    }

    public WorkspaceUserVO selectUserContext(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.selectUserContext", params);
    }

    public List<WorkspaceFavoriteVO> selectFavorites(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectFavorites", params);
    }

    public int insertFavorite(Map<String, Object> params) throws Exception {
        return insert("WorkspaceDAO.insertFavorite", params);
    }

    public int deleteFavorite(Map<String, Object> params) throws Exception {
        return delete("WorkspaceDAO.deleteFavorite", params);
    }

    public int insertReadBaselines(Map<String, Object> params) throws Exception {
        return insert("WorkspaceDAO.insertReadBaselines", params);
    }

    public List<WorkspaceUnreadVO> selectUnreadCounts(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectUnreadCounts", params);
    }

    public int insertPostView(Map<String, Object> params) throws Exception {
        return insert("WorkspaceDAO.insertPostView", params);
    }

    public int countPostViews(Map<String, Object> params) throws Exception {
        Integer count = selectOne("WorkspaceDAO.countPostViews", params);
        return count == null ? 0 : count.intValue();
    }

    public int upsertRead(Map<String, Object> params) throws Exception {
        return insert("WorkspaceDAO.upsertRead", params);
    }

    public List<WorkspaceRoomVO> selectAccessibleRooms(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectAccessibleRooms", params);
    }

    public WorkspaceRoomVO selectRoomById(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.selectRoomById", params);
    }

    /** 사용자 수준 순위(1 read, 2 write, 3 admin). 구성원이 아니면 null. */
    public int softDeleteRoom(Map<String, Object> params) throws Exception {
        return update("WorkspaceDAO.softDeleteRoom", params);
    }

    public List<egovframework.let.groupware.community.workspace.domain.model.WorkspaceFieldVO> selectFields(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectFields", params);
    }

    public Long insertField(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.insertField", params);
    }

    public int updateField(Map<String, Object> params) throws Exception {
        return update("WorkspaceDAO.updateField", params);
    }

    public int updateFieldAutoFrom(Map<String, Object> params) throws Exception {
        return update("WorkspaceDAO.updateFieldAutoFrom", params);
    }

    public int softDeleteField(Map<String, Object> params) throws Exception {
        return update("WorkspaceDAO.softDeleteField", params);
    }

    public int updateRoomDesignations(Map<String, Object> params) throws Exception {
        return update("WorkspaceDAO.updateRoomDesignations", params);
    }

    public int countPostsWithValue(Map<String, Object> params) throws Exception {
        Integer count = selectOne("WorkspaceDAO.countPostsWithValue", params);
        return count == null ? 0 : count;
    }

    public int updatePostValues(Map<String, Object> params) throws Exception {
        return update("WorkspaceDAO.updatePostValues", params);
    }

    public int softDeletePost(Map<String, Object> params) throws Exception {
        return update("WorkspaceDAO.softDeletePost", params);
    }

    public List<Map<String, Object>> countPostsByValue(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.countPostsByValue", params);
    }

    public List<Map<String, Object>> selectGroupUsers(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectGroupUsers", params);
    }

    public Long selectUserDepartmentId(Map<String, Object> params) throws Exception {
        return selectOne("WorkspaceDAO.selectUserDepartmentId", params);
    }

    public List<WorkspacePostVO> selectSheetRows(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectSheetRows", params);
    }

    public long selectSheetCount(Map<String, Object> params) throws Exception {
        Long count = selectOne("WorkspaceDAO.selectSheetCount", params);
        return count == null ? 0L : count;
    }

    public List<WorkspaceGanttItemVO> selectGanttItems(Map<String, Object> params) throws Exception {
        return selectList("WorkspaceDAO.selectGanttItems", params);
    }

    public long countUndatedPosts(Map<String, Object> params) throws Exception {
        Long count = selectOne("WorkspaceDAO.countUndatedPosts", params);
        return count == null ? 0L : count;
    }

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
