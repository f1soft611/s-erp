import { Box, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import type { PollQuestionVO } from './types';

export type PollResultBarsProps = {
  question: PollQuestionVO;
  /** 비율 기준 인원(응답자 수). 0이면 표수 합계를 쓴다. */
  respondentCount: number;
  myOptionIds: number[];
  /** 기명이고 이름이 공개된 경우에만 true */
  showVoters: boolean;
  unit: string;
};

/** 선택지별 표수·비율 막대. 내 선택은 ✓와 강조로 표시하고, 기명이면 이름을 줄바꿈해 보인다. */
export function PollResultBars({ question, respondentCount, myOptionIds, showVoters, unit }: PollResultBarsProps) {
  const total = respondentCount || question.options.reduce((sum, option) => sum + (option.voteCount ?? 0), 0);
  return (
    <Stack spacing={0.75} sx={{ minWidth: 0 }} data-testid={`poll-results-${question.questionId}`}>
      {question.options.map((option) => {
        const count = option.voteCount ?? 0;
        const percent = total ? Math.round((count / total) * 100) : 0;
        const mine = myOptionIds.includes(option.optionId);
        return (
          <Box key={option.optionId} sx={{ minWidth: 0 }}>
            <Box
              sx={{
                position: 'relative',
                overflow: 'hidden',
                border: 1,
                borderColor: mine ? 'primary.main' : 'divider',
                borderRadius: 1,
                bgcolor: 'background.paper',
              }}
            >
              <Box
                aria-hidden
                sx={(theme) => ({
                  position: 'absolute',
                  inset: 0,
                  width: `${percent}%`,
                  bgcolor: alpha(theme.palette.primary.main, mine ? 0.22 : 0.12),
                })}
              />
              <Stack
                direction="row"
                spacing={1}
                sx={{ justifyContent: 'space-between', position: 'relative', px: 1.25, py: 0.75 }}
              >
                <Typography
                  variant="body2"
                  sx={{
                    overflowWrap: 'anywhere',
                    minWidth: 0,
                    fontWeight: mine ? 700 : 400,
                    color: mine ? 'primary.dark' : 'text.primary',
                  }}
                >
                  {mine ? '✓ ' : ''}
                  {option.optionText}
                </Typography>
                <Typography variant="body2" sx={{ whiteSpace: 'nowrap', fontWeight: mine ? 700 : 400 }}>
                  {option.voteCount === null ? '-' : `${count}${unit} · ${percent}%`}
                </Typography>
              </Stack>
            </Box>
            {showVoters && option.voters ? (
              <Typography
                variant="caption"
                color="text.secondary"
                component="p"
                sx={{ mt: 0.25, mx: 0.25, overflowWrap: 'anywhere' }}
              >
                {option.voters.length ? option.voters.join(', ') : '응답자 없음'}
              </Typography>
            ) : null}
          </Box>
        );
      })}
    </Stack>
  );
}
