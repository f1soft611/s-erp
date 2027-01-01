import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import PollOutlinedIcon from '@mui/icons-material/PollOutlined';
import { IconButton, Tooltip } from '@mui/material';
import { useState } from 'react';
import { richTextEditorIconButtonSx } from '../rich-text-editor/richTextEditorToolbarStyles';
import { PollEditorDialog } from './PollEditorDialog';
import { POLL_MAX_PER_OWNER } from './pollUtils';
import type { PollType } from './types';
import type { PollDraftsController } from './usePollDrafts';

export type PollToolbarButtonsProps = {
  /** `usePollDrafts` 반환값 */
  controller: PollDraftsController;
  /** 저장 중·로딩 중 등 작성 창 상태로 비활성화 */
  disabled?: boolean;
};

const BUTTONS: Array<{ type: PollType; label: string; Icon: typeof PollOutlinedIcon }> = [
  { type: 'VOTE', label: '투표', Icon: PollOutlinedIcon },
  { type: 'SURVEY', label: '설문지', Icon: AssignmentOutlinedIcon },
];

/** 작성 창 하단 도구 영역(첨부 버튼 옆)의 투표·설문지 버튼. 누르면 편집 창을 열고 적용하면 목록에 추가한다. */
export function PollToolbarButtons({ controller, disabled = false }: PollToolbarButtonsProps) {
  const [editor, setEditor] = useState<{ open: boolean; type: PollType }>({ open: false, type: 'VOTE' });
  const full = controller.drafts.length >= POLL_MAX_PER_OWNER;
  const inactive = disabled || controller.syncing || !controller.canAdd;

  return (
    <>
      {BUTTONS.map(({ type, label, Icon }) => (
        <Tooltip key={type} title={full ? `투표·설문은 ${POLL_MAX_PER_OWNER}개까지 추가할 수 있습니다.` : label}>
          <span>
            <IconButton
              size="small"
              aria-label={label}
              disabled={inactive}
              onClick={() => setEditor({ open: true, type })}
              sx={richTextEditorIconButtonSx}
            >
              <Icon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      ))}
      <PollEditorDialog
        open={editor.open}
        pollType={editor.type}
        initial={null}
        onClose={() => setEditor((current) => ({ ...current, open: false }))}
        onApply={(draft) => {
          controller.addDraft(draft);
          setEditor((current) => ({ ...current, open: false }));
        }}
      />
    </>
  );
}
