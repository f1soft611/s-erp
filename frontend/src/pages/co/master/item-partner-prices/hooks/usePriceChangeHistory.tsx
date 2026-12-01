import { useCallback, useState, type ReactNode } from 'react';
import HistoryIcon from '@mui/icons-material/History';
import { ChangeHistoryDialog } from '../../../../../shared/components/change-history/ChangeHistoryDialog';
import type { F1GridRowId } from '../../../../../shared/components/f1-grid';
import type { PermissionActionDefinition } from '../../../../../shared/components/PermissionGroup';
import type { ItemPartnerPriceRow, ItemPartnerPriceTradeType } from '../types/itemPartnerPrice.types';

type Options = {
  rows: ItemPartnerPriceRow[];
  tradeType: ItemPartnerPriceTradeType;
  /** 저장하지 않은 변경이 있으면 이력 버튼을 막는다. */
  hasChanges: boolean;
  canRead: boolean;
};

type PriceChangeHistory = {
  onSelectionChange: (rowIds: F1GridRowId[]) => void;
  action: PermissionActionDefinition;
  dialog: ReactNode;
};

const isSavedPrice = (row: ItemPartnerPriceRow) => !String(row.priceId).startsWith('new-price-');

/** 단가 화면 공통: 저장된 단가 행 하나를 선택해 변경 이력을 보는 툴바 버튼과 대화상자. */
export function usePriceChangeHistory({ rows, tradeType, hasChanges, canRead }: Options): PriceChangeHistory {
  const [selectedIds, setSelectedIds] = useState<F1GridRowId[]>([]);
  const [open, setOpen] = useState(false);
  // 그리드는 선택이 같아도 새 배열을 넘기므로, 값이 같으면 상태를 바꾸지 않아 다시 그리기 반복을 막는다.
  const onSelectionChange = useCallback((rowIds: F1GridRowId[]) => {
    setSelectedIds((current) => (
      current.length === rowIds.length && current.every((id, index) => id === rowIds[index]) ? current : rowIds
    ));
  }, []);
  const selected = selectedIds.length === 1 ? rows.find((row) => row.priceId === selectedIds[0]) : undefined;
  const saved = selected && isSavedPrice(selected) ? selected : undefined;
  const docId = saved ? Number(saved.priceId) : NaN;
  const action: PermissionActionDefinition = {
    label: '변경 이력',
    icon: HistoryIcon,
    visible: canRead,
    disabled: !saved || hasChanges || !Number.isFinite(docId),
    onClick: () => setOpen(true),
  };
  const dialog = saved && Number.isFinite(docId) ? (
    <ChangeHistoryDialog
      open={open}
      onClose={() => setOpen(false)}
      docType={tradeType === '매출' ? 'ITEM_SALES_PRICE' : 'ITEM_PURCHASE_PRICE'}
      docId={docId}
      description={`${saved.materialCode} ${saved.materialName} · ${saved.customerCode} ${saved.customerName} · 적용일 ${saved.startDt}`}
    />
  ) : null;
  return { onSelectionChange, action, dialog };
}
