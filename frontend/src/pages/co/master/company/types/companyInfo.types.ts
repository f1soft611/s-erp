export type CompanyInfo = {
  companyName: string;
  businessNo: string;
  businessType: string;
  businessCategory: string;
  presidentName: string;
  postCode: string;
  address: string;
  telephoneNo: string;
  facsimileNo: string;
  stampImage: string;
  logoImage: string;
  /** 연동 중인 본사 거래처명. 조회 응답에만 있고 저장 요청에는 보내지 않는다. */
  headquartersCustomerName?: string;
};
