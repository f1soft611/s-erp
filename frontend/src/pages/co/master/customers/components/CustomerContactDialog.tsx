import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, Stack, useMediaQuery } from '@mui/material';
import { AppSaveButton } from '../../../../../shared/components/AppSaveButton';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { F1Grid, type F1GridChanges, type F1GridRef } from '../../../../../shared/components/f1-grid';
import { UnsavedChangesConfirmDialog } from '../../../../../shared/components/UnsavedChangesConfirmDialog';
import { useNotification } from '../../../../../shared/context/notification';
import { useUnsavedChangesBeforeUnload } from '../../../../../shared/hooks/useUnsavedChangesBeforeUnload';
import { createCustomerContactColumns, createCustomerContactRow } from '../data/customerContactGridData';
import { fetchCustomerContacts, saveCustomerContacts } from '../services/customerContact.service';
import type { CustomerContactChange, CustomerContactRow } from '../types/customerContact.types';

type Props = {
  customerId: number;
  customerLabel: string;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  onClose: () => void;
};

function toContactPayload(row: CustomerContactRow): Omit<CustomerContactChange, 'contactId'> {
  return {
    useAt: row.useAt,
    contactName: row.contactName.trim(),
    gender: row.gender,
    positionTitle: (row.positionTitle ?? '').trim(),
    dutyType: (row.dutyType ?? '').trim(),
    deptPosition: (row.deptPosition ?? '').trim(),
    mobilePhone: row.mobilePhone.trim(),
    email: (row.email ?? '').trim(),
    phone1: (row.phone1 ?? '').trim(),
    phone2: (row.phone2 ?? '').trim(),
    fax: (row.fax ?? '').trim(),
    remark: (row.remark ?? '').trim(),
    cardImage: row.cardImage ?? '',
  };
}

/** 거래처 1건에 딸린 거래처담당자(여러 명)를 등록·수정·삭제하는 도움창. 저장은 이 창 안에서 바로 처리하며 거래처 메인 저장과 무관하다. */
export function CustomerContactDialog({ customerId, customerLabel, canCreate, canUpdate, canDelete, onClose }: Props) {
  const mobile = useMediaQuery('(max-width:599px)');
  const { showSuccess } = useNotification();
  const gridRef = useRef<F1GridRef<CustomerContactRow>>(null);
  const [rows, setRows] = useState<CustomerContactRow[]>([]);
  const [gridKey, setGridKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [selectedCount, setSelectedCount] = useState(0);
  const [error, setError] = useState('');
  const [confirmClose, setConfirmClose] = useState(false);
  const busy = loading || saving;
  useUnsavedChangesBeforeUnload(dirty);

  const load = () => {
    setLoading(true);
    setError('');
    return fetchCustomerContacts(customerId)
      .then((items) => { setRows(items); setGridKey((key) => key + 1); setDirty(false); setSelectedCount(0); })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : '거래처담당자 목록을 불러오지 못했습니다.'))
      .finally(() => setLoading(false));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [customerId]);

  const canEdit = !busy && (canCreate || canUpdate);
  const columns = useMemo(() => createCustomerContactColumns(canEdit),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canEdit]);

  const save = async () => {
    const grid = gridRef.current;
    if (!grid || busy || !grid.validate()) return;
    const changes: F1GridChanges<CustomerContactRow> = grid.getChanges();
    if (!changes.insertedRows.length && !changes.updatedRows.length && !changes.deletedRows.length) return;
    setSaving(true);
    setError('');
    try {
      const insertedRows = changes.insertedRows.map((row) => ({
        ...toContactPayload(row),
        contactId: String(row.contactId),
      }));
      const updatedRows = changes.updatedRows.map((row) => {
        const contactId = Number(row.contactId);
        if (!Number.isSafeInteger(contactId) || contactId <= 0) {
          throw new Error('수정할 거래처담당자를 확인할 수 없습니다.');
        }
        return { ...toContactPayload(row), contactId: String(contactId) };
      });
      const deletedRows = changes.deletedRows.map((row) => ({ contactId: String(row.contactId) }));
      const saved = await saveCustomerContacts(
        customerId,
        { contacts: { insertedRows, updatedRows, deletedRows } },
        [...changes.insertedRows, ...changes.updatedRows],
      );
      setRows(gridRef.current?.acceptSavedRows(saved) ?? rows);
      setGridKey((key) => key + 1);
      setDirty(false);
      setSelectedCount(0);
      showSuccess('거래처담당자를 저장했습니다.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '거래처담당자를 저장하지 못했습니다.');
    } finally {
      setSaving(false);
    }
  };
  const requestClose = () => { if (saving) return; if (dirty) setConfirmClose(true); else onClose(); };

  return (
    <CommonDialog open title="추가정보관리" size="xl" fullScreenOnMobile onClose={requestClose}
      description={`${customerLabel} 거래처담당자를 등록·수정·삭제합니다.`}
      actions={<>
        <AppSaveButton variant="contained" saving={saving} progressLabel="거래처담당자 저장 중" onClick={() => void save()}
          disabled={(!canCreate && !canUpdate && !canDelete) || !dirty || busy}>저장</AppSaveButton>
        <Button onClick={requestClose} disabled={saving}>닫기</Button>
      </>}>
      <Box sx={{ minWidth: 0, overflowX: 'hidden' }}>
        {error && <Alert severity="error" sx={{ mb: 2 }} action={loading ? undefined : (
          rows.length === 0 && !dirty ? <Button color="inherit" onClick={() => void load()}>다시 조회</Button> : undefined
        )}>{error}</Alert>}
        <Stack direction="row" spacing={1} useFlexGap sx={{ mb: 1, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {canCreate && <Button variant="outlined" disabled={busy} onClick={() => gridRef.current?.addRow(createCustomerContactRow())}>담당자추가</Button>}
          {canDelete && <Button variant="outlined" color="error" disabled={busy || selectedCount === 0}
            onClick={() => gridRef.current?.deleteSelectedRows()}>담당자삭제</Button>}
        </Stack>
        <Box sx={{ minWidth: 0, width: '100%', overflow: 'hidden' }}>
          <F1Grid key={gridKey} ref={gridRef} storageKey="customer-contact-grid-v1" ariaLabel="거래처담당자" rows={rows}
            rowKey="contactId" columns={columns} height={mobile ? 360 : 440} minHeight={200} rowHeight={72} showCheckbox
            loading={loading} createRow={createCustomerContactRow}
            onChangesChange={(changes) => setDirty(changes.insertedRows.length + changes.updatedRows.length + changes.deletedRows.length > 0)}
            onSelectionChange={(ids) => setSelectedCount(ids.length)}
            onValidationErrors={(errors) => setError(errors.map((item) => item.message).join('\n'))}
            disableContextMenu allowDuplicateRowInContextMenu={false} />
        </Box>
      </Box>
      <UnsavedChangesConfirmDialog open={confirmClose} title="저장하지 않은 변경사항"
        description="거래처담당자의 변경사항을 버리고 계속하시겠습니까?" cancelLabel="취소" continueLabel="계속"
        onCancel={() => setConfirmClose(false)} onContinue={() => { setConfirmClose(false); onClose(); }} />
    </CommonDialog>
  );
}
