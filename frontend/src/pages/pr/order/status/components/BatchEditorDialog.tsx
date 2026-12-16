import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, TextField, Typography,
} from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { FormDateField } from '../../../../../shared/components/FormDateField';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import { cancelBatch, updateBatchQty } from '../../create/services/productionOrder.service';
import type { ProductionBatchItem } from '../../create/types/productionOrder.types';

type Props = {
  mode: 'view' | 'edit' | null;
  item: ProductionBatchItem | null;
  canEdit: boolean;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
};

/**
 * 배치 1건의 수량 수정/삭제만 다룬다. 묶음(연결된 포장계획 구성)을 바꾸려면 삭제 후
 * 등록화면에서 다시 생성해야 한다 — 여기서는 재구성 기능을 두지 않는다.
 */
export function BatchEditorDialog({
  mode, item, canEdit, onClose, onSaved, onDeleted,
}: Props) {
  const open = mode !== null && item !== null;
  const [batchQty, setBatchQty] = useState(0);
  const [productionDt, setProductionDt] = useState('');
  const [weighingDt, setWeighingDt] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const { confirm, dialog: confirmDialog } = useCommonConfirmDialog();

  useEffect(() => {
    if (!item || !open) return;
    setBatchQty(item.batchQty);
    setProductionDt(item.productionDt);
    setWeighingDt(item.weighingDt);
    setFormError('');
  }, [item, open]);

  if (!item) return null;
  const editable = mode === 'edit' && canEdit && item.useAt === 'Y';
  const handleClose = saving ? () => {} : onClose;

  const handleSave = async () => {
    if (!(batchQty > 0)) { setFormError('배치수량은 0보다 커야 합니다.'); return; }
    if (weighingDt > productionDt) { setFormError('계량일자는 배합일자보다 이전이거나 같아야 합니다.'); return; }
    setSaving(true);
    setFormError('');
    try {
      await updateBatchQty(item.productionBatchId, {
        batchQty,
        cancelAt: item.cancelAt,
        ...(productionDt !== item.productionDt ? { productionDt } : {}),
        ...(weighingDt !== item.weighingDt ? { weighingDt } : {}),
      });
      onSaved();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : '저장하지 못했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!await confirm({
      title: '배합계획 삭제',
      description: `${item.batchNo}을(를) 삭제하시겠습니까? 연결된 포장계획은 다시 선택할 수 있는 상태로 돌아갑니다. 묶음을 바꾸려면 삭제 후 등록화면에서 다시 생성해 주세요.`,
      confirmLabel: '삭제', cancelLabel: '닫기',
    })) return;
    setSaving(true);
    setFormError('');
    try {
      await cancelBatch(item.productionBatchId);
      onDeleted();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : '삭제하지 못했습니다.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <CommonDialog
        open={open}
        onClose={handleClose}
        title={`${item.batchNo} 배합계획 ${mode === 'edit' ? '수정' : '조회'}`}
        size="sm"
        fullScreenOnMobile
        actions={(
          <>
            <Button disabled={saving} onClick={handleClose}>닫기</Button>
            {editable ? <Button color="error" disabled={saving} onClick={handleDelete}>삭제</Button> : null}
            {editable ? <Button variant="contained" disabled={saving} onClick={handleSave}>저장</Button> : null}
          </>
        )}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 320 }}>
          {formError ? <Alert severity="error">{formError}</Alert> : null}
          {!editable && mode === 'view' ? <Alert severity="info">조회 모드입니다. 수정하려면 메뉴에서 &quot;수정&quot;을 선택해 주세요.</Alert> : null}
          {!editable && mode === 'edit' ? <Alert severity="info">조회 권한만 있어 수정할 수 없습니다.</Alert> : null}
          <Typography variant="body2" color="text.secondary">
            {item.groupMaterialName} · 연결 포장계획 {item.packageCount}건
          </Typography>
          <FormDateField
            label="배합일자"
            value={productionDt}
            disabled={!editable}
            required
            onChange={setProductionDt}
          />
          <FormDateField
            label="계량일자"
            value={weighingDt}
            disabled={!editable}
            required
            onChange={setWeighingDt}
          />
          {editable ? (
            <Typography variant="caption" color="text.secondary">
              배합일자는 연결된 포장계획의 생산일자보다 늦을 수 없고, 계량일자는 배합일자보다 늦을 수 없습니다.
            </Typography>
          ) : null}
          <TextField
            label={`배치수량(${item.qtyUnit ?? ''})`}
            type="number"
            value={batchQty}
            disabled={!editable}
            onChange={(event) => setBatchQty(Number(event.target.value))}
            slotProps={{ htmlInput: { min: 0 } }}
          />
          <Typography variant="caption" color="text.secondary">
            묶음(연결된 포장계획)을 바꾸려면 이 배치를 삭제한 뒤 등록화면에서 다시 생성해 주세요.
          </Typography>
        </Box>
      </CommonDialog>
      {confirmDialog}
    </>
  );
}
