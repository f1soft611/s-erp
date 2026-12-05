import { useMemo, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, CircularProgress, List, ListItem, ListItemButton, ListItemIcon, ListItemText,
} from '@mui/material';
import { CommonDialog } from '../../../../shared/components/CommonDialog';
import type { DefectItemRow } from '../types/processDefect.types';

type Props = {
  processName: string;
  defectItems: DefectItemRow[];
  /** 대상 공정에 이미 연결되었거나 이번 변경에서 추가한 불량항목 ID. */
  linkedDefectItemIds: ReadonlySet<number>;
  loading: boolean;
  error: string;
  onClose: () => void;
  onConfirm: (selected: DefectItemRow[]) => void;
};

/** 불량항목 관리에 등록된(사용 중) 불량항목 중 공정에 연결할 항목을 고른다. 신규 입력은 지원하지 않는다. */
export function DefectItemPickerDialog({ processName, defectItems, linkedDefectItemIds, loading, error, onClose, onConfirm }: Props) {
  const [checked, setChecked] = useState<ReadonlySet<number>>(new Set());
  const candidates = useMemo(() => defectItems.filter((row) =>
    row.useAt === 'Y' && row.defectItemId !== null && !linkedDefectItemIds.has(row.defectItemId)),
  [defectItems, linkedDefectItemIds]);
  const toggle = (defectItemId: number) => setChecked((current) => {
    const next = new Set(current);
    if (!next.delete(defectItemId)) next.add(defectItemId);
    return next;
  });
  const confirm = () => onConfirm(candidates.filter((row) => row.defectItemId !== null && checked.has(row.defectItemId)));

  return (
    <CommonDialog open onClose={onClose} title="불량항목 선택" size="sm" fullScreenOnMobile
      description={`${processName || '공정'}에 연결할 불량항목을 선택하세요. 불량항목은 불량항목 관리에서 등록합니다.`}
      actions={<>
        <Button variant="contained" disabled={loading || checked.size === 0} onClick={confirm}>추가</Button>
        <Button onClick={onClose}>닫기</Button>
      </>}>
      <Box sx={{ minWidth: 0 }}>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {loading && <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><CircularProgress size={24} aria-label="불량항목 조회 중" /></Box>}
        {!loading && !error && candidates.length === 0 && (
          <Alert severity="info">추가할 수 있는 불량항목이 없습니다. 불량항목 관리에서 먼저 등록해 주세요.</Alert>
        )}
        {!loading && candidates.length > 0 && (
          <List dense aria-label="연결 가능한 불량항목">
            {candidates.map((row) => {
              const defectItemId = row.defectItemId as number;
              return (
                <ListItem key={row.id} disablePadding>
                  <ListItemButton onClick={() => toggle(defectItemId)}>
                    <ListItemIcon sx={{ minWidth: 36 }}>
                      <Checkbox edge="start" disableRipple tabIndex={-1} checked={checked.has(defectItemId)}
                        slotProps={{ input: { 'aria-label': `${row.name} 선택` } }} />
                    </ListItemIcon>
                    <ListItemText primary={row.name} secondary={row.unitCode || undefined} />
                  </ListItemButton>
                </ListItem>
              );
            })}
          </List>
        )}
      </Box>
    </CommonDialog>
  );
}
