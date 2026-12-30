import { CommonDialog as BaseCommonDialog } from '@f1soft/f1-grid/common/CommonDialog';
import type { CommonDialogProps } from '@f1soft/f1-grid/common/CommonDialog';
import { useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';

export * from '@f1soft/f1-grid/common/CommonDialog';

/** 작은 화면에서는 확인창 같은 `xs` 창만 팝업으로 두고 나머지는 전체화면으로 연다. */
export function CommonDialog({ fullScreenOnMobile, bodyMode, ...props }: CommonDialogProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const fullScreen = fullScreenOnMobile ?? props.size !== 'xs';

  return (
    <BaseCommonDialog
      {...props}
      fullScreenOnMobile={fullScreen}
      // 전체화면에서는 내용이 짧아도 하단 버튼이 맨 아래에 붙게 본문을 늘린다.
      bodyMode={fullScreen && isMobile ? 'fill' : bodyMode}
    />
  );
}
