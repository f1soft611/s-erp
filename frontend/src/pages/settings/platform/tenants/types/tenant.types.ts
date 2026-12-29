export type TenantDbStatus = 'CREATING' | 'NORMAL' | 'UPDATE_REQUIRED' | 'FAILED';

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
  failedStep?: string;
};

export type TenantCreateRequest = {
  company: CompanyForm;
  admin: AdminForm;
};

export type TenantRunResult = {
  tenantId: number;
  dbStatus: TenantDbStatus;
  failedStep?: string | null;
  message?: string | null;
  loginId?: string | null;
  temporaryPassword?: string | null;
};

export type TenantMigrationResult = {
  tenantId: number;
  success: boolean;
  appliedVersion: string;
  pendingCount: number;
  message?: string | null;
};

/** 다시 시도할 때 쓰는 저장된 입력값. */
export type TenantRetryTarget = {
  tenantId: string;
  request: TenantCreateRequest;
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
