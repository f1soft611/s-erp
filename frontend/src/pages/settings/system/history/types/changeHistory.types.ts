import type { ChangeActionCd } from '../../../../../shared/types/changeHistory';

export {
  CHANGE_ACTION_LABELS,
  CHANGE_HISTORY_PAGE_SIZE,
  type ChangeActionCd,
  type ChangeHistoryResult,
  type ChangeHistoryRow,
} from '../../../../../shared/types/changeHistory';

export type ChangeHistoryQuery = {
  from: string;
  to: string;
  moduleCd?: string;
  docType?: string;
  actionCd?: ChangeActionCd;
  keyword?: string;
  unpaged: boolean;
  recentOnly: boolean;
};
