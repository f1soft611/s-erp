import { Alert, Stack } from '@mui/material';
import { PollCard } from './PollCard';
import type { PollOwnerType } from './types';
import { usePolls } from './usePolls';

export type PollSectionProps = {
  ownerType: PollOwnerType;
  ownerId: number | null | undefined;
};

/**
 * 상세 화면(본문·링크 미리보기 아래, 첨부 목록 위)의 투표·설문 카드 묶음.
 * 같은 화면의 여러 섹션은 묶음 조회 1회로 불러오고, 투표·설문이 없으면 아무것도 그리지 않는다.
 */
export function PollSection({ ownerType, ownerId }: PollSectionProps) {
  const { polls, error, replacePoll } = usePolls(ownerType, ownerId);
  if (!polls.length && !error) return null;
  return (
    <Stack spacing={1.5} sx={{ minWidth: 0 }} data-testid="poll-section">
      {error ? (
        <Alert severity="error" role="alert">
          {error}
        </Alert>
      ) : null}
      {polls.map((poll) => (
        <PollCard key={poll.pollId} poll={poll} onChange={replacePoll} />
      ))}
    </Stack>
  );
}
