import MoreVertIcon from '@mui/icons-material/MoreVert';
import { Divider, IconButton, Menu, MenuItem } from '@mui/material';
import { useState } from 'react';

type SalesOrderActionsMenuProps = {
  canEdit: boolean;
  onView: () => void;
  onEdit: () => void;
  onShare: () => void;
  onPrint: () => void;
  /** 지정하면 "이력보기" 항목을 보여 준다. 권한은 서버(수주현황 READ)가 확인한다. */
  onHistory?: () => void;
};

export function SalesOrderActionsMenu({ canEdit, onView, onEdit, onShare, onPrint, onHistory }: SalesOrderActionsMenuProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  return (
    <>
      <IconButton
        aria-label="수주 더보기"
        size="small"
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <MoreVertIcon fontSize="small" />
      </IconButton>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        <MenuItem
          onClick={() => {
            setAnchor(null);
            onView();
          }}
        >
          자세히보기
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchor(null);
            onPrint();
          }}
        >
          출력
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchor(null);
            onShare();
          }}
        >
          문서 공유하기
        </MenuItem>
        <Divider />
        {canEdit && (
          <MenuItem
            onClick={() => {
              setAnchor(null);
              onEdit();
            }}
          >
            수정
          </MenuItem>
        )}
        {onHistory && (
          <MenuItem
            onClick={() => {
              setAnchor(null);
              onHistory();
            }}
          >
            이력보기
          </MenuItem>
        )}
      </Menu>
    </>
  );
}
