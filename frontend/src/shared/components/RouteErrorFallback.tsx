import { useEffect } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { useRouteError } from 'react-router-dom';
import { isChunkLoadError, reloadOnceForChunkError } from '../chunkReload';

export function RouteErrorFallback() {
  const error = useRouteError();
  const chunkError = isChunkLoadError(error);

  useEffect(() => {
    if (chunkError) {
      reloadOnceForChunkError();
    }
  }, [chunkError]);

  return (
    <Box
      role="alert"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        flex: 1,
        minHeight: 240,
        p: 3,
        textAlign: 'center',
      }}
    >
      <Typography variant="h6">
        {chunkError ? '새 버전이 배포되었습니다.' : '화면을 표시하지 못했습니다.'}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {chunkError
          ? '최신 화면을 불러오려면 페이지를 새로고침해 주세요.'
          : '문제가 계속되면 새로고침 후 다시 시도해 주세요.'}
      </Typography>
      <Button variant="contained" onClick={() => window.location.reload()}>
        새로고침
      </Button>
    </Box>
  );
}
