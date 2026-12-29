package egovframework.let.system.tenants.domain.model;

import lombok.Getter;
import lombok.Setter;

/** 테넌트 등록 화면의 회사 기본정보. */
@Getter
@Setter
public class TenantCompanyVO {
    private String businessNo;
    private String companyName;
    private String presidentName;
    private String corporateNo;
    private String businessType;
    private String businessCategory;
    private String postCode;
    private String address;
    private String telephoneNo;
    private String facsimileNo;
}
