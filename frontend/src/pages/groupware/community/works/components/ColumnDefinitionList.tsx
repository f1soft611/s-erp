import AddOutlined from '@mui/icons-material/AddOutlined';
import ArrowDownwardRounded from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRounded from '@mui/icons-material/ArrowUpwardRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import { Box, Button, Checkbox, FormControlLabel, IconButton, Stack, TextField } from '@mui/material';
import type { WorksColumnType, WorksOption } from '../types/works.types';

export type ColumnDraft = {
  key: string;
  columnId?: number;
  name: string;
  type: WorksColumnType;
  required: boolean;
  bulkEdit: boolean;
  options: WorksOption[];
  autoFromKey: string;
};

const TYPES: { value: WorksColumnType; label: string }[] = [
  { value: 'TEXT', label: '텍스트' },
  { value: 'NUMBER', label: '숫자' },
  { value: 'PROGRESS', label: '진행률' },
  { value: 'DATE', label: '날짜' },
  { value: 'SELECT', label: '선택' },
  { value: 'USER', label: '사용자' },
  { value: 'DEPARTMENT', label: '부서' },
];

let seq = 0;
export const newKey = () => `k${Date.now().toString(36)}-${(seq += 1)}`;

export const newColumn = (): ColumnDraft => ({
  key: newKey(), name: '', type: 'TEXT', required: false, bulkEdit: false, options: [], autoFromKey: '',
});

type Props = {
  columns: ColumnDraft[];
  onChange: (columns: ColumnDraft[]) => void;
  /** 줄 이름과 추가 버튼에 쓰는 말. */
  noun?: string;
  /** 선택 종류의 선택지를 부르는 말. */
  optionNoun?: string;
  /** 남겨야 하는 최소 줄 수. */
  minimum?: number;
  showBulkEdit?: boolean;
};

export function ColumnDefinitionList({ columns, onChange, noun = '컬럼', optionNoun = '항목', minimum = 1, showBulkEdit = true }: Props) {
  const patch = (key: string, partial: Partial<ColumnDraft>) =>
    onChange(columns.map((column) => (column.key === key ? { ...column, ...partial } : column)));
  const move = (index: number, delta: -1 | 1) => {
    const next = columns.slice();
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    onChange(next);
  };
  const users = columns.filter((column) => column.type === 'USER');

  return (
    <Stack spacing={1}>
      {columns.map((column, index) => {
        const label = `${noun} ${index + 1}`;
        return (
          <Box key={column.key}>
            <Stack direction="row" spacing={0.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <TextField
                size="small"
                margin="none"
                sx={{ flex: '1 1 160px' }}
                placeholder={`${noun} 이름`}
                value={column.name}
                onChange={(event) => patch(column.key, { name: event.target.value })}
                slotProps={{ htmlInput: { 'aria-label': `${label} 이름`, maxLength: 50 } }}
              />
              <TextField
                select
                size="small"
                margin="none"
                sx={{ width: 110 }}
                value={column.type}
                onChange={(event) => patch(column.key, { type: event.target.value as WorksColumnType, autoFromKey: '' })}
                slotProps={{ select: { native: true }, htmlInput: { 'aria-label': `${label} 종류` } }}
              >
                {TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
              </TextField>
              <FormControlLabel
                label="필수"
                sx={{ m: 0, mx: 0.5 }}
                control={
                  <Checkbox size="small" checked={column.required} onChange={(event) => patch(column.key, { required: event.target.checked })} />
                }
              />
              {showBulkEdit ? <FormControlLabel
                label="일괄 입력"
                sx={{ m: 0, mr: 0.5 }}
                control={
                  <Checkbox size="small" checked={column.bulkEdit} onChange={(event) => patch(column.key, { bulkEdit: event.target.checked })} />
                }
              /> : null}
              <IconButton size="small" aria-label={`${label} 위로`} disabled={index === 0} onClick={() => move(index, -1)}>
                <ArrowUpwardRounded fontSize="small" />
              </IconButton>
              <IconButton size="small" aria-label={`${label} 아래로`} disabled={index === columns.length - 1} onClick={() => move(index, 1)}>
                <ArrowDownwardRounded fontSize="small" />
              </IconButton>
              <IconButton
                size="small"
                aria-label={`${label} 삭제`}
                disabled={columns.length <= minimum}
                onClick={() => onChange(columns.filter((item) => item.key !== column.key))}
              >
                <DeleteOutlineRounded fontSize="small" />
              </IconButton>
            </Stack>
            {column.type === 'SELECT' ? (
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 1, pl: 2 }}>
                {column.options.map((option, optionIndex) => (
                  <Stack key={option.id} direction="row" sx={{ alignItems: 'center' }}>
                    <TextField
                      size="small"
                      margin="none"
                      sx={{ width: 130 }}
                      value={option.name}
                      onChange={(event) =>
                        patch(column.key, {
                          options: column.options.map((item) => (item.id === option.id ? { ...item, name: event.target.value } : item)),
                        })
                      }
                      placeholder={`${optionNoun} ${optionIndex + 1}`}
                      slotProps={{ htmlInput: { 'aria-label': `${label} ${optionNoun} ${optionIndex + 1}` } }}
                    />
                    <IconButton
                      size="small"
                      aria-label={`${label} ${optionNoun} ${optionIndex + 1} 삭제`}
                      onClick={() => patch(column.key, { options: column.options.filter((item) => item.id !== option.id) })}
                    >
                      <DeleteOutlineRounded fontSize="small" />
                    </IconButton>
                  </Stack>
                ))}
                <Button size="small" onClick={() => patch(column.key, { options: [...column.options, { id: newKey(), name: '' }] })}>
                  {optionNoun} 추가
                </Button>
              </Stack>
            ) : null}
            {column.type === 'DEPARTMENT' && users.length > 0 ? (
              <TextField
                select
                size="small"
                margin="none"
                sx={{ mt: 1, ml: 2, width: 220 }}
                value={column.autoFromKey}
                onChange={(event) => patch(column.key, { autoFromKey: event.target.value })}
                slotProps={{ select: { native: true }, htmlInput: { 'aria-label': `${label} 자동 입력 기준` } }}
              >
                <option value="">첫 번째 사용자 {noun}</option>
                {users.map((user) => <option key={user.key} value={user.key}>{user.name || '(이름 없음)'}</option>)}
              </TextField>
            ) : null}
          </Box>
        );
      })}
      <Button
        size="small"
        startIcon={<AddOutlined />}
        sx={{ alignSelf: 'flex-start' }}
        disabled={columns.length >= 30}
        onClick={() => onChange([...columns, newColumn()])}
      >
        {noun} 추가
      </Button>
    </Stack>
  );
}
