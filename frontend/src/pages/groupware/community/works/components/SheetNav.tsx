import TableChartOutlined from '@mui/icons-material/TableChartOutlined';
import { Alert, Box, Button, List, ListItemButton, ListItemIcon, ListItemText, Typography } from '@mui/material';
import type { WorksAppSummary } from '../types/works.types';

type Props = {
  apps: WorksAppSummary[];
  /** null이면 표를 열지 않은 상태. */
  selectedAppId: number | null;
  error: string | null;
  onSelect: (appId: number) => void;
  onRetry: () => void;
};

export function SheetNav({ apps, selectedAppId, error, onSelect, onRetry }: Props) {
  const item = (appId: number, label: string) => (
    <ListItemButton key={appId} selected={appId === selectedAppId} onClick={() => onSelect(appId)} sx={{ borderRadius: 1 }}>
      <ListItemIcon sx={{ minWidth: 32 }}><TableChartOutlined fontSize="small" /></ListItemIcon>
      <ListItemText
        primary={label}
        slotProps={{ primary: { noWrap: true, sx: { fontWeight: appId === selectedAppId ? 700 : 400 } } }}
      />
    </ListItemButton>
  );

  return (
    <Box component="nav" aria-label="업무 표 목록">
      <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1.5, mb: 0.5, px: 1 }}>업무 표</Typography>
      {error ? (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={onRetry}>재시도</Button>}>{error}</Alert>
      ) : null}
      <List dense disablePadding>{apps.map((app) => item(app.appId, app.name))}</List>
    </Box>
  );
}
