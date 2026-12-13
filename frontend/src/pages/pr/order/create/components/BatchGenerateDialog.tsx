import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';

export type BatchGenerateGroupDraft = {
  groupMaterialId: number;
  groupMaterialName: string;
  packageCount: number;
  totalQty: number | null;
  qtyBasis: 'PLATE' | 'COUNT' | 'WEIGHT' | null;
  qtyUnit: string | null;
  /** 판당수량이 없는 완제품이 하나라도 섞여 있으면 이 그룹은 생성할 수 없다. */
  blocked: boolean;
  /** blocked가 true일 때 구체적인 사유(판당수량·품목 중량·작업표준서 누락 등). */
  blockedReason: string | null;
  /** 이미 배치가 연결된 포장계획이 섞여 있으면 재생성 확인 문구를 보여준다. */
  hasExistingBatch: boolean;
  /** 이미 생성돼 있던 배치수. 재생성 시 배치수 기본값으로 삼아 재입력을 줄인다. */
  existingBatchCount: number;
};

type Props = {
  open: boolean;
  groups: BatchGenerateGroupDraft[];
  onClose: () => void;
  onConfirm: (batchCounts: Record<number, number>) => void;
};

export function BatchGenerateDialog({ open, groups, onClose, onConfirm }: Props) {
  const [batchCounts, setBatchCounts] = useState<Record<number, number>>({});

  useEffect(() => {
    if (!open) return;
    setBatchCounts(Object.fromEntries(
      groups.map((group) => [group.groupMaterialId, Math.max(group.existingBatchCount, 1)]),
    ));
  }, [open, groups]);

  const hasBlocked = groups.some((group) => group.blocked);
  const hasExisting = groups.some((group) => group.hasExistingBatch);
  const creatable = groups.filter((group) => !group.blocked);
  const exceedsTotal = (group: BatchGenerateGroupDraft) => {
    const count = batchCounts[group.groupMaterialId];
    return group.qtyBasis !== 'WEIGHT' && group.totalQty !== null && count > group.totalQty;
  };
  const invalidCount = creatable.some((group) => !(batchCounts[group.groupMaterialId] > 0) || exceedsTotal(group));

  return (
    <CommonDialog
      open={open}
      onClose={onClose}
      title="배합계획 생성"
      size="md"
      fullScreenOnMobile
      actions={(
        <>
          <Button onClick={onClose}>취소</Button>
          <Button
            variant="contained"
            disabled={creatable.length === 0 || invalidCount}
            onClick={() => onConfirm(batchCounts)}
          >
            생성
          </Button>
        </>
      )}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0 }}>
        <Typography variant="body2" color="text.secondary">
          체크한 포장계획을 품군별로 묶었습니다. 품군마다 배치수를 입력하세요. 총 수량을 배치수로 나눈 몫을 각 배치에 배분하고, 나머지는 마지막 배치에 더합니다.
        </Typography>
        {hasBlocked ? (
          <Alert severity="error">
            생성할 수 없는 품군이 있습니다(사유는 아래 표에서 확인하세요).
          </Alert>
        ) : null}
        {hasExisting ? (
          <Alert severity="warning">
            이미 배합계획이 생성된 포장계획이 섞여 있습니다. 생성하면 기존 배치를 비우고 다시 만듭니다.
          </Alert>
        ) : null}
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>품군</TableCell>
              <TableCell align="right">포장계획 건수</TableCell>
              <TableCell align="right">예상 수량</TableCell>
              <TableCell align="right" sx={{ width: 140 }}>배치수</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {groups.map((group, index) => (
              <TableRow key={group.groupMaterialId}>
                <TableCell>{group.groupMaterialName}</TableCell>
                <TableCell align="right">{group.packageCount}</TableCell>
                <TableCell align="right">{group.blocked ? (group.blockedReason ?? '생성 불가') : group.totalQty}</TableCell>
                <TableCell align="right">
                  <TextField
                    size="small"
                    type="number"
                    autoFocus={index === 0 && !group.blocked}
                    disabled={group.blocked}
                    value={batchCounts[group.groupMaterialId] ?? 1}
                    error={!group.blocked && exceedsTotal(group)}
                    helperText={!group.blocked && exceedsTotal(group) ? `${group.totalQty}${group.qtyUnit ?? ''} 이하로 입력해 주세요.` : undefined}
                    onFocus={(event) => event.target.select()}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      setBatchCounts((current) => ({ ...current, [group.groupMaterialId]: next }));
                    }}
                    slotProps={{ htmlInput: { min: 1, step: 1, style: { textAlign: 'right' } } }}
                    sx={{ width: 140 }}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </CommonDialog>
  );
}
