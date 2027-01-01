import { useCallback, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, useMediaQuery } from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { useNotification } from '../../../../../shared/context/notification';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import type { TodoView } from '../data/todoViews';
import type { Todos } from '../hooks/useTodos';
import { deleteLabel, deleteList, saveLabel, saveList } from '../services/todo.service';
import { TodoDetail } from './TodoDetail';
import { TodoListPane } from './TodoListPane';
import { TodoNameDialog } from './TodoNameDialog';
import { TodoSidebar } from './TodoSidebar';

type Naming = { kind: 'list' | 'label'; id: number | null; name: string; color: string | null };

export function TodoDialog({ todos, initialTodoId, onClose }: { todos: Todos; initialTodoId?: number; onClose: () => void }) {
  const { board } = todos;
  const narrow = useMediaQuery('(max-width:759.95px)');
  /** 태블릿 폭에서는 상세를 여는 동안 보기 목록을 접어 가운데 목록의 자리를 남긴다. */
  const medium = useMediaQuery('(max-width:1099.95px)') && !narrow;
  const [view, setView] = useState<TodoView>('today');
  const [selected, setSelected] = useState<number | null>(initialTodoId ?? null);
  const [choosing, setChoosing] = useState(false);
  const [naming, setNaming] = useState<Naming | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dirty = useRef(false);
  const setDirty = useCallback((value: boolean) => { dirty.current = value; }, []);
  const { showSuccess } = useNotification();
  const { confirm, dialog } = useCommonConfirmDialog();

  /** 저장하지 않은 상세 입력이 있으면 버릴지 묻는다. */
  const leave = async (next: () => void) => {
    if (dirty.current && !(await confirm({ title: '저장하지 않은 변경', description: '변경한 내용을 버릴까요?', confirmLabel: '버리기', cancelLabel: '계속 편집' }))) return;
    dirty.current = false;
    next();
  };

  const remove = async (kind: 'list' | 'label', id: number, name: string) => {
    const word = kind === 'list' ? '목록' : '라벨';
    const ok = await confirm({ title: `${word} 삭제`, confirmLabel: '삭제',
      description: kind === 'list' ? `'${name}' 목록을 삭제합니다. 안의 할 일은 기본함으로 옮깁니다.` : `'${name}' 라벨을 삭제합니다.` });
    if (!ok) return;
    setError(null);
    try {
      await todos.mutate(() => (kind === 'list' ? deleteList(id) : deleteLabel(id)));
      if (view === `${kind}:${id}`) setView(kind === 'list' ? 'inbox' : 'today');
      showSuccess(`${word}을(를) 삭제했습니다.`);
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : '삭제하지 못했습니다.');
    }
  };

  const [deleteSlot, setDeleteSlot] = useState<HTMLElement | null>(null);
  const [saveSlot, setSaveSlot] = useState<HTMLElement | null>(null);

  const showViews = narrow ? choosing && selected === null : !(medium && selected !== null);
  const showList = !narrow || (!choosing && selected === null);
  const showDetail = selected !== null;

  return (
    <CommonDialog open onClose={() => void leave(onClose)} title="내 할 일" size="xl" paperHeight="82vh" bodyMode="fill" disableBodyGutters
      footerStart={<Box ref={setDeleteSlot} sx={{ display: 'contents' }} />}
      actions={<><Box ref={setSaveSlot} sx={{ display: 'contents' }} /><Button onClick={() => void leave(onClose)}>닫기</Button></>}>
      {board === null ? (
        <Box sx={{ p: 3 }}>{todos.error
          ? <Alert severity="warning" action={<Button color="inherit" onClick={todos.reload}>다시 조회</Button>}>할 일을 불러오지 못했습니다.</Alert>
          : <CircularProgress aria-label="할 일 불러오는 중" />}</Box>
      ) : (
        <Box sx={{ height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          {error ? <Alert severity="error" sx={{ m: 1 }}>{error}</Alert> : null}
          {todos.error ? (
            <Alert severity="warning" sx={{ m: 1 }} action={<Button color="inherit" onClick={todos.reload}>다시 조회</Button>}>
              할 일을 새로 불러오지 못했습니다.
            </Alert>
          ) : null}
          {medium && showDetail ? (
            <Box sx={{ px: 1.5, pt: 1, textAlign: 'right' }}>
              <Button size="small" onClick={() => void leave(() => setSelected(null))}>상세 닫기</Button>
            </Box>
          ) : null}
          {narrow ? (
            <Box sx={{ px: 1.5, pt: 1 }}>
              {showDetail ? <Button size="small" onClick={() => void leave(() => setSelected(null))}>목록으로</Button>
                : <Button size="small" onClick={() => setChoosing((value) => !value)}>{choosing ? '목록으로' : '보기 선택'}</Button>}
            </Box>
          ) : null}
          <Box sx={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateRows: 'minmax(0,1fr)',
            gridTemplateColumns: narrow ? 'minmax(0,1fr)' : showDetail ? (medium ? 'minmax(0,1fr) 340px' : '210px minmax(0,1fr) 340px') : '210px minmax(0,1fr)',
            '& > * + *': { borderLeft: narrow ? 0 : '1px solid', borderColor: 'divider' } }}>
            {showViews ? (
              <TodoSidebar board={board} today={todos.today} view={view}
                onSelect={(next) => { setView(next); setChoosing(false); }}
                onAddList={() => setNaming({ kind: 'list', id: null, name: '', color: null })}
                onEditList={(list) => setNaming({ kind: 'list', id: list.listId, name: list.name, color: list.color })}
                onDeleteList={(list) => void remove('list', list.listId, list.name)}
                onAddLabel={() => setNaming({ kind: 'label', id: null, name: '', color: null })}
                onEditLabel={(label) => setNaming({ kind: 'label', id: label.labelId, name: label.name, color: null })}
                onDeleteLabel={(label) => void remove('label', label.labelId, label.name)} />
            ) : null}
            {showList || narrow ? <TodoListPane hidden={!showList} board={board} todos={todos} view={view}
              onOpen={(todo) => { if (todo.todoId !== selected) void leave(() => setSelected(todo.todoId)); }} /> : null}
            {selected !== null ? <TodoDetail key={selected} todoId={selected} board={board} todos={todos}
              deleteSlot={deleteSlot} saveSlot={saveSlot} onDirtyChange={setDirty} onClose={() => { dirty.current = false; setSelected(null); }} /> : null}
          </Box>
        </Box>
      )}
      {naming ? (
        <TodoNameDialog title={`${naming.kind === 'list' ? '목록' : '라벨'} ${naming.id === null ? '추가' : '이름 변경'}`}
          initialName={naming.name} initialColor={naming.color} withColor={naming.kind === 'list'} maxLength={naming.kind === 'list' ? 50 : 30}
          onClose={() => setNaming(null)}
          onSave={async (name, color) => {
            await todos.mutate(() => (naming.kind === 'list' ? saveList(naming.id, name, color) : saveLabel(naming.id, name)));
            showSuccess('저장했습니다.');
          }} />
      ) : null}
      {dialog}
    </CommonDialog>
  );
}
