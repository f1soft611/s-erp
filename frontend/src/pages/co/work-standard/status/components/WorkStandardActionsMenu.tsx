import MoreVertIcon from '@mui/icons-material/MoreVert';
import { Divider, IconButton, Menu, MenuItem } from '@mui/material';
import { useState } from 'react';

type Props = {
  canEdit: boolean;
  /** 이전 Revision이면 false. 수정을 막는다. */
  isLatest: boolean;
  editDisabledReason?: string;
  onView: () => void;
  onShare: () => void;
  onHistory: () => void;
  onEdit: () => void;
};

/** 영업관리 상세와 같은 우측 더보기 메뉴. 복사·버전 갱신·삭제는 수정 창에서만 처리한다. */
export function WorkStandardActionsMenu({
  canEdit,
  isLatest,
  editDisabledReason,
  onView,
  onShare,
  onHistory,
  onEdit,
}: Props) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const run = (action: () => void) => () => {
    setAnchor(null);
    action();
  };
  return (
    <>
      <IconButton aria-label="작업표준서 더보기" size="small" onClick={(event) => setAnchor(event.currentTarget)}>
        <MoreVertIcon fontSize="small" />
      </IconButton>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        <MenuItem onClick={run(onView)}>자세히보기</MenuItem>
        <MenuItem onClick={run(onShare)}>문서 공유하기</MenuItem>
        <Divider />
        {canEdit ? (
          <MenuItem onClick={run(onEdit)} disabled={!isLatest} title={editDisabledReason}>
            수정
          </MenuItem>
        ) : null}
        <MenuItem onClick={run(onHistory)}>이력보기</MenuItem>
      </Menu>
    </>
  );
}
