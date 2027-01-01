import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import ArrowDownwardRounded from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRounded from '@mui/icons-material/ArrowUpwardRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import {
  Alert,
  Box,
  Button,
  FormControlLabel,
  IconButton,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { ColumnDefinitionList } from '../../works/components/ColumnDefinitionList';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import type { WorkspaceMember, WorkspaceRoom, WorkspaceViewMode } from '../types/workspace.types';
import { isViewAvailable } from '../data/roomViews';
import { PermissionGroupTable } from './PermissionGroupTable';
import { RoomDeleteDialog } from './RoomDeleteDialog';
import { RoomTemplatePicker } from './RoomTemplatePicker';
import { applyTemplate, type RoomTemplate } from '../data/roomTemplates';
import { WorkspaceColorPicker } from './WorkspaceColorPicker';

const DESIGNATIONS = [
  { key: 'assigneeFieldKey', label: '담당자 항목', type: 'USER', need: '사용자 항목이 필요합니다', use: '알림을 받고 간트에 표시됩니다' },
  { key: 'progressFieldKey', label: '간트 진행률 항목', type: 'PROGRESS', need: '진행률 항목이 필요합니다', use: '간트 막대에 채워집니다' },
  { key: 'startFieldKey', label: '시작일 항목', type: 'DATE', need: '날짜 항목이 필요합니다', use: '간트의 시작입니다' },
  { key: 'endFieldKey', label: '종료일 항목', type: 'DATE', need: '날짜 항목이 필요합니다', use: '간트의 끝입니다' },
] as const;

type SettingsTab = 'basic' | 'status' | 'fields' | 'access';

const VIEW_OPTIONS: { value: WorkspaceViewMode; label: string }[] = [
  { value: 'kanban', label: '칸반' },
  { value: 'feed', label: '피드' },
  { value: 'list', label: '리스트' },
  { value: 'grid', label: '표' },
  { value: 'gantt', label: '간트' },
  { value: 'file', label: '첨부' },
];

/** 탭 이름 옆의 개수. */
const countLabel = (label: string, count: number) => (count > 0 ? `${label} ${count}` : label);

/** 숨긴 탭도 그려 두어 입력하던 값과 펼친 상태가 남는다. */
function Panel({ tab, current, children }: { tab: SettingsTab; current: SettingsTab; children: ReactNode }) {
  return (
    <Stack role="tabpanel" id={`room-panel-${tab}`} aria-labelledby={`room-tab-${tab}`} hidden={tab !== current} spacing={2.5}
      sx={{ display: tab === current ? 'flex' : 'none' }}>
      {children}
    </Stack>
  );
}

type RoomSettingsDialogProps = {
  open: boolean;
  /** null이면 새 방을 만든다. */
  room: WorkspaceRoom | null;
  /** 새 방의 기본 방 관리자(로그인 사용자). 없으면 구성원을 직접 추가한다. */
  defaultMember: WorkspaceMember | null;
  onClose: () => void;
  onSave: (room: WorkspaceRoom) => Promise<unknown>;
  /** 방 관리자의 방 삭제. 기존 방 설정에서만 보인다. */
  onDelete?: () => Promise<unknown>;
};

let seq = 0;
const newId = (prefix: string) => {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq}`;
};

const createDraft = (room: WorkspaceRoom | null, defaultMember: WorkspaceMember | null): WorkspaceRoom =>
  room
    ? JSON.parse(JSON.stringify(room))
    : {
        id: newId('room'),
        name: '',
        defaultView: 'feed',
        // 새 방은 담당자에게 업무를 알리는 것이 기본이다(담당자 항목을 지정해야 간다).
        notify: true,
        columns: [],
        groups: [
          { id: newId('g'), name: '방 관리자', level: 'admin', members: defaultMember ? [defaultMember] : [] },
        ],
      };

export function RoomSettingsDialog({ open, room, defaultMember, onClose, onSave, onDelete }: RoomSettingsDialogProps) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const initial = useMemo(() => createDraft(room, defaultMember), [room, defaultMember, open]); // eslint-disable-line react-hooks/exhaustive-deps
  const [draft, setDraft] = useState<WorkspaceRoom>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { confirm, dialog: confirmDialog } = useCommonConfirmDialog();
  const [templateId, setTemplateId] = useState('');
  const [tab, setTab] = useState<SettingsTab>('basic');
  // 템플릿이 채운 상태·항목. 이후에 손댔는지 확인하는 데 쓴다.
  const filled = useRef(JSON.stringify([[], []]));

  useEffect(() => {
    if (!open) return;
    setDraft(initial);
    setSaving(false);
    setError(null);
    setDeleteOpen(false);
    setTemplateId('');
    setTab('basic');
    filled.current = JSON.stringify([initial.columns, initial.fields ?? []]);
  }, [open, initial]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const isNew = room === null;

  const requestClose = async () => {
    if (saving) return;
    if (dirty) {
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

  const pickTemplate = async (template: RoomTemplate | null) => {
    if (JSON.stringify([draft.columns, draft.fields ?? []]) !== filled.current) {
      const replace = await confirm({
        title: '상태·항목을 바꿀까요?',
        description: '직접 고친 상태와 항목이 선택한 시작 방식으로 바뀝니다.',
        confirmLabel: '바꾸기',
        cancelLabel: '계속 편집',
      });
      if (!replace) return;
    }
    const next = applyTemplate(draft, template);
    filled.current = JSON.stringify([next.columns, next.fields ?? []]);
    setTemplateId(template?.id ?? '');
    setDraft(next);
  };

  const updateColumns = (columns: WorkspaceRoom['columns']) =>
    setDraft((current) => ({
      ...current,
      columns,
      defaultView: columns.length === 0 && current.defaultView === 'kanban' ? 'feed' : current.defaultView,
    }));

  const moveColumn = (index: number, delta: -1 | 1) => {
    const next = draft.columns.slice();
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    updateColumns(next);
  };

  const submit = async () => {
    if (draft.name.trim() === '' || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({ ...draft, name: draft.name.trim() });
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '방 설정을 저장하지 못했습니다.');
      setSaving(false);
    }
  };

  return (
    <>
      <CommonDialog
        open={open}
        onClose={() => void requestClose()}
        title={isNew ? '방 만들기' : '방 설정'}
        description={isNew ? '이름만 정해도 만들 수 있습니다. 나머지는 나중에 바꿀 수 있습니다.' : room.name}
        size="md"
        fullScreenOnMobile
        footerStart={
          !isNew && onDelete ? (
            <Button color="error" startIcon={<DeleteOutlineRounded />} disabled={saving} onClick={() => setDeleteOpen(true)}>
              방 삭제
            </Button>
          ) : undefined
        }
        actions={
          <>
            <Button variant="contained" disabled={draft.name.trim() === '' || saving} onClick={() => void submit()}>
              {saving ? '저장 중…' : isNew ? '만들기' : '저장'}
            </Button>
            <Button disabled={saving} onClick={() => void requestClose()}>
              취소
            </Button>
          </>
        }
      >
        {/* 탭을 옮겨도 창 높이가 튀지 않게 본문의 최소 높이를 둔다. */}
        <Box sx={{ minHeight: { sm: 460 } }}>
          <Tabs
            value={tab}
            onChange={(_, next: SettingsTab) => setTab(next)}
            variant="scrollable"
            scrollButtons={false}
            aria-label="설정 구분"
            sx={(theme) => ({
              position: 'sticky', top: 0, zIndex: 2, mb: 2.5, minHeight: 40,
              bgcolor: theme.palette.background.paper, borderBottom: `1px solid ${theme.palette.divider}`,
              '& .MuiTab-root': { minHeight: 40, minWidth: 72, px: 2, fontWeight: 700 },
            })}
          >
            <Tab value="basic" id="room-tab-basic" aria-controls="room-panel-basic" label="기본" />
            <Tab value="status" id="room-tab-status" aria-controls="room-panel-status" label={countLabel('상태', draft.columns.length)} />
            <Tab value="fields" id="room-tab-fields" aria-controls="room-panel-fields" label={countLabel('항목', draft.fields?.length ?? 0)} />
            <Tab value="access" id="room-tab-access" aria-controls="room-panel-access" label="권한·알림" />
          </Tabs>
          {error ? <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert> : null}

          <Panel tab="basic" current={tab}>
            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
              <WorkspaceColorPicker
                value={draft.color}
                ariaLabel="방 색상"
                onChange={(color) => {
                  const { color: _previous, ...rest } = draft;
                  setDraft(color ? { ...rest, color } : rest);
                }}
              />
              <TextField
                label="방 이름"
                size="small"
                margin="none"
                fullWidth
                autoFocus={isNew}
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                slotProps={{ htmlInput: { 'aria-required': true, maxLength: 100 } }}
              />
            </Stack>
            {isNew ? (
              <Stack spacing={1}>
                <Typography variant="subtitle2">시작 방식</Typography>
                <RoomTemplatePicker selected={templateId} disabled={saving} onSelect={(template) => void pickTemplate(template)} />
                {templateId ? (
                  <Typography variant="caption" color="primary" component="div" role="status">
                    상태 {draft.columns.length}개와 항목 {draft.fields?.length ?? 0}개를 채웠습니다. 위의 탭에서 바꿀 수 있습니다.
                  </Typography>
                ) : null}
              </Stack>
            ) : null}
            <Box>
              <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
                처음 보여 줄 화면
              </Typography>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={draft.defaultView}
                aria-label="기본 보기"
                sx={(theme) => ({
                  // 휴대폰에서는 세 칸씩 두 줄로 놓는다.
                  [theme.breakpoints.down('sm')]: {
                    display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 0.75,
                    '& .MuiButtonBase-root.MuiToggleButtonGroup-grouped.MuiToggleButtonGroup-grouped': { m: 0, border: `1px solid ${theme.palette.divider}`, borderRadius: 1 },
                  },
                })}
                onChange={(_, next: WorkspaceViewMode | null) => {
                  if (next) setDraft({ ...draft, defaultView: next });
                }}
              >
                {VIEW_OPTIONS.map(({ value, label }) => (
                  <ToggleButton key={value} value={value} disabled={!isViewAvailable(draft, value)} sx={{ px: 2 }}>
                    {label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
              {['kanban', 'grid', 'gantt'].some((value) => !isViewAvailable(draft, value as WorkspaceViewMode)) ? (
                <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.75 }}>
                  흐린 화면은 설정이 필요합니다. 칸반은 상태, 표는 항목, 간트는 시작일·종료일 항목을 지정하면 고를 수 있습니다.
                </Typography>
              ) : null}
            </Box>
          </Panel>

          <Panel tab="status" current={tab}>
            <Typography variant="body2" color="text.secondary">
              글의 진행 단계입니다. 칸반에서 한 칸이 되고, 카드를 끌어 옮기면 상태가 바뀝니다.
            </Typography>
            <Stack spacing={1}>
              {draft.columns.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={(theme) => ({ p: 2, textAlign: 'center', borderRadius: 1.5, border: `1px dashed ${theme.palette.divider}` })}>
                  상태가 없습니다. 추가하면 칸반으로 볼 수 있습니다.
                </Typography>
              ) : null}
              {draft.columns.map((column, index) => (
                <Stack key={column.id} direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                  <WorkspaceColorPicker
                    value={column.color}
                    ariaLabel={`상태 ${index + 1} 색상`}
                    onChange={(color) =>
                      updateColumns(
                        draft.columns.map((item) => {
                          if (item.id !== column.id) return item;
                          const { color: _previous, ...rest } = item;
                          return color ? { ...rest, color } : rest;
                        }),
                      )
                    }
                  />
                  <TextField
                    size="small"
                    fullWidth
                    value={column.name}
                    onChange={(event) =>
                      updateColumns(draft.columns.map((item) => (item.id === column.id ? { ...item, name: event.target.value } : item)))
                    }
                    placeholder="상태 이름"
                    slotProps={{ htmlInput: { 'aria-label': `상태 ${index + 1} 이름` } }}
                  />
                  <IconButton size="small" aria-label={`상태 ${index + 1} 위로`} disabled={index === 0} onClick={() => moveColumn(index, -1)}>
                    <ArrowUpwardRounded fontSize="small" />
                  </IconButton>
                  <IconButton
                    size="small"
                    aria-label={`상태 ${index + 1} 아래로`}
                    disabled={index === draft.columns.length - 1}
                    onClick={() => moveColumn(index, 1)}
                  >
                    <ArrowDownwardRounded fontSize="small" />
                  </IconButton>
                  <IconButton
                    size="small"
                    aria-label={`상태 ${index + 1} 삭제`}
                    onClick={() => updateColumns(draft.columns.filter((item) => item.id !== column.id))}
                  >
                    <DeleteOutlineRounded fontSize="small" />
                  </IconButton>
                </Stack>
              ))}

              <Button size="small" startIcon={<AddOutlined />} sx={{ alignSelf: 'flex-start' }}
                onClick={() => updateColumns([...draft.columns, { id: newId('col'), name: '새 상태' }])}>
                상태 추가
              </Button>
              {!isNew ? (
                <Typography variant="caption" color="text.secondary">
                  글이 있는 상태는 삭제할 수 없습니다. 먼저 글을 다른 상태로 옮겨 주세요.
                </Typography>
              ) : null}
            </Stack>
          </Panel>

          <Panel tab="fields" current={tab}>
            <Typography variant="body2" color="text.secondary">
              글을 쓸 때 제목·상태와 함께 입력받을 칸입니다. 항목이 있는 방은 작성 권한이 있으면 다른 사람 글의 상태·항목 값도 고칠 수 있습니다.
            </Typography>
            <ColumnDefinitionList
              noun="항목"
              optionNoun="선택지"
              minimum={0}
              showBulkEdit={false}
              columns={draft.fields ?? []}
              onChange={(next) => setDraft((current) => ({ ...current, fields: next }))}
            />
            {(draft.fields?.length ?? 0) > 0 ? (
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1.5 }}>항목의 역할</Typography>
                <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }}>
                  {DESIGNATIONS.map(({ key, label, type, need, use }) => {
                    // 예전부터 숫자 항목을 진행률로 지정해 둔 방은 그대로 고를 수 있다.
                    const choices = (draft.fields ?? []).filter((field) => field.type === type || (key === 'progressFieldKey' && field.type === 'NUMBER'));
                    return (
                      <TextField
                        key={key}
                        select
                        label={label}
                        size="small"
                        margin="none"
                        disabled={choices.length === 0}
                        helperText={choices.length === 0 ? need : use}
                        value={choices.some((field) => field.key === draft[key]) ? draft[key] : ''}
                        onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value || undefined }))}
                        slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
                      >
                        <option value="">지정 안 함</option>
                        {choices.map((field) => (
                          <option key={field.key} value={field.key}>
                            {field.name || '(이름 없음)'}
                          </option>
                        ))}
                      </TextField>
                    );
                  })}
                </Box>
              </Box>
            ) : null}
          </Panel>

          <Panel tab="access" current={tab}>
            <Box>
              <Typography variant="subtitle2">알림</Typography>
              <FormControlLabel
                label="글 등록·변경 알림 사용"
                control={<Switch checked={Boolean(draft.notify)} onChange={(_, notify) => setDraft((current) => ({ ...current, notify }))} />}
              />
              <Typography variant="caption" color="text.secondary" component="div">
                새 글은 담당자에게, 상태·항목 변경과 삭제는 담당자와 작성자에게 알립니다. 본인에게는 보내지 않습니다.
              </Typography>
              {draft.notify && !draft.assigneeFieldKey ? (
                <Alert severity="info" sx={{ mt: 1 }} action={<Button size="small" onClick={() => setTab('fields')}>지정하기</Button>}>
                  담당자 항목을 지정하지 않으면 새 글 알림은 가지 않습니다.
                </Alert>
              ) : null}
            </Box>
            <Stack spacing={1}>
              <Typography variant="subtitle2">권한 그룹</Typography>
            <PermissionGroupTable groups={draft.groups} onChange={(groups) => setDraft({ ...draft, groups })} />
              <Typography variant="caption" color="text.secondary">
                방 설정 권한 그룹은 최소 1개 필요합니다. 저장 권한이 있는 그룹만 글·댓글을 쓰고 카드를 옮길 수 있습니다.
              </Typography>
            </Stack>
          </Panel>
        </Box>
      </CommonDialog>
      {open && deleteOpen && room && onDelete ? (
        <RoomDeleteDialog roomName={room.name} onClose={() => setDeleteOpen(false)} onDelete={onDelete} />
      ) : null}
      {confirmDialog}
    </>
  );
}
