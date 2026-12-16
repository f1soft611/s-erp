import { useEffect, useRef, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, FormControlLabel, TextField, Typography,
} from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { FormDateField } from '../../../../../shared/components/FormDateField';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import { cancelPackage, updatePackage } from '../../create/services/productionOrder.service';
import type { ProductionPackageApplyScope, ProductionPackageItem } from '../../create/types/productionOrder.types';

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
  const [productionDt, setProductionDt] = useState('');
  const [remark, setRemark] = useState('');
  const [cancelAt, setCancelAt] = useState<'Y' | 'N'>('N');
  const [outsourcedAt, setOutsourcedAt] = useState<'Y' | 'N'>('N');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const { confirm, dialog: confirmDialog } = useCommonConfirmDialog();
  const [scopeRequestOpen, setScopeRequestOpen] = useState(false);
  const scopeResolverRef = useRef<((scope: ProductionPackageApplyScope | null) => void) | null>(null);

  useEffect(() => {
    if (!item || !open) return;
    setQtyEa(item.qtyEa);
    setDeliveryDt(item.deliveryDt ?? '');
    setProductionDt(item.productionDt);
    setRemark(item.remark);
    setCancelAt(item.cancelAt);
    setOutsourcedAt(item.outsourcedAt);
    setFormError('');
  }, [item, open]);

  if (!item) return null;
  const editable = mode === 'edit' && canEdit && item.useAt === 'Y';
  const deliveryDtEditable = editable && item.sourceType === 'DIRECT';
  const handleClose = saving ? () => {} : onClose;

  const askApplyScope = () => new Promise<ProductionPackageApplyScope | null>((resolve) => {
    scopeResolverRef.current?.(null);
    scopeResolverRef.current = resolve;
    setScopeRequestOpen(true);
  });
  const settleApplyScope = (scope: ProductionPackageApplyScope | null) => {
    const resolve = scopeResolverRef.current;
    scopeResolverRef.current = null;
    setScopeRequestOpen(false);
    resolve?.(scope);
  };

  const handleSave = async () => {
    if (!(qtyEa > 0)) { setFormError('생산량은 0보다 커야 합니다.'); return; }
    const productionDtChanged = productionDt !== item.productionDt;
    let applyScope: ProductionPackageApplyScope | undefined;
    if (productionDtChanged && item.batchCount > 0) {
      const scope = await askApplyScope();
      if (!scope) return;
      applyScope = scope;
    }
    setSaving(true);
    setFormError('');
    try {
      await updatePackage(item.productionPackageId, {
        qtyEa,
        deliveryDt: deliveryDt || null,
        remark,
        cancelAt,
        outsourcedAt,
        ...(productionDtChanged ? { productionDt, applyScope } : {}),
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
            {item.materialName} ({item.materialCode})
          </Typography>
          <FormDateField
            label="생산일자(포장일자)"
            value={productionDt}
            disabled={!editable}
            required
            onChange={setProductionDt}
          />
          {editable && item.batchCount > 0 ? (
            <Typography variant="caption" color="text.secondary">
              배합계획이 연결돼 있어 생산일자를 바꾸면 적용 범위(이 포장계획만/배치까지 함께)를 다시 물어봅니다.
            </Typography>
          ) : null}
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
      <CommonDialog
        open={scopeRequestOpen}
        onClose={() => settleApplyScope(null)}
        title="생산일자 변경 범위"
        description={`생산일자를 ${productionDt}(으)로 바꾸면 연결된 배합계획(배치)은 어떻게 할까요?`}
        size="xs"
        actions={(
          <>
            <Button onClick={() => settleApplyScope(null)}>아니오(취소)</Button>
            <Button onClick={() => settleApplyScope('PACKAGE_ONLY')}>포장일자만 변경</Button>
            <Button variant="contained" onClick={() => settleApplyScope('CASCADE')}>
              예(배치까지 함께 변경)
            </Button>
          </>
        )}
      >
        <Typography variant="body2" color="text.secondary">
          &quot;예&quot;를 선택하면 연결된 배합계획과 그 배합계획에 묶인 다른 포장계획까지 전부 같은 생산일자로 바뀝니다.
          &quot;포장일자만 변경&quot;은 이 포장계획만 바꾸고 배합계획은 그대로 둡니다. 단, 배합일자보다 이전으로는 바꿀 수 없습니다.
        </Typography>
      </CommonDialog>
      {confirmDialog}
    </>
  );
}
