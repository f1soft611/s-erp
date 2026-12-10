import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';

type Props = {
  title: string;
  description: string;
  children?: ReactNode;
  testId?: string;
};

export function WorkStandardGridHeader({ title, description, children, testId }: Props) {
  return (
    <Box
      data-testid={testId}
      sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 1, minWidth: 0 }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{title}</Typography>
        <Typography variant="caption" color="text.secondary">{description}</Typography>
      </Box>
      {children ? <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, ml: 'auto' }}>{children}</Box> : null}
    </Box>
  );
}
