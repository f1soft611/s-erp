import MoreVertIcon from '@mui/icons-material/MoreVert';
import { Divider, IconButton, Menu, MenuItem } from '@mui/material';
import { useState } from 'react';
import type { ApprovalDocumentStatus } from '../types/documentWrite.types';

type DocumentApprovalMenuAction = {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
};

type DocumentActionsMenuProps = {
  approvalActions?: DocumentApprovalMenuAction[];
  isDrafter?: boolean;
  documentStatus?: ApprovalDocumentStatus;
  disabled?: boolean;
  onShare: () => void;
  onPrint: () => void;
  onAddReferences?: () => void;
  onEdit: () => void;
  /** 변경 이력 보기. 없으면 메뉴에 나오지 않는다. */
  onHistory?: () => void;
  onDelete: () => void;
};

export function DocumentActionsMenu({
  approvalActions = [],
  isDrafter,
  documentStatus,
  disabled = false,
  onShare,
  onPrint,
  onAddReferences,
  onEdit,
  onHistory,
  onDelete,
}: DocumentActionsMenuProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const canEdit = isDrafter === true
    && (documentStatus === 'DRAFT' || documentStatus === 'REVISION_REQUESTED');
  const canDelete = isDrafter === true && documentStatus === 'DRAFT';

  return (
    <>
      <IconButton
        aria-label="문서 더보기"
        size="small"
        disabled={disabled}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <MoreVertIcon fontSize="small" />
      </IconButton>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        {approvalActions.map((action) => (
          <MenuItem
            key={action.label}
            disabled={action.disabled}
            onClick={() => {
              setAnchor(null);
              action.onSelect();
            }}
          >
            {action.label}
          </MenuItem>
        ))}
        {approvalActions.length > 0 && <Divider />}
        <MenuItem onClick={() => {
          setAnchor(null);
          onPrint();
        }}>
          출력
        </MenuItem>
        <MenuItem onClick={() => {
          setAnchor(null);
          onShare();
        }}>
          문서 공유하기
        </MenuItem>
        {onAddReferences && (
          <MenuItem onClick={() => {
            setAnchor(null);
            onAddReferences();
          }}>
            참조자 추가하기
          </MenuItem>
        )}
        {(canEdit || canDelete || onHistory) && <Divider />}
        {canEdit && (
          <MenuItem onClick={() => {
            setAnchor(null);
            onEdit();
          }}>
            {documentStatus === 'REVISION_REQUESTED' ? '수정 후 재상신' : '문서 수정'}
          </MenuItem>
        )}
        {onHistory && (
          <MenuItem onClick={() => {
            setAnchor(null);
            onHistory();
          }}>
            이력보기
          </MenuItem>
        )}
        {canDelete && (
          <MenuItem onClick={() => {
            setAnchor(null);
            onDelete();
          }}>
            삭제
          </MenuItem>
        )}
      </Menu>
    </>
  );
}
