import { Alert, Box, Button, Chip, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { PollEditorDialog } from './PollEditorDialog';
import { formatPollDateTime, POLL_TYPE_LABELS, summarizePollDraft } from './pollUtils';
import type { PollDraft } from './types';
import type { PollDraftsController } from './usePollDrafts';

export type PollDraftListProps = {
  /** `usePollDrafts` 반환값 */
  controller: PollDraftsController;
  /** 저장 중 등 작성 창 상태로 수정·삭제를 막는다. */
  disabled?: boolean;
};

/** 작성 창 본문 아래 투표·설문 카드 목록. 항목이 없으면 아무것도 그리지 않는다. */
export function PollDraftList({ controller, disabled = false }: PollDraftListProps) {
  const [editing, setEditing] = useState<PollDraft | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const inactive = disabled || controller.syncing;

  if (!controller.drafts.length && !controller.loadError) return null;

  return (
    <Stack spacing={1} sx={{ minWidth: 0 }} data-testid="poll-draft-list">
      {controller.loadError ? (
        <Alert severity="error" role="alert">
          {controller.loadError}
        </Alert>
      ) : null}
      {controller.drafts.map((draft) => (
        <Box
          key={draft.key}
          component="section"
          aria-label={`${POLL_TYPE_LABELS[draft.pollType]} ${draft.title}`}
          sx={{
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
            p: 1.5,
            bgcolor: 'action.hover',
            display: 'grid',
            gap: 0.75,
            minWidth: 0,
          }}
        >
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
          >
            <Chip
              size="small"
              color="primary"
              variant="outlined"
              label={`${POLL_TYPE_LABELS[draft.pollType]} · ${draft.anonymousYn === 'Y' ? '익명' : '기명'}`}
            />
            <Stack direction="row" spacing={1}>
              <Button
                size="small"
                variant="outlined"
                disabled={inactive}
                onClick={() => {
                  setEditing(draft);
                  setEditorOpen(true);
                }}
              >
                수정
              </Button>
              {draft.locked ? null : (
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  disabled={inactive}
                  onClick={() => controller.removeDraft(draft.key)}
                >
                  삭제
                </Button>
              )}
            </Stack>
          </Stack>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
            {draft.title}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            {summarizePollDraft(draft)} · 종료 {formatPollDateTime(draft.endAt)}
            {draft.locked ? ` · 응답 ${draft.respondentCount}명(종료일시만 변경 가능)` : ''}
          </Typography>
        </Box>
      ))}
      <PollEditorDialog
        open={editorOpen}
        pollType={editing?.pollType ?? 'VOTE'}
        initial={editing}
        onClose={() => setEditorOpen(false)}
        onApply={(draft) => {
          controller.updateDraft(draft);
          setEditorOpen(false);
        }}
      />
    </Stack>
  );
}
