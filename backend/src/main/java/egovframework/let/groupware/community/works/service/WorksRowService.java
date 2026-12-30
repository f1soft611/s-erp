package egovframework.let.groupware.community.works.service;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.works.domain.model.WorksRowBatchRequestVO;
import egovframework.let.groupware.community.works.domain.model.WorksRowPageVO;

public interface WorksRowService {

    WorksRowPageVO listRows(LoginVO user, Long appId, int page, int size, String keyword, String filters,
            String createdFrom, String createdTo) throws Exception;

    void saveRows(LoginVO user, Long appId, WorksRowBatchRequestVO batch) throws Exception;
}
