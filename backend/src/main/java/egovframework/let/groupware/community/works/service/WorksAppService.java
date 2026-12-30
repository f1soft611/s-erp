package egovframework.let.groupware.community.works.service;

import java.util.List;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.works.domain.model.WorksAppSaveRequestVO;
import egovframework.let.groupware.community.works.domain.model.WorksAppVO;

public interface WorksAppService {

    List<WorksAppVO> listApps(LoginVO user) throws Exception;

    WorksAppVO getApp(LoginVO user, Long appId) throws Exception;

    WorksAppVO createApp(LoginVO user, WorksAppSaveRequestVO request) throws Exception;

    WorksAppVO updateApp(LoginVO user, Long appId, WorksAppSaveRequestVO request) throws Exception;

    void deleteApp(LoginVO user, Long appId) throws Exception;
}
