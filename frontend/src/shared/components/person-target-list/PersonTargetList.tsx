import { useState, type ReactNode } from 'react';
import CloseRounded from '@mui/icons-material/CloseRounded';
import ExpandLessRounded from '@mui/icons-material/ExpandLessRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import { Autocomplete, Avatar, Box, Button, IconButton, TextField, Typography } from '@mui/material';

export type PersonTarget = {
  id: string;
  name: string;
  departmentName?: string | null;
  photo?: string | null;
};

type PersonTargetListProps = {
  /** 인원수 앞에 붙는 말. 예: 공유, 참조 */
  label: string;
  targets: PersonTarget[];
  /** 검색 후보. 이미 고른 사람은 목록에서 뺀다. */
  options?: PersonTarget[];
  disabled?: boolean;
  maxTargets?: number;
  noOptionsText?: string;
  /** 검색칸 옆에 두는 사용자 도움창 버튼 */
  picker?: ReactNode;
  /** 없으면 보기 전용이다. */
  onAdd?: (id: string) => void;
  onRemove?: (id: string) => void;
};

const face = (target: PersonTarget, size: number) => (
  <Avatar src={target.photo || undefined} alt="" sx={{ width: size, height: size, fontSize: size * 0.45 }}>
    {target.name.slice(0, 1)}
  </Avatar>
);

/** 고른 사람을 사진·이름으로 나열한다. 처음에는 펼쳐 두고 인원수를 누르면 접는다. */
export function PersonTargetList({
  label,
  targets,
  options = [],
  disabled = false,
  maxTargets,
  noOptionsText = '검색 결과가 없습니다.',
  picker,
  onAdd,
  onRemove,
}: PersonTargetListProps) {
  const [open, setOpen] = useState(true);
  const [keyword, setKeyword] = useState('');
  const chosen = new Set(targets.map((target) => target.id));

  return (
    <Box sx={{ minWidth: 0 }}>
      <Button color="inherit" size="small" aria-expanded={open} onClick={() => setOpen((current) => !current)}
        endIcon={open ? <ExpandLessRounded /> : <ExpandMoreRounded />}
        sx={{ minWidth: 0, px: 0.5, ml: -0.5, fontSize: '0.95rem', fontWeight: 500 }}>
        {label} {targets.length}명
      </Button>
      {onAdd ? (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 0.5 }}>
          <Autocomplete
            size="small" value={null} inputValue={keyword} blurOnSelect={false} autoHighlight
            sx={{ flex: '1 1 0%', minWidth: 0 }}
            disabled={disabled || (maxTargets !== undefined && targets.length >= maxTargets)}
            options={options.filter((option) => !chosen.has(option.id))}
            getOptionLabel={(option) => option.name}
            filterOptions={(items, state) => {
              const text = state.inputValue.trim().toLocaleLowerCase();
              return items
                .filter((item) => `${item.name} ${item.departmentName ?? ''}`.toLocaleLowerCase().includes(text))
                .slice(0, 50);
            }}
            noOptionsText={noOptionsText}
            onInputChange={(_, value, reason) => setKeyword(reason === 'reset' ? '' : value)}
            onChange={(_, option) => {
              if (!option) return;
              setOpen(true);
              onAdd(option.id);
              setKeyword('');
            }}
            renderOption={({ key, ...props }, option) => (
              <Box component="li" key={option.id} {...props} sx={{ gap: 1 }}>
                {face(option, 28)}
                <Typography variant="body2">{option.name}</Typography>
                <Typography variant="caption" color="text.secondary">{option.departmentName}</Typography>
              </Box>
            )}
            renderInput={(params) => (
              <TextField {...params} variant="standard" margin="none" placeholder="이름·부서로 검색"
                slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, 'aria-label': `${label} 대상 검색` } }} />
            )}
          />
          {picker}
        </Box>
      ) : null}
      {open && targets.length > 0 ? (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, mt: 0.5, p: 0, maxHeight: 200, overflowY: 'auto' }}>
          {targets.map((target) => (
            <Box component="li" key={target.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, py: 0.5 }}>
              {face(target, 32)}
              <Typography variant="body2" noWrap>{target.name}</Typography>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ flex: 1, minWidth: 0 }}>{target.departmentName}</Typography>
              {onRemove ? (
                <IconButton size="small" aria-label={`${target.name} 삭제`} disabled={disabled} onClick={() => onRemove(target.id)}>
                  <CloseRounded fontSize="small" />
                </IconButton>
              ) : null}
            </Box>
          ))}
        </Box>
      ) : null}
    </Box>
  );
}
