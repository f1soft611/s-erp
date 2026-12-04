import type { F1GridColumn } from '../../../../../shared/components/f1-grid';
import { sanitizeCustomerNumberInput } from '../utils/customerNumberInput';
import type { CustomerContactRow } from '../types/customerContact.types';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function createCustomerContactRow(): CustomerContactRow {
  return {
    contactId: `new-contact-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    useAt: 'Y',
    contactName: '',
    gender: 'M',
    positionTitle: '',
    dutyType: '',
    deptPosition: '',
    mobilePhone: '',
    email: '',
    phone1: '',
    phone2: '',
    fax: '',
    remark: '',
    cardImage: '',
  };
}

export function createCustomerContactColumns(canEdit: boolean): F1GridColumn<CustomerContactRow>[] {
  return [
    { field: 'contactId', headerName: 'No', width: 56, type: 'rownumber', align: 'center' },
    {
      field: 'useAt',
      headerName: '기본사용',
      type: 'select',
      width: 90,
      align: 'center',
      options: [
        { value: 'Y', label: '사용' },
        { value: 'N', label: '미사용' },
      ],
      editable: canEdit,
    },
    {
      field: 'contactName',
      headerName: '거래처담당자명',
      width: 140,
      editable: canEdit,
      required: true,
      validate: (value) => (typeof value === 'string' && value.trim().length > 0) || '거래처담당자명을 입력해 주세요.',
    },
    {
      field: 'gender',
      headerName: '성별',
      type: 'select',
      width: 80,
      align: 'center',
      options: [
        { value: 'M', label: '남' },
        { value: 'F', label: '여' },
      ],
      editable: canEdit,
      required: true,
    },
    { field: 'positionTitle', headerName: '직함', width: 100, editable: canEdit },
    { field: 'dutyType', headerName: '담당구분', width: 110, editable: canEdit },
    { field: 'deptPosition', headerName: '소속및직위', width: 120, editable: canEdit },
    {
      field: 'mobilePhone',
      headerName: '핸드폰',
      width: 130,
      editable: canEdit,
      required: true,
      inputFormat: { type: 'korean-phone', maxDigits: 11 },
      sanitizeInput: sanitizeCustomerNumberInput,
      validate: (value) => Boolean(String(value ?? '').trim()) || '핸드폰을 입력해 주세요.',
    },
    {
      field: 'email',
      headerName: 'Email',
      width: 170,
      editable: canEdit,
      validate: (value) => !String(value ?? '').trim() || EMAIL.test(String(value).trim()) || '이메일 형식이 올바르지 않습니다.',
    },
    {
      field: 'phone1', headerName: '전화번호1', width: 120, editable: canEdit,
      inputFormat: { type: 'korean-phone', maxDigits: 11 }, sanitizeInput: sanitizeCustomerNumberInput,
    },
    {
      field: 'phone2', headerName: '전화번호2', width: 120, editable: canEdit,
      inputFormat: { type: 'korean-phone', maxDigits: 11 }, sanitizeInput: sanitizeCustomerNumberInput,
    },
    {
      field: 'fax', headerName: 'Fax', width: 120, editable: canEdit,
      inputFormat: { type: 'korean-phone', maxDigits: 11 }, sanitizeInput: sanitizeCustomerNumberInput,
    },
    { field: 'remark', headerName: '비고', width: 200, editable: canEdit },
    {
      field: 'cardImage',
      headerName: '명함사진',
      type: 'image',
      width: 90,
      align: 'center',
      editable: canEdit,
      imageOptions: { compress: { maxSide: 800, maxLength: 1.5 * 1024 * 1024 } },
    },
  ];
}
