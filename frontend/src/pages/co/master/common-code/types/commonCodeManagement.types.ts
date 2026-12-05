export type CommonCodeModuleOption = { value: string; label: string };

export const COMMON_CODE_MODULE_COMMON_OPTION: CommonCodeModuleOption = {
  value: '',
  label: '공통',
};

export function normalizeModuleCd(value: unknown): string {
  return String(value ?? '').trim();
}

export type CommonCodeGroupRow = {
  id: string;
  groupCode: string;
  groupNm: string;
  moduleCd: string;
  parentGroupId: string | null;
  groupDc: string;
  sortOrder: number;
  useAt: 'Y' | 'N';
  /** 서버 관리 값. 'Y'면 상세코드 구조를 바꿀 수 없다. 저장 요청에는 보내지 않는다. */
  codeLockYn?: 'Y' | 'N';
};

export type CommonCodeItemRow = {
  id: string;
  groupId: string;
  itemCode: string;
  itemNm: string;
  parentItemId: string | null;
  parentItemNm: string;
  sortOrder: number;
  itemNmAbbr?: string;
  useAt: 'Y' | 'N';
  itemDc: string;
};
