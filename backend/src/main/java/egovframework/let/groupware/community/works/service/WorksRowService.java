package egovframework.let.groupware.community.works.service;

import java.util.List;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.works.domain.model.WorksImportRowVO;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.groupware.community.works.domain.model.WorksRowBatchRequestVO;
import egovframework.let.groupware.community.works.domain.model.WorksRowPageVO;

public interface WorksRowService {

    WorksRowPageVO listRows(LoginVO user, Long appId, int page, int size, String keyword, String filters,
            String createdFrom, String createdTo) throws Exception;

    void saveRows(LoginVO user, Long appId, WorksRowBatchRequestVO batch) throws Exception;

    /** 표를 조회할 수 있는 사람에게 행 하나의 변경 이력을 준다. */
    SystemChangeHistoryService.ChangeHistoryPage rowHistory(LoginVO user, Long appId, Long rowId, int page, int size)
            throws Exception;

    /** 엑셀 행을 새 행으로 등록한다. 한 행이라도 틀리면 전체를 거부한다. 등록한 행 수를 돌려준다. */
    int importRows(LoginVO user, Long appId, List<WorksImportRowVO> rows) throws Exception;
}
