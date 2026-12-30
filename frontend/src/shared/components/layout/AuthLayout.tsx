import { Box, Container, Stack, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import type { ReactNode } from 'react';

interface AuthLayoutProps {
  children: ReactNode;
  /** 로그인 화면용 배경 무늬. 지정하면 넓은 화면에서 내용을 배경의 현재 시점선 오른쪽에 둔다. */
  backdrop?: ReactNode;
}

function AuthLayout({ children, backdrop }: AuthLayoutProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  return (
    <Box
      component="main"
      sx={{
        flex: '1 1 0%',
        minHeight: 0,
        width: '100%',
        display: 'flex',
        alignItems: 'stretch',
        justifyContent: 'center',
        overflowY: 'auto',
        boxSizing: 'border-box',
        bgcolor: 'background.default',
        backgroundImage: backdrop ? 'none' : `radial-gradient(ellipse at 50% 0%, ${alpha(theme.palette.primary.main, isDark ? 0.14 : 0.07)}, transparent 62%)`,
        px: { xs: 2, sm: 3 },
        py: { xs: 2, sm: 3 },
      }}
    >
      {backdrop}
      <Container
        maxWidth={backdrop ? false : 'sm'}
        disableGutters
        sx={{ my: 'auto', ...(backdrop ? { position: 'relative', pl: { md: 'calc(40vw + 40px)' } } : {}) }}
      >
        <Stack spacing={0} sx={{ alignItems: backdrop ? { xs: 'center', md: 'flex-start' } : 'center' }}>
          {children}
        </Stack>
      </Container>
    </Box>
  );
}

export default AuthLayout;
