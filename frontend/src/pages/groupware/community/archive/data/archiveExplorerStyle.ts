import type { Theme } from '@mui/material/styles';

/** 탐색기 툴바·폴더 트리·상태바 배경. 시안의 연한 회색(#fafbfc)에 맞춘 grey.50, 다크 모드는 기존 hover 톤. */
export const explorerChromeBg = (theme: Theme) =>
  theme.palette.mode === 'dark' ? theme.palette.action.hover : theme.palette.grey[50];
