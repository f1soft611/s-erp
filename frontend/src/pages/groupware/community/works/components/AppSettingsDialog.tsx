import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Chip, FormControlLabel, Stack, Switch, TextField, Typography } from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import { PermissionGroupTable } from '../../workspace/components/PermissionGroupTable';
import type { WorkspaceGroup, WorkspaceMember } from '../../workspace/types/workspace.types';
import type { WorksApp, WorksAppSave } from '../types/works.types';
import { ColumnDefinitionList, newColumn, newKey, type ColumnDraft } from './ColumnDefinitionList';

const LEVELS = [
  { value: 'read' as const, label: '조회' },
  { value: 'write' as const, label: '등록 (행 입력·수정·삭제)' },
  { value: 'admin' as const, label: '표 관리' },
];

type Props = {
  open: boolean;
  /** null이면 새 표를 만든다. */
  app: WorksApp | null;
  defaultMember: WorkspaceMember | null;
  onClose: () => void;
  onSave: (request: WorksAppSave) => Promise<unknown>;
  onDelete?: () => Promise<unknown>;
};

type Draft = {
  name: string;
  columns: ColumnDraft[];
  groups: WorkspaceGroup[];
  notify: boolean;
  assigneeKey: string;
};

/** 지정한 컬럼이 남아 있고 종류가 맞을 때만 그 위치를 준다. */
const indexOf = (columns: ColumnDraft[], key: string, type: string) =>
  columns.findIndex((column) => column.key === key && column.type === type);

function createDraft(app: WorksApp | null, defaultMember: WorkspaceMember | null): Draft {
  if (!app) {
    return {
      name: '',
      columns: [newColumn()],
      groups: [{ id: newKey(), name: '표 관리자', level: 'admin', members: defaultMember ? [defaultMember] : [] }],
      notify: false,
      assigneeKey: '',
    };
  }
  return {
    name: app.name,
    columns: app.columns.map((column) => ({
      key: `c${column.columnId}`,
      columnId: column.columnId,
      name: column.name,
      type: column.type,
      required: column.required,
      bulkEdit: column.bulkEdit,
      options: column.options,
      autoFromKey: column.autoFromColumnId ? `c${column.autoFromColumnId}` : '',
    })),
    groups: app.groups,
    notify: app.notify ?? false,
    assigneeKey: app.assigneeColumnId ? `c${app.assigneeColumnId}` : '',
  };
}

function problemOf(draft: Draft): string | null {
  if (!draft.name.trim()) return '표 이름을 입력하세요.';
  const names = new Set<string>();
  for (const column of draft.columns) {
    const name = column.name.trim();
    if (!name) return '컬럼 이름을 입력하세요.';
    if (names.has(name)) return `컬럼 이름이 중복되었습니다: ${name}`;
    names.add(name);
    if (['작성자', '작성일시'].includes(column.name.trim())) return `${name}: 작성자·작성일시는 기본 컬럼 이름입니다.`;
    if (column.type === 'SELECT' && (column.options.length === 0 || column.options.some((option) => !option.name.trim()))) {
      return `${name}: 선택 항목을 1개 이상 입력하세요.`;
    }
  }
  if (draft.notify && indexOf(draft.columns, draft.assigneeKey, 'USER') < 0) {
    return '알림을 받을 담당자 컬럼(사용자)을 지정하세요.';
  }
  return null;
}

function toRequest(draft: Draft, app: WorksApp | null): WorksAppSave {
  const assignee = indexOf(draft.columns, draft.assigneeKey, 'USER');
  return {
    notify: draft.notify,
    assigneeColumnIndex: draft.notify && assignee >= 0 ? assignee : null,
    name: draft.name.trim(),
    ...(app ? { updatedAt: app.updatedAt } : {}),
    columns: draft.columns.map((column) => {
      const from = column.type === 'DEPARTMENT'
        ? draft.columns.findIndex((item) => item.key === column.autoFromKey && item.type === 'USER')
        : -1;
      return {
        ...(column.columnId === undefined ? {} : { columnId: column.columnId }),
        name: column.name.trim(),
        type: column.type,
        required: column.required,
        bulkEdit: column.bulkEdit,
        options: column.type === 'SELECT' ? column.options.map((option) => ({ id: option.id, name: option.name.trim() })) : [],
        autoFromIndex: from < 0 ? null : from,
      };
    }),
    groups: draft.groups,
  };
}

export function AppSettingsDialog({ open, app, defaultMember, onClose, onSave, onDelete }: Props) {
  const initial = useMemo(() => createDraft(app, defaultMember), [app, defaultMember, open]); // eslint-disable-line react-hooks/exhaustive-deps
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { confirm, dialog } = useCommonConfirmDialog();

  useEffect(() => {
    if (!open) return;
    setDraft(initial);
    setSaving(false);
    setError(null);
  }, [open, initial]);

  const run = async (action: () => Promise<unknown>, fallback: string) => {
    setSaving(true);
    setError(null);
    try {
      await action();
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : fallback);
      setSaving(false);
    }
  };

  const submit = () => {
    const problem = problemOf(draft);
    if (problem) setError(problem);
    else void run(() => onSave(toRequest(draft, app)), '표 설정을 저장하지 못했습니다.');
  };

  const requestClose = async () => {
    if (saving) return;
    if (JSON.stringify(draft) !== JSON.stringify(initial)) {
      const discard = await confirm({
        title: '저장하지 않은 변경이 있습니다',
        description: '닫으면 변경한 내용이 사라집니다.',
        confirmLabel: '버리고 닫기',
        cancelLabel: '계속 편집',
      });
      if (!discard) return;
    }
    onClose();
  };

  const requestDelete = async () => {
    const ok = await confirm({
      title: '업무 표를 삭제할까요?',
      description: '표와 입력한 행을 더 이상 볼 수 없습니다.',
      confirmLabel: '삭제',
      cancelLabel: '취소',
    });
    if (ok && onDelete) await run(onDelete, '표를 삭제하지 못했습니다.');
  };

  return (
    <>
      <CommonDialog
        open={open}
        onClose={() => void requestClose()}
        title={app ? '컬럼 설정' : '새 업무 표'}
        description="컬럼과 권한 그룹은 표 전체에 적용됩니다."
        size="md"
        fullScreenOnMobile
        actions={
          <>
            {app && onDelete ? (
              <Button color="error" disabled={saving} onClick={() => void requestDelete()} sx={{ mr: 'auto' }}>표 삭제</Button>
            ) : null}
            <Button variant="contained" disabled={saving} onClick={submit}>{saving ? '저장 중…' : '저장'}</Button>
            <Button disabled={saving} onClick={() => void requestClose()}>취소</Button>
          </>
        }
      >
        <Stack spacing={3}>
          {error ? <Alert severity="error">{error}</Alert> : null}
          <TextField
            label="표 이름"
            size="small"
            fullWidth
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            slotProps={{ htmlInput: { maxLength: 100 } }}
          />
          <Stack spacing={1}>
            <Typography variant="subtitle2">컬럼</Typography>
            <Stack role="group" aria-label="기본 컬럼" direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Chip size="small" label="작성자 · 필수" />
              <Chip size="small" label="작성일시 · 필수" />
              <Typography variant="caption" color="text.secondary">모든 표에 있는 기본 컬럼이며 저장할 때 자동으로 채워집니다.</Typography>
            </Stack>
            <ColumnDefinitionList columns={draft.columns} onChange={(columns) => setDraft((current) => ({ ...current, columns }))} />
          </Stack>
          <Stack spacing={1}>
            <Typography variant="subtitle2">알림</Typography>
            <FormControlLabel
              label="알림 사용"
              control={
                <Switch
                  checked={draft.notify}
                  onChange={(event) => setDraft({ ...draft, notify: event.target.checked })}
                  slotProps={{ input: { role: 'switch' } }}
                />
              }
            />
            {draft.notify ? (
              <>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="담당자 컬럼"
                  value={indexOf(draft.columns, draft.assigneeKey, 'USER') < 0 ? '' : draft.assigneeKey}
                  onChange={(event) => setDraft({ ...draft, assigneeKey: event.target.value })}
                  slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
                >
                  <option value="">선택하세요</option>
                  {draft.columns.filter((column) => column.type === 'USER').map((column) => (
                    <option key={column.key} value={column.key}>{column.name || '(이름 없음)'}</option>
                  ))}
                </TextField>
                <Typography variant="caption" color="text.secondary">
                  다른 사람이 나를 담당자로 등록하거나, 내가 등록했거나 담당인 행을 바꾸면 알립니다. 본인이 한 저장과 표를 볼 수 없는 사람은 제외합니다.
                </Typography>
              </>
            ) : null}
          </Stack>
          <Stack spacing={1}>
            <Typography variant="subtitle2">권한 그룹</Typography>
            <PermissionGroupTable
              groups={draft.groups}
              levelOptions={LEVELS}
              onChange={(groups) => setDraft((current) => ({ ...current, groups }))}
            />
          </Stack>
        </Stack>
      </CommonDialog>
      {dialog}
    </>
  );
}
