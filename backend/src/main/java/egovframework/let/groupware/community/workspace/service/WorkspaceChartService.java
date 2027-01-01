package egovframework.let.groupware.community.workspace.service;

import java.util.List;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.works.domain.model.WorksChartResultVO;
import egovframework.let.groupware.community.works.domain.model.WorksChartVO;

/** 방 표 보기의 사용자별 차트. 조회 권한이 있으면 자기 설정을 저장할 수 있다. */
public interface WorkspaceChartService {

    WorksChartResultVO listCharts(LoginVO user, Long roomId, String keyword, String createdFrom, String createdTo,
            String filters, String statusIds) throws Exception;

    void saveCharts(LoginVO user, Long roomId, List<WorksChartVO> charts) throws Exception;

    void resetCharts(LoginVO user, Long roomId) throws Exception;
}
