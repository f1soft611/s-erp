import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, FormControlLabel, TextField, Typography,
} from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { FormDateField } from '../../../../../shared/components/FormDateField';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import { cancelPackage, updatePackage } from '../../create/services/productionOrder.service';
import type { ProductionPackageItem } from '../../create/types/productionOrder.types';

type Props = {
  mode: 'view' | 'edit' | null;
  item: ProductionPackageItem | null;
  canEdit: boolean;
  onClose: () => void;
  onSaved: () => void;
  onCanceled: () => void;
};

/** 포장계획 1건의 조회/수정/취소만 다룬다. 다른 포장계획과 묶어 배치를 새로 구성하는 기능은 없다(등록화면 전용). */
export function PackageEditorDialog({
  mode, item, canEdit, onClose, onSaved, onCanceled,
}: Props) {
  const open = mode !== null && item !== null;
  const [qtyEa, setQtyEa] = useState(0);
  const [deliveryDt, setDeliveryDt] = useState('');
  const [remark, setRemark] = useState('');
  const [cancelAt, setCancelAt] = useState<'Y' | 'N'>('N');
  const [outsourcedAt, setOutsourcedAt] = useState<'Y' | 'N'>('N');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const { confirm, dialog: confirmDialog } = useCommonConfirmDialog();

  useEffect(() => {
    if (!item || !open) return;
    setQtyEa(item.qtyEa);
    setDeliveryDt(item.deliveryDt ?? '');
    setRemark(item.remark);
    setCancelAt(item.cancelAt);
    setOutsourcedAt(item.outsourcedAt);
    setFormError('');
  }, [item, open]);

  if (!item) return null;
  const editable = mode === 'edit' && canEdit && item.useAt === 'Y';
  const deliveryDtEditable = editable && item.sourceType === 'DIRECT';
  const handleClose = saving ? () => {} : onClose;

  const handleSave = async () => {
    if (!(qtyEa > 0)) { setFormError('생산량은 0보다 커야 합니다.'); return; }
    setSaving(true);
    setFormError('');
    try {
      await updatePackage(item.productionPackageId, {
        qtyEa, deliveryDt: deliveryDt || null, remark, cancelAt, outsourcedAt,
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
      title: '포장계획 취소',
      description: `${item.packageNo}을(를) 취소하시겠습니까?`,
      confirmLabel: '취소', cancelLabel: '닫기',
    })) return;
    setSaving(true);
    setFormError('');
    try {
      await cancelPackage(item.productionPackageId);
      onCanceled();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : '취소하지 못했습니다.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <CommonDialog
        open={open}
        onClose={handleClose}
        title={`${item.packageNo} 포장계획 ${mode === 'edit' ? '수정' : '조회'}`}
        size="sm"
        fullScreenOnMobile
        actions={(
          <>
            <Button disabled={saving} onClick={handleClose}>닫기</Button>
            {editable ? (
              <Button color="error" disabled={saving || item.batchCount > 0} onClick={handleDelete}>취소</Button>
            ) : null}
            {editable ? (
              <Button variant="contained" disabled={saving} onClick={handleSave}>저장</Button>
            ) : null}
          </>
        )}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 320 }}>
          {formError ? <Alert severity="error">{formError}</Alert> : null}
          {!editable && mode === 'view' ? <Alert severity="info">조회 모드입니다. 수정하려면 메뉴에서 &quot;수정&quot;을 선택해 주세요.</Alert> : null}
          {!editable && mode === 'edit' ? <Alert severity="info">조회 권한만 있어 수정할 수 없습니다.</Alert> : null}
          {editable && item.batchCount > 0 ? (
            <Alert severity="warning">배합계획이 연결돼 있어 취소할 수 없습니다. 배합계획을 먼저 삭제해 주세요.</Alert>
          ) : null}
          <Typography variant="body2" color="text.secondary">
            {item.materialName} ({item.materialCode}) · {item.productionDt}
          </Typography>
          <TextField
            label="생산량(EA)"
            type="number"
            value={qtyEa}
            disabled={!editable}
            onChange={(event) => setQtyEa(Math.round(Number(event.target.value)))}
            slotProps={{ htmlInput: { min: 0, step: 1 } }}
          />
          <FormDateField
            label="납기일"
            value={deliveryDt}
            disabled={!deliveryDtEditable}
            required={false}
            onChange={setDeliveryDt}
          />
          <TextField
            label="비고"
            value={remark}
            disabled={!editable}
            multiline
            minRows={2}
            onChange={(event) => setRemark(event.target.value)}
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
          <FormControlLabel
            control={(
              <Checkbox
                checked={cancelAt === 'Y'}
                disabled={!editable}
                onChange={(event) => setCancelAt(event.target.checked ? 'Y' : 'N')}
              />
            )}
            label="취소(생산실적입력 제외)"
          />
          <FormControlLabel
            control={(
              <Checkbox
                checked={outsourcedAt === 'Y'}
                disabled={!editable}
                onChange={(event) => setOutsourcedAt(event.target.checked ? 'Y' : 'N')}
              />
            )}
            label="외주발주"
          />
        </Box>
      </CommonDialog>
      {confirmDialog}
    </>
  );
}
