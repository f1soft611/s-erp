export type TenantDbStatus = 'NORMAL' | 'UPDATE_REQUIRED' | 'FAILED';

export type TenantRow = {
  id: string;
  tenantCode: string;
  tenantName: string;
  dbName: string;
  dbServer: string;
  dbStatus: TenantDbStatus;
  appliedVersion: string;
  pendingCount: number;
  use: boolean;
  central: boolean;
};

export type CompanyForm = {
  businessNo: string;
  companyName: string;
  presidentName: string;
  corporateNo: string;
  businessType: string;
  businessCategory: string;
  postCode: string;
  address: string;
  telephoneNo: string;
  facsimileNo: string;
};

export type AdminForm = {
  adminName: string;
  adminEmail: string;
  loginId: string;
};
