import MoreVertIcon from '@mui/icons-material/MoreVert';
import { Divider, IconButton, Menu, MenuItem } from '@mui/material';
import { useState } from 'react';

type Props = {
  ariaLabel: string;
  canEdit: boolean;
  onView: () => void;
  onEdit: () => void;
  onShare: () => void;
  onHistory: () => void;
};

export function ProductionOrderActionsMenu({
  ariaLabel, canEdit, onView, onEdit, onShare, onHistory,
}: Props) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  return (
    <>
      <IconButton aria-label={ariaLabel} size="small" onClick={(event) => setAnchor(event.currentTarget)}>
        <MoreVertIcon fontSize="small" />
      </IconButton>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        <MenuItem onClick={() => { setAnchor(null); onView(); }}>자세히보기</MenuItem>
        <MenuItem onClick={() => { setAnchor(null); onShare(); }}>문서 공유하기</MenuItem>
        <Divider />
        {canEdit && (
          <MenuItem onClick={() => { setAnchor(null); onEdit(); }}>수정</MenuItem>
        )}
        <MenuItem onClick={() => { setAnchor(null); onHistory(); }}>이력보기</MenuItem>
      </Menu>
    </>
  );
}
