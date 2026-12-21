import { Box, Typography } from '@mui/material';

/** 조회가 정상 완료됐지만 일정이 0건일 때 달력·타임라인 공통으로 보여 주는 빈 상태 안내. */
export function SalesCalendarEmptyNotice() {
  return <Box role="status" data-testid="sales-calendar-empty"
    sx={{ mb: 1.5, px: 2, py: 1.5, textAlign: 'center', border: '1px dashed', borderColor: 'divider', borderRadius: 1, bgcolor: 'action.hover' }}>
    <Typography variant="body2" color="text.secondary">조회된 일정이 없습니다</Typography>
  </Box>;
}
