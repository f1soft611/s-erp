export type CustomerContactRow = {
  contactId: number | string;
  useAt: 'Y' | 'N';
  contactName: string;
  gender: 'M' | 'F' | '';
  positionTitle?: string;
  dutyType?: string;
  deptPosition?: string;
  mobilePhone: string;
  email?: string;
  phone1?: string;
  phone2?: string;
  fax?: string;
  remark?: string;
  cardImage?: string;
  createdBy?: number;
  createdAt?: string;
  updatedBy?: number;
  updatedAt?: string;
};

export type CustomerContactPayload = Pick<
  CustomerContactRow,
  | 'useAt'
  | 'contactName'
  | 'gender'
  | 'positionTitle'
  | 'dutyType'
  | 'deptPosition'
  | 'mobilePhone'
  | 'email'
  | 'phone1'
  | 'phone2'
  | 'fax'
  | 'remark'
  | 'cardImage'
>;

export type CustomerContactChange = CustomerContactPayload & { contactId: string };

export type CustomerContactBatchPayload = {
  contacts: {
    insertedRows: CustomerContactChange[];
    updatedRows: CustomerContactChange[];
    deletedRows: { contactId: string }[];
  };
};
