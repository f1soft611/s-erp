import { useCallback, useRef, useState } from 'react';
import { Box, Button } from '@mui/material';
import DeleteForeverOutlinedIcon from '@mui/icons-material/DeleteForeverOutlined';
import { AppSaveButton } from '../../../../../shared/components/AppSaveButton';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import type { MenuPermission, ModuleItem, PageContent } from '../../../../dashboard/types/dashboard';
import {
  WorkStandardCreatePage,
  type WorkStandardEmbeddedActionState,
} from '../../create/WorkStandardCreatePage';
import type { WorkStandardItem } from '../../types/workStandard.types';
import type { WorkStandardStatusEditorMode } from '../hooks/useWorkStandardStatus';

type Props = {
  mode: WorkStandardStatusEditorMode | null;
  workStandardId: number | null;
  selectedModule: ModuleItem;
  permissions?: MenuPermission;
  onClose: () => void;
  /** 상세·수정 창에서 [복사]·[버전 갱신]을 누르면 상위가 창 모드를 전환한다. */
  onRequestCopy: (workStandardId: number) => void;
  onRequestRevise: (workStandardId: number) => void;
  onSaved: (item: WorkStandardItem) => void;
  /** 버전 갱신으로 새 Revision이 만들어진 뒤 호출한다. */
  onRevised: (item: WorkStandardItem) => void;
  onDeleted: () => void;
};

const EMBEDDED_CONTENT: PageContent = { title: '작업표준서 등록', description: '', cards: [], items: [] };

const TITLES: Record<WorkStandardStatusEditorMode, string> = {
  view: '작업표준서 상세보기',
  edit: '작업표준서 수정',
  revise: '작업표준서 버전 갱신',
  copy: '작업표준서 복사',
};

export function WorkStandardEditorDialog({
  mode,
  workStandardId,
  selectedModule,
  permissions,
  onClose,
  onRequestCopy,
  onRequestRevise,
  onSaved,
  onRevised,
  onDeleted,
}: Props) {
  const dirtyRef = useRef(false);
  const [actionState, setActionState] = useState<WorkStandardEmbeddedActionState | null>(null);
  const { confirm, dialog } = useCommonConfirmDialog();
  const open = mode !== null && workStandardId !== null;
  const writable = mode === 'edit' || mode === 'revise' || mode === 'copy';

  const handleDirtyChange = useCallback((dirty: boolean) => {
    dirtyRef.current = dirty;
  }, []);

  const handleClose = useCallback(async () => {
    if (
      dirtyRef.current &&
      !(await confirm({
        description: '저장되지 않은 작업표준서 내용이 있습니다. 닫으면 입력 내용이 사라집니다. 닫으시겠습니까?',
      }))
    ) {
      return;
    }
    dirtyRef.current = false;
    onClose();
  }, [confirm, onClose]);

  const confirmDiscard = useCallback(async () => {
    if (
      dirtyRef.current &&
      !(await confirm({
        description: '저장되지 않은 작업표준서 내용이 있습니다. 전환하면 입력 내용이 사라집니다. 계속하시겠습니까?',
      }))
    ) {
      return false;
    }
    dirtyRef.current = false;
    return true;
  }, [confirm]);

  const footerActions = writable ? (
    <>
      {/* 버전 갱신 창은 기존 Revision을 덮어쓰지 않도록 저장 대신 기본정보의 [버전 갱신]만 쓴다. */}
      {actionState?.canSave && mode !== 'revise' ? (
        <AppSaveButton
          variant="contained"
          saving={actionState.saving}
          sx={{ borderRadius: 1, fontWeight: 700, minWidth: 96, px: 2.5 }}
          onClick={actionState.save}
          disabled={actionState.saveDisabled}
        >
          저장
        </AppSaveButton>
      ) : null}
      <Button onClick={handleClose} disabled={actionState?.saving}>
        취소
      </Button>
    </>
  ) : (
    <Button onClick={handleClose}>닫기</Button>
  );

  const footerStart =
    mode === 'edit' && actionState?.canDelete ? (
      <Button
        variant="outlined"
        color="error"
        startIcon={<DeleteForeverOutlinedIcon />}
        onClick={actionState.remove}
        disabled={actionState.deleteDisabled}
      >
        삭제
      </Button>
    ) : undefined;

  return (
    <>
      <CommonDialog
        open={open}
        onClose={handleClose}
        title={mode ? TITLES[mode] : ''}
        description={
          mode === 'revise'
            ? '내용과 관리번호를 수정한 뒤 기본정보의 [버전 갱신]을 누르면 새 Revision이 만들어집니다.'
            : undefined
        }
        size="xxl"
        bodyMode="fill"
        disableBodyGutters
        paperHeight="min(900px, 92vh)"
        fullScreenOnMobile
        actions={footerActions}
        footerStart={footerStart}
      >
        {open && mode ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
            <WorkStandardCreatePage
              key={`${mode}-${workStandardId}`}
              selectedModule={selectedModule}
              currentMenuName="작업표준서 등록"
              content={EMBEDDED_CONTENT}
              breadcrumbItems={[]}
              selectedMenuPermissions={permissions}
              mode={mode === 'copy' ? 'create' : mode === 'revise' ? 'edit' : mode}
              workStandardId={mode === 'copy' ? null : workStandardId}
              copyFromId={mode === 'copy' ? workStandardId : null}
              onRequestCopy={(id) => void confirmDiscard().then((ok) => ok && onRequestCopy(id))}
              onRequestRevise={(id) => void confirmDiscard().then((ok) => ok && onRequestRevise(id))}
              embedded
              onSaved={onSaved}
              onRevised={(item) => {
                dirtyRef.current = false;
                onRevised(item);
              }}
              onDeleted={onDeleted}
              onDirtyChange={handleDirtyChange}
              onEmbeddedActionsChange={setActionState}
            />
          </Box>
        ) : null}
      </CommonDialog>
      {dialog}
    </>
  );
}
