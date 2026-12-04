export type CustomerRow = {
  customerId: number | string;
  tenantId?: number;
  customerCode: string;
  customerName: string;
  custNameAbbr: string;
  presidentName: string;
  businessNo: string;
  juridNo: string;
  businessStatus1: string;
  businessItem1: string;
  businessKind1?: number | null;
  businessKind2?: number | null;
  businessKind1Name?: string;
  businessKind2Name?: string;
  /** 분류1의 시스템 코드. 본사(HQ)를 알아보는 데 쓴다. */
  businessKind1SystemCode?: string;
  custNameEng?: string;
  countryCode?: string;
  postCode: string;
  address: string;
  addressDetail?: string;
  addressEng?: string;
  telephoneNo: string;
  telephoneNo2?: string;
  facsimileNo: string;
  emailAddress?: string;
  taxInvoiceEmail?: string;
  salesManagerUserId?: number | null;
  salesManagerUserName?: string;
  custMemo: string;
  useAt: 'Y' | 'N';
  createdBy?: number;
  createdAt?: string;
  updatedBy?: number;
  updatedAt?: string;
};

export type CustomerFilters = {
  keyword?: string;
  presidentName?: string;
  businessNo?: string;
  juridNo?: string;
  businessStatus1?: string;
  businessItem1?: string;
  businessKind1?: number;
  businessKind2?: number;
  countryCode?: string;
  salesManagerName?: string;
  useAt?: 'Y' | 'N';
};

export type CustomerChange = CustomerPayload & { customerId: string };

export type CustomerBatchPayload = {
  customers: {
    insertedRows: CustomerChange[];
    updatedRows: CustomerChange[];
    deletedRows: CustomerChange[];
  };
};

export type CustomerPayload = Pick<
  CustomerRow,
  | 'customerCode'
  | 'customerName'
  | 'custNameAbbr'
  | 'presidentName'
  | 'businessNo'
  | 'juridNo'
  | 'businessStatus1'
  | 'businessItem1'
  | 'businessKind1'
  | 'businessKind2'
  | 'custNameEng'
  | 'countryCode'
  | 'postCode'
  | 'address'
  | 'addressDetail'
  | 'addressEng'
  | 'telephoneNo'
  | 'telephoneNo2'
  | 'facsimileNo'
  | 'emailAddress'
  | 'taxInvoiceEmail'
  | 'salesManagerUserId'
  | 'custMemo'
  | 'useAt'
>;
