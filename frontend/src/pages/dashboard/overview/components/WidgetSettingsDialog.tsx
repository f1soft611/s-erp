import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Alert, Box, Button, IconButton, Portal, Stack, Typography, alpha } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import DragIndicatorRounded from '@mui/icons-material/DragIndicatorRounded';
import { CommonDialog } from '../../../../shared/components/CommonDialog';
import { useNotification } from '../../../../shared/context/notification';
import { WIDGET_SIZE_LABEL, widgetOf, WIDGETS, type WidgetKey } from '../data/widgetCatalog';
import { addWidget, defaultLayout, place, spanOf, trimRows, type WidgetItem } from '../data/widgetLayout';
import { WidgetPreviewSkeleton } from './WidgetPreviewSkeleton';

const ROW = 72;
const GAP = 8;
const STEPS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

type Ghost = { key: WidgetKey; left: number; top: number; width: number; height: number };
type Props = {
  available: WidgetKey[];
  initial: WidgetItem[];
  onSave: (layout: WidgetItem[]) => Promise<void>;
  onClose: () => void;
};

export function WidgetSettingsDialog({ available, initial, onSave, onClose }: Props) {
  const { showSuccess } = useNotification();
  const [draft, setDraft] = useState(initial);
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const board = useRef<HTMLDivElement>(null);
  const cells = useRef(new Map<WidgetKey, HTMLDivElement>());
  const positions = useRef(new Map<WidgetKey, { left: number; top: number }>());
  const stopDrag = useRef<() => void>(() => {});
  const addButtons = useRef(new Map<WidgetKey, HTMLButtonElement>());
  // 빼거나 추가하면 눌렀던 버튼이 사라지므로, 옮겨 간 자리로 초점을 보낸다.
  const focusNext = useRef<WidgetKey | null>(null);
  useEffect(() => () => stopDrag.current(), []);

  // 자리가 바뀐 위젯은 이전 위치에서 미끄러져 온다.
  useLayoutEffect(() => {
    for (const [key, node] of cells.current) {
      const before = positions.current.get(key);
      const after = { left: node.offsetLeft, top: node.offsetTop };
      positions.current.set(key, after);
      if (before && node.animate && (before.left !== after.left || before.top !== after.top)) {
        node.animate([
          { transform: `translate(${before.left - after.left}px,${before.top - after.top}px)` },
          { transform: 'none' },
        ], { duration: 140, easing: 'ease-out' });
      }
    }
    const key = focusNext.current;
    if (key) (cells.current.get(key) ?? addButtons.current.get(key))?.focus();
    focusNext.current = null;
  }, [draft]);

  const startDrag = (item: WidgetItem, event: PointerEvent<HTMLDivElement>) => {
    // 터치는 손잡이로만 끈다. 나머지 영역은 스크롤에 남겨 둔다.
    if (event.button !== 0 || saving || (event.target as Element).closest('button')
      || (event.pointerType === 'touch' && !(event.target as Element).closest('[data-grip]'))) return;
    event.preventDefault();
    const node = event.currentTarget;
    node.focus();
    const rect = node.getBoundingClientRect();
    const scroller = node.closest('.MuiDialogContent-root');
    const offX = event.clientX - rect.left;
    const offY = event.clientY - rect.top;
    const origin = { x: event.clientX, y: event.clientY };
    const start = draft;
    let pointer = origin;
    let timer: number | undefined;
    let cell = '';

    const update = () => {
      setGhost({ key: item.key, left: pointer.x - offX, top: pointer.y - offY, width: rect.width, height: rect.height });
      const area = board.current!.getBoundingClientRect();
      // 끌고 있는 위젯의 왼쪽 위 모서리에 가장 가까운 칸
      const x = Math.round((pointer.x - offX - area.left) / ((area.width - GAP * 2) / 3 + GAP));
      const y = Math.round((pointer.y - offY - area.top) / (ROW + GAP));
      if (cell === `${x},${y}`) return;
      cell = `${x},${y}`;
      setDraft(place(start, item.key, x, y));
    };
    const move = (next: globalThis.PointerEvent) => {
      pointer = { x: next.clientX, y: next.clientY };
      if (timer === undefined) {
        if (Math.hypot(pointer.x - origin.x, pointer.y - origin.y) < 4) return;
        // 창 위아래 끝에 가까우면 자동으로 스크롤한다.
        timer = window.setInterval(() => {
          if (!scroller) return;
          const view = scroller.getBoundingClientRect();
          const step = pointer.y < view.top + 40 ? -10 : pointer.y > view.bottom - 40 ? 10 : 0;
          if (step) { scroller.scrollTop += step; update(); }
        }, 16);
      }
      update();
    };
    const finish = (cancelled: boolean) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', escape, true);
      window.clearInterval(timer);
      setGhost(null);
      if (cancelled) setDraft(start);
    };
    const drop = () => finish(false);
    const cancel = () => finish(true);
    // Esc는 끌기만 취소하고 창은 닫지 않는다.
    const escape = (key: globalThis.KeyboardEvent) => {
      if (key.key !== 'Escape') return;
      key.preventDefault();
      key.stopPropagation();
      finish(true);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', escape, true);
    stopDrag.current = () => finish(true);
  };

  const moveByKey = (item: WidgetItem, event: KeyboardEvent) => {
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    setDraft(place(draft, item.key, item.x + step[0], item.y + step[1]));
  };

  const toggle = (key: WidgetKey, on: boolean) => {
    focusNext.current = key;
    setDraft((current) => on ? addWidget(current, key) : trimRows(current.filter((item) => item.key !== key)));
  };

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await onSave(draft);
      showSuccess('위젯 설정을 저장했습니다.');
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '위젯 설정을 저장하지 못했습니다.');
      setSaving(false);
    }
  };

  const hidden = WIDGETS.filter((w) => available.includes(w.key) && !draft.some((item) => item.key === w.key));
  const groups = [...new Set(hidden.map((w) => w.group))];
  // 화면 순서가 바뀌어도 DOM은 옮기지 않는다(초점 유지).
  const enabled = available.flatMap((key) => draft.filter((item) => item.key === key));

  return (
    <CommonDialog open size="lg" title="위젯 설정" fullScreenOnMobile bodyMode="fill" paperHeight="85vh" onClose={() => { if (!saving) onClose(); }}
      description="위젯을 끌어 원하는 칸에 놓고, ×로 뺍니다. 뺀 위젯은 다시 추가할 수 있습니다. 선택한 뒤 방향키로도 옮길 수 있습니다."
      footerStart={<Button disabled={saving} onClick={() => setDraft(defaultLayout(available))}>기본값으로</Button>}
      actions={<>
        <Button variant="contained" disabled={saving} onClick={() => void save()}>{saving ? '저장 중' : '저장'}</Button>
        <Button disabled={saving} onClick={onClose}>취소</Button>
      </>}>
      <Stack spacing={2}>
        {error && <Alert severity="error">{error}</Alert>}
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '250px minmax(0,1fr)' }, gap: 2, alignItems: 'start' }}>
          <Stack spacing={1.5}>
            <Typography sx={{ fontSize: '0.83rem', fontWeight: 700 }}>추가할 위젯</Typography>
            {hidden.length === 0 && <Typography sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>모든 위젯을 사용 중입니다.</Typography>}
            {groups.map((group) => (
              <Stack key={group} role="group" aria-label={`${group} 위젯`} spacing={0.75}>
                <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: 'text.secondary' }}>{group}</Typography>
                {hidden.filter((w) => w.group === group).map((w) => (
                  <Button key={w.key} variant="outlined" color="inherit" size="small" disabled={saving}
                    aria-label={`${w.title} 추가`} onClick={() => toggle(w.key, true)}
                    ref={(node: HTMLButtonElement | null) => {
                      if (node) addButtons.current.set(w.key, node);
                      else addButtons.current.delete(w.key);
                    }}
                    startIcon={<AddRounded />}
                    sx={{ justifyContent: 'flex-start', textAlign: 'left', borderColor: 'divider', borderStyle: 'dashed' }}>
                    <Box component="span" sx={{ flex: 1, minWidth: 0 }}>{w.title}</Box>
                    <Box component="span" sx={{ ml: 1, fontSize: '0.7rem', color: 'text.secondary' }}>{WIDGET_SIZE_LABEL[w.size]}</Box>
                  </Button>
                ))}
              </Stack>
            ))}
          </Stack>
          <Box sx={{ minWidth: 0, p: 1.5, pb: 9, borderRadius: 1, bgcolor: 'action.hover' }}>
            {draft.length === 0 && <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary', textAlign: 'center', py: 4 }}>켜진 위젯이 없습니다.</Typography>}
            <Box ref={board} role="list" aria-label="배치 미리보기" sx={{
              position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))',
              gridAutoRows: `${ROW}px`, gap: `${GAP}px`,
            }}>
              {enabled.map((item) => {
                const [width, height] = spanOf(item.key);
                const dragging = ghost?.key === item.key;
                return (
                  <Box key={item.key} role="listitem" tabIndex={0} data-testid={`preview-${item.key}`}
                    data-position={`${item.x},${item.y}`}
                    aria-label={`${widgetOf(item.key).title}, ${item.y + 1}행 ${item.x + 1}열, 방향키로 이동`}
                    ref={(node: HTMLDivElement | null) => {
                      if (node) cells.current.set(item.key, node);
                      else cells.current.delete(item.key);
                    }}
                    onPointerDown={(event) => startDrag(item, event)}
                    onKeyDown={(event) => moveByKey(item, event)}
                    sx={(theme) => ({
                      gridColumn: `${item.x + 1} / span ${width}`, gridRow: `${item.y + 1} / span ${height}`,
                      minWidth: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', p: 1, borderRadius: 1, cursor: 'grab', userSelect: 'none',
                      border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper',
                      '&:hover, &:focus-visible': { borderColor: 'primary.main' },
                      ...(dragging && {
                        border: `2px dashed ${theme.palette.primary.main}`,
                        bgcolor: alpha(theme.palette.primary.main, 0.12), '& > *': { visibility: 'hidden' },
                      }),
                    })}>
                    <Stack direction="row" sx={{ alignItems: 'center', columnGap: 0.5, flexWrap: { xs: width === 1 ? 'wrap' : 'nowrap', sm: 'nowrap' } }}>
                      <Box data-grip sx={{ display: 'flex', touchAction: 'none', color: 'text.secondary' }}>
                        <DragIndicatorRounded sx={{ fontSize: 18 }} />
                      </Box>
                      {/* 좁은 화면의 한 칸 위젯은 제목을 손잡이·× 아랫줄에 둔다. */}
                      <Typography sx={{
                        fontSize: '0.75rem', fontWeight: 650, minWidth: 0, order: { xs: width === 1 ? 1 : 0, sm: 0 }, flex: { xs: width === 1 ? '1 0 100%' : 1, sm: 1 },
                        wordBreak: 'keep-all', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: { sm: 'nowrap' },
                      }}>{widgetOf(item.key).title}</Typography>
                      <IconButton size="small" disabled={saving} aria-label={`${widgetOf(item.key).title} 빼기`}
                        onClick={() => toggle(item.key, false)} sx={{ p: 0.25, my: -0.25, ml: 'auto', color: 'text.secondary' }}>
                        <CloseRounded sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Stack>
                    <WidgetPreviewSkeleton widgetKey={item.key} />
                  </Box>
                );
              })}
            </Box>
          </Box>
        </Box>
      </Stack>
      {ghost && (
        <Portal>
          <Box aria-hidden sx={(theme) => ({
            position: 'fixed', left: ghost.left, top: ghost.top, width: ghost.width, height: ghost.height,
            zIndex: theme.zIndex.modal + 1, pointerEvents: 'none', overflow: 'hidden', display: 'flex', flexDirection: 'column', p: 1, borderRadius: 1, opacity: 0.95,
            border: '1px solid', borderColor: 'primary.main', bgcolor: 'background.paper', boxShadow: 8,
            transform: 'rotate(1.5deg)',
          })}>
            <Typography noWrap sx={{ fontSize: '0.75rem', fontWeight: 650 }}>{widgetOf(ghost.key).title}</Typography>
            <WidgetPreviewSkeleton widgetKey={ghost.key} />
          </Box>
        </Portal>
      )}
    </CommonDialog>
  );
}
