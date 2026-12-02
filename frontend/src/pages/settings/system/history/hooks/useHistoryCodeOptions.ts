import { useEffect, useState } from 'react';
import {
  fetchCommonCodeGroups,
  fetchCommonCodeItems,
  fetchCommonCodeModuleOptions,
} from '../../../../co/master/common-code/services/commonCodeManagement.service';

export type HistoryCodeOption = { value: string; label: string; id?: string; parentId?: string | null };
export type HistoryCodeOptions = Record<string, HistoryCodeOption[]>;

/** 이력관리 탭이 쓰는 공통코드 그룹 코드. 시드: docs/database/20261202/20261202_001_seed_history_common_codes.sql */
export const HISTORY_CODE_GROUPS = {
  changeAction: 'CHANGE_ACTION',
  changeModule: 'CHANGE_MODULE',
  changeDocType: 'CHANGE_DOC_TYPE',
  mailStatus: 'MAIL_STATUS',
  mailType: 'MAIL_TYPE',
} as const;

export const labelOf = (options: HistoryCodeOption[] | undefined, value: string | null | undefined): string => {
  if (!value) return '';
  return options?.find((option) => option.value === value)?.label ?? value;
};

/**
 * 공통코드 그룹의 사용 중인 항목을 선택지로 읽는다. withModules 이면 모듈관리에 등록된 사용 중 모듈도 함께 읽는다.
 * 읽지 못하거나 그룹이 없으면 빈 선택지를 돌려 주며, 화면은 코드 원문을 그대로 표시한다.
 */
export function useHistoryCodeOptions(groupCodes: readonly string[], withModules = false) {
  const [options, setOptions] = useState<HistoryCodeOptions>({});
  const [modules, setModules] = useState<HistoryCodeOption[]>([]);
  const groupKey = groupCodes.join('|');

  useEffect(() => {
    let active = true;
    const codes = groupKey ? groupKey.split('|') : [];
    const loadGroups = async (): Promise<HistoryCodeOptions> => {
      const groups = await fetchCommonCodeGroups();
      const entries = await Promise.all(codes.map(async (code) => {
        const group = groups.find((candidate) => candidate.groupCode === code && candidate.useAt === 'Y');
        if (!group) return [code, [] as HistoryCodeOption[]] as const;
        const items = await fetchCommonCodeItems(group.id);
        return [code, items
          .filter((item) => item.useAt === 'Y')
          .sort((left, right) => left.sortOrder - right.sortOrder)
          .map((item) => ({ value: item.itemCode, label: item.itemNm, id: item.id, parentId: item.parentItemId }))] as const;
      }));
      return Object.fromEntries(entries);
    };
    void loadGroups().then((result) => { if (active) setOptions(result); }).catch(() => undefined);
    if (withModules) {
      void fetchCommonCodeModuleOptions().then((result) => { if (active) setModules(result); }).catch(() => undefined);
    }
    return () => { active = false; };
  }, [groupKey, withModules]);

  return { options, modules };
}
