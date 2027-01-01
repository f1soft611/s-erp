import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import { Box, ButtonBase, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ROOM_TEMPLATES, type RoomTemplate } from '../data/roomTemplates';

type Props = { selected: string; onSelect: (template: RoomTemplate | null) => void; disabled?: boolean };

const BLANK = { id: '', name: '빈 방', hint: '글과 댓글부터 시작합니다', color: 'grey.500' };

export function RoomTemplatePicker({ selected, onSelect, disabled }: Props) {
  return (
    <Box role="group" aria-label="시작 방식" sx={{ display: 'grid', gap: 1, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' } }}>
      {[BLANK, ...ROOM_TEMPLATES].map((item) => {
        const active = item.id === selected;
        return (
          <ButtonBase
            key={item.id || 'blank'}
            disabled={disabled}
            aria-pressed={active}
            aria-label={`${item.name}: ${item.hint}`}
            onClick={() => onSelect(ROOM_TEMPLATES.find((template) => template.id === item.id) ?? null)}
            sx={(theme) => ({
              position: 'relative', display: 'block', textAlign: 'left', p: 1.25, borderRadius: 1.5,
              border: `1px solid ${active ? theme.palette.primary.main : theme.palette.divider}`,
              bgcolor: active ? alpha(theme.palette.primary.main, 0.06) : 'transparent',
              '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.04) },
              '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 1 },
            })}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, pr: 2 }}>
              <Box aria-hidden sx={{ width: 12, height: 12, borderRadius: 0.5, flexShrink: 0, bgcolor: item.color }} />
              <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>{item.name}</Typography>
            </Box>
            <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.25, lineHeight: 1.4, wordBreak: 'keep-all' }}>{item.hint}</Typography>
            {active ? <CheckCircleRounded color="primary" sx={{ position: 'absolute', top: 8, right: 8, fontSize: 16 }} /> : null}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
