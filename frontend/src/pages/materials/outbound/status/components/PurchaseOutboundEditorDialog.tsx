import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Box, Button } from '@mui/material';
import DeleteForeverOutlinedIcon from '@mui/icons-material/DeleteForeverOutlined';
import { AppSaveButton } from '../../../../../shared/components/AppSaveButton';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import type { MenuPermission, ModuleItem, PageContent } from '../../../../dashboard/types/dashboard';
import {
  PurchaseOutboundCreatePage,
  type PurchaseOutboundEmbeddedActionState,
} from '../../create/PurchaseOutboundCreatePage';
import {
  PurchaseOutboundRequestCreatePage,
  type PurchaseOutboundRequestEmbeddedActionState,
} from '../../request/PurchaseOutboundRequestCreatePage';
import type { OutboundEditor } from '../hooks/usePurchaseOutboundStatus';

type Props = {
  editor: OutboundEditor | null;
  purchaseOutboundRequestId: number | null;
  selectedModule: ModuleItem;
  requestPermissions?: MenuPermission;
  outboundPermissions?: MenuPermission;
  onClose: () => void;
  /** 의뢰 또는 출고가 저장·삭제·취소되어 현황을 다시 읽어야 할 때 */
  onChanged: (closeAll: boolean) => void;
};

const REQUEST_CONTENT: PageContent = { title: '출고의뢰등록', description: '', cards: [], items: [] };
const OUTBOUND_CONTENT: PageContent = { title: '출고등록', description: '', cards: [], items: [] };

const saveButtonSx = { borderRadius: 1, fontWeight: 700, minWidth: 96, px: 2.5 };

export function PurchaseOutboundEditorDialog({
  editor,
  purchaseOutboundRequestId,
  selectedModule,
  requestPermissions,
  outboundPermissions,
  onClose,
  onChanged,
}: Props) {
  const dirtyRef = useRef(false);
  const [requestActions, setRequestActions] = useState<PurchaseOutboundRequestEmbeddedActionState | null>(null);
  const [outboundActions, setOutboundActions] = useState<PurchaseOutboundEmbeddedActionState | null>(null);
  const { confirm, dialog } = useCommonConfirmDialog();
  const open = editor !== null && purchaseOutboundRequestId !== null;
  const isEdit = editor?.mode === 'edit';
  const isOutbound = editor?.kind === 'outbound';
  const actions = isOutbound ? outboundActions : requestActions;
  const saving = actions?.saving ?? false;

  // 인라인 콜백은 렌더마다 바뀌어 등록 화면의 임베드 액션 효과가 무한 갱신되므로 ref로 고정한다.
  const onChangedRef = useRef(onChanged);
  onChangedRef.current = onChanged;
  const handleSaved = useCallback(() => onChangedRef.current(false), []);
  const handleCanceled = useCallback(() => onChangedRef.current(false), []);
  const handleDeleted = useCallback(() => onChangedRef.current(true), []);

  const handleDirtyChange = useCallback((dirty: boolean) => {
    dirtyRef.current = dirty;
  }, []);

  const handleClose = useCallback(async () => {
    if (
      dirtyRef.current &&
      !(await confirm({
        description: `저장되지 않은 ${isOutbound ? '출고' : '출고의뢰'} 내용이 있습니다. 닫으면 입력 내용이 사라집니다. 닫으시겠습니까?`,
      }))
    ) {
      return;
    }
    dirtyRef.current = false;
    onClose();
  }, [confirm, isOutbound, onClose]);

  const saveAction = isOutbound ? outboundActions : requestActions;
  const footerActions = isEdit ? (
    <>
      {saveAction?.canSave ? (
        <AppSaveButton
          variant="contained"
          saving={saveAction.saving}
          sx={saveButtonSx}
          onClick={saveAction.save}
          disabled={saveAction.saveDisabled}
        >
          저장
        </AppSaveButton>
      ) : null}
      <Button onClick={handleClose} disabled={saving}>
        취소
      </Button>
    </>
  ) : (
    <Button onClick={handleClose}>닫기</Button>
  );

  let footerStart: ReactNode;
  if (isEdit && isOutbound && outboundActions?.canCancel) {
    footerStart = (
      <Button
        variant="outlined"
        color="error"
        startIcon={<DeleteForeverOutlinedIcon />}
        onClick={outboundActions.cancelOutbound}
        disabled={outboundActions.cancelDisabled}
      >
        출고 취소
      </Button>
    );
  } else if (isEdit && !isOutbound && requestActions?.canDelete) {
    footerStart = (
      <Button
        variant="outlined"
        color="error"
        startIcon={<DeleteForeverOutlinedIcon />}
        onClick={requestActions.remove}
        disabled={requestActions.deleteDisabled}
      >
        삭제
      </Button>
    );
  }

  const title = isOutbound
    ? (isEdit ? '자재출고 수정' : '자재출고 상세보기')
    : (isEdit ? '출고의뢰 수정' : '출고의뢰 상세보기');
  const bodyKey = editor ? `${editor.kind}-${editor.mode}-${editor.kind === 'outbound' ? editor.purchaseOutboundId : purchaseOutboundRequestId}` : '';

  return (
    <>
      <CommonDialog
        open={open}
        onClose={handleClose}
        title={title}
        size="xxl"
        bodyMode="fill"
        disableBodyGutters
        paperHeight="min(900px, 92vh)"
        fullScreenOnMobile
        actions={footerActions}
        footerStart={footerStart}
      >
        {open && editor ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
            {editor.kind === 'request' ? (
              <PurchaseOutboundRequestCreatePage
                key={bodyKey}
                selectedModule={selectedModule}
                currentMenuName="출고의뢰등록"
                content={REQUEST_CONTENT}
                breadcrumbItems={[]}
                selectedMenuPermissions={isEdit ? requestPermissions : undefined}
                mode={editor.mode}
                purchaseOutboundRequestId={purchaseOutboundRequestId ?? undefined}
                embedded
                onSaved={handleSaved}
                onDeleted={handleDeleted}
                onDirtyChange={handleDirtyChange}
                onEmbeddedActionsChange={setRequestActions}
              />
            ) : (
              <PurchaseOutboundCreatePage
                key={bodyKey}
                selectedModule={selectedModule}
                currentMenuName="출고등록"
                content={OUTBOUND_CONTENT}
                breadcrumbItems={[]}
                selectedMenuPermissions={isEdit ? outboundPermissions : undefined}
                mode={editor.mode}
                purchaseOutboundId={editor.purchaseOutboundId}
                embedded
                onSaved={handleSaved}
                onCanceled={handleCanceled}
                onDirtyChange={handleDirtyChange}
                onEmbeddedActionsChange={setOutboundActions}
              />
            )}
          </Box>
        ) : null}
      </CommonDialog>
      {dialog}
    </>
  );
}
