package egovframework.let.co.master.company.service;

import egovframework.let.co.master.company.domain.model.CompanyInfoVO;

public interface CompanyInfoService {

    CompanyInfoVO getCompanyInfo(Long tenantId) throws Exception;

    /** 화면 상단에 표시할 로고. 등록하지 않았으면 null. */
    String getCompanyLogo(Long tenantId) throws Exception;

    /** 본사 거래처가 있으면 같은 트랜잭션에서 겹치는 항목을 그 거래처에도 반영한다. */
    CompanyInfoVO updateCompanyInfo(Long tenantId, Long currentUserId, CompanyInfoVO payload) throws Exception;
}
