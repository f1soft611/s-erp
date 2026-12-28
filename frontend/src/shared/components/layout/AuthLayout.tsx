import { Box, Container, Stack, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import type { ReactNode } from 'react';

interface AuthLayoutProps {
  children: ReactNode;
  /** 로그인 화면용 단색 배경. 지정하지 않으면 기존 배경을 쓴다. */
  brand?: boolean;
}

function AuthLayout({ children, brand = false }: AuthLayoutProps) {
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
        bgcolor: brand && !isDark ? '#e6ebf4' : 'background.default',
        backgroundImage: brand ? 'none' : `radial-gradient(ellipse at 50% 0%, ${alpha(theme.palette.primary.main, isDark ? 0.14 : 0.07)}, transparent 62%)`,
        px: { xs: 2, sm: 3 },
        py: { xs: 2, sm: 3 },
      }}
    >
      <Container maxWidth="sm" disableGutters sx={{ my: 'auto' }}>
        <Stack spacing={0} sx={{ alignItems: 'center' }}>
          {children}
        </Stack>
      </Container>
    </Box>
  );
}

export default AuthLayout;
