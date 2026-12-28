import { useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';

// 좁은 화면에서는 칩 3개가 40px 입력칸을 넘어 +N명이 가려진다.
export function useVisibleReferenceChips(): number {
  const theme = useTheme();
  return useMediaQuery(theme.breakpoints.down('sm')) ? 1 : 3;
}
