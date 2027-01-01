import CommentOutlined from '@mui/icons-material/CommentOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import FavoriteBorderOutlined from '@mui/icons-material/FavoriteBorderOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import { Alert, Box, Button, CircularProgress, List, MenuItem, TextField } from '@mui/material';
import { useEntryScroll, useEntryState } from '../../../shared/hooks/useEntryState';
import { reloadPages } from '../../../shared/utils/reloadPages';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { FormDateField } from '../../../shared/components/FormDateField';
import {
  describeActivity,
  listMyActivities,
  resolveActivityTarget,
  type MyActivityFilters,
  type MyActivityItem,
  type MyActivityKind,
} from '../../../shared/services/myActivity.service';
import {
  InboxEmptyState,
  InboxFilterToggle,
  InboxListItem,
  InboxPanel,
} from '../shared/components/InboxPageLayout';

type KindFilter = 'ALL' | MyActivityKind;

const kindIndicators: Record<MyActivityKind, { label: string; icon: ReactNode }> = {
  CHANGE: { label: '변경', icon: <EditNoteOutlined fontSize="small" /> },
  COMMENT: { label: '댓글', icon: <CommentOutlined fontSize="small" /> },
  APPROVAL: { label: '결재', icon: <TaskAltOutlined fontSize="small" /> },
  REACTION: { label: '좋아요·북마크', icon: <FavoriteBorderOutlined fontSize="small" /> },
};

const MODULES: Array<{ value: string; label: string }> = [
  { value: '', label: '전체 모듈' },
  { value: 'GROUPWARE', label: '그룹웨어' },
  { value: 'SALES', label: '영업' },
  { value: 'MATERIALS', label: '구매자재' },
  { value: 'STOCK', label: '재고' },
  { value: 'QUALITY', label: '품질' },
  { value: 'COMMON', label: '공통' },
  { value: 'HR', label: '인사' },
];

/** 알림함 `내 활동` 탭: 내가 한 변경·댓글·결재 처리·좋아요/북마크를 최신순으로 보여 준다. */
export function NotificationMyActivityPanel() {
  const navigate = useNavigate();
  const [kind, setKind] = useEntryState<KindFilter>('activity.kind', 'ALL');
  const [moduleCd, setModuleCd] = useEntryState('activity.moduleCd', '');
  const [from, setFrom] = useEntryState('activity.from', '');
  const [to, setTo] = useEntryState('activity.to', '');
  const [items, setItems] = useEntryState<MyActivityItem[]>('activity.items', []);
  const [nextBefore, setNextBefore] = useEntryState<string | null>('activity.nextBefore', null);
  const [hasNext, setHasNext] = useEntryState('activity.hasNext', false);
  const [loading, setLoading] = useState(items.length === 0);
  const restored = useRef(items.length > 0 ? { count: items.length, conditions: JSON.stringify([kind, moduleCd, from, to]) } : null);
  const listRef = useEntryScroll<HTMLUListElement>('inbox.scroll.activity', !loading && items.length > 0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef(0);
  // 날짜를 치는 중에는 조회하지 않도록 다 적은 값만 기간으로 쓴다.
  const periodFrom = /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : '';
  const periodTo = /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : '';
  const periodReady = (from === '' && to === '') || (periodFrom !== '' && periodTo !== '');

  const filtersOf = useCallback((): MyActivityFilters => {
    const filters: MyActivityFilters = {};
    if (kind !== 'ALL') filters.kind = kind;
    if (moduleCd) filters.moduleCd = moduleCd;
    if (periodFrom && periodTo) {
      filters.from = periodFrom;
      filters.to = periodTo;
    }
    return filters;
  }, [kind, moduleCd, periodFrom, periodTo]);

  const load = useCallback(async (before?: string) => {
    const id = ++requestId.current;
    if (before) setLoadingMore(true);
    else setLoading(true);
    setError('');
    try {
      const page = await listMyActivities(filtersOf(), before);
      if (id !== requestId.current) return;
      setItems((current) => (before ? [...current, ...page.items] : page.items));
      setHasNext(page.hasNext);
      setNextBefore(page.nextBefore);
    } catch {
      if (id === requestId.current) setError('내 활동을 불러오지 못했습니다.');
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [filtersOf, setItems, setHasNext, setNextBefore]);

  useEffect(() => {
    // 기간은 시작·종료가 모두 채워졌을 때(또는 모두 비었을 때)만 조회한다.
    if (!periodReady) return undefined;
    if (restored.current?.conditions === JSON.stringify([kind, moduleCd, from, to])) {
      const id = ++requestId.current;
      void reloadPages<MyActivityItem, string>(async (before) => {
        const page = await listMyActivities(filtersOf(), before);
        return { items: page.items, next: page.hasNext ? page.nextBefore : null };
      }, restored.current.count).then((loaded) => {
        if (id !== requestId.current) return;
        setItems(loaded.items);
        setHasNext(loaded.next !== null);
        setNextBefore(loaded.next);
      }, () => {
        if (id === requestId.current) setError('내 활동을 불러오지 못했습니다.');
      });
    } else {
      restored.current = null;
      void load();
    }
    return () => { requestId.current += 1; };
  }, [load, periodReady, kind, moduleCd, from, to, filtersOf, setItems, setHasNext, setNextBefore]);

  const open = (item: MyActivityItem) => {
    const target = resolveActivityTarget(item);
    if (target) navigate(target.pathname, { state: target.state });
  };

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Box sx={{ maxWidth: '100%', overflowX: 'auto', '& .MuiToggleButton-root': { whiteSpace: 'nowrap', px: 1.5 } }}>
        <InboxFilterToggle
          value={kind}
          ariaLabel="활동 종류"
          options={[
            { value: 'ALL', label: '전체' },
            { value: 'CHANGE', label: '변경' },
            { value: 'COMMENT', label: '댓글' },
            { value: 'APPROVAL', label: '결재' },
            { value: 'REACTION', label: '좋아요·북마크' },
          ]}
          onChange={setKind}
        />
        </Box>
        <TextField select size="small" label="모듈" value={moduleCd} onChange={(event) => setModuleCd(event.target.value)} sx={{ minWidth: 130 }}>
          {MODULES.map((module) => <MenuItem key={module.value || 'all'} value={module.value}>{module.label}</MenuItem>)}
        </TextField>
        <Box sx={{ width: 170 }}><FormDateField label="시작일" required={false} value={from} onChange={setFrom} /></Box>
        <Box sx={{ width: 170 }}><FormDateField label="종료일" required={false} value={to} onChange={setTo} /></Box>
        {(from || to) ? <Button size="small" onClick={() => { setFrom(''); setTo(''); }}>기간 지우기</Button> : null}
      </Box>
      {!periodReady ? <Alert severity="info">시작일과 종료일을 모두 선택하면 기간이 적용됩니다.</Alert> : null}
      {error ? (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => void load()}>다시 시도</Button>}>
          {error}
        </Alert>
      ) : null}
      <InboxPanel>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
            <CircularProgress size={24} aria-label="내 활동 불러오는 중" />
          </Box>
        ) : items.length === 0 && !error ? (
          <InboxEmptyState>활동 기록이 없습니다.</InboxEmptyState>
        ) : (
          <List disablePadding ref={listRef}>
            {items.map((item) => {
              const openable = resolveActivityTarget(item) !== null;
              const detail = [item.docNo, item.excerpt, openable ? null : '이동할 수 없는 기록입니다.']
                .filter(Boolean);
              return (
                <InboxListItem
                  key={`${item.kind}-${item.sourceId}`}
                  title={describeActivity(item)}
                  summary={detail.length ? detail.map((line) => <Box key={String(line)} component="span" sx={{ display: 'block' }}>{line}</Box>) : undefined}
                  dateTime={item.occurredAt}
                  unread={false}
                  category={kindIndicators[item.kind]}
                  onClick={() => open(item)}
                />
              );
            })}
          </List>
        )}
      </InboxPanel>
      {hasNext && !loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <Button variant="outlined" disabled={loadingMore || !nextBefore} onClick={() => nextBefore && void load(nextBefore)}>
            {loadingMore ? '불러오는 중...' : '더 보기'}
          </Button>
        </Box>
      ) : null}
    </>
  );
}
