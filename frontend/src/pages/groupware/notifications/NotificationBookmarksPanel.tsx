import BookmarkRemoveOutlined from '@mui/icons-material/BookmarkRemoveOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import ForumOutlined from '@mui/icons-material/ForumOutlined';
import CampaignOutlined from '@mui/icons-material/CampaignOutlined';
import { Alert, Box, Button, CircularProgress, IconButton, List, Tooltip } from '@mui/material';
import { useEntryScroll, useEntryState } from '../../../shared/hooks/useEntryState';
import { reloadPages } from '../../../shared/utils/reloadPages';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotification } from '../../../shared/context/notification';
import {
  listBookmarks,
  resolveBookmarkTarget,
  setReaction,
  type BookmarkItem,
  type ReactionTargetType,
} from '../../../shared/services/reaction.service';
import { InboxEmptyState, InboxListItem, InboxPanel } from '../shared/components/InboxPageLayout';

const UNAVAILABLE_TITLE = '접근할 수 없거나 삭제된 문서입니다.';

const targetIndicators: Record<ReactionTargetType, { label: string; icon: ReactNode }> = {
  DOCUMENT: { label: '문서작성', icon: <DescriptionOutlined fontSize="small" /> },
  NOTICE: { label: '공지사항', icon: <CampaignOutlined fontSize="small" /> },
  WORKSPACE_POST: { label: 'Works', icon: <ForumOutlined fontSize="small" /> },
};

/** 알림함 `북마크` 탭: 내가 북마크한 문서를 북마크한 순서 최신순으로 보여 주고 클릭하면 그 문서를 연다. */
export function NotificationBookmarksPanel() {
  const navigate = useNavigate();
  const { showSuccess } = useNotification();
  const [items, setItems] = useEntryState<BookmarkItem[]>('bookmarks.items', []);
  const [cursor, setCursor] = useEntryState<number | null>('bookmarks.cursor', null);
  const [hasNext, setHasNext] = useEntryState('bookmarks.hasNext', false);
  const [loading, setLoading] = useState(items.length === 0);
  const restoredCount = useRef(items.length);
  const listRef = useEntryScroll<HTMLUListElement>('inbox.scroll.bookmarks', !loading && items.length > 0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [releasingId, setReleasingId] = useState<number | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async (before?: number) => {
    const id = ++requestId.current;
    if (before) setLoadingMore(true);
    else setLoading(true);
    setLoadError('');
    try {
      const page = await listBookmarks(before);
      if (id !== requestId.current) return;
      setItems((current) => (before ? [...current, ...page.items] : page.items));
      setHasNext(page.hasNext);
      setCursor(page.nextBeforeReactionId);
    } catch {
      if (id === requestId.current) setLoadError('북마크 목록을 불러오지 못했습니다.');
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [setItems, setHasNext, setCursor]);

  useEffect(() => {
    if (restoredCount.current > 0) {
      const id = ++requestId.current;
      void reloadPages<BookmarkItem, number>(async (before) => {
        const page = await listBookmarks(before);
        return { items: page.items, next: page.hasNext ? page.nextBeforeReactionId : null };
      }, restoredCount.current).then((loaded) => {
        if (id !== requestId.current) return;
        setItems(loaded.items);
        setHasNext(loaded.next !== null);
        setCursor(loaded.next);
      }, () => {
        if (id === requestId.current) setLoadError('북마크 목록을 불러오지 못했습니다.');
      });
    } else {
      void load();
    }
    return () => { requestId.current += 1; };
  }, [load, setItems, setHasNext, setCursor]);

  const release = async (item: BookmarkItem) => {
    setReleasingId(item.reactionId);
    setActionError('');
    try {
      await setReaction(item.targetType, item.targetId, 'BOOKMARK', false);
      setItems((current) => current.filter((entry) => entry.reactionId !== item.reactionId));
      showSuccess('북마크를 해제했습니다.');
    } catch {
      setActionError('북마크를 해제하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setReleasingId(null);
    }
  };

  const open = (item: BookmarkItem) => {
    if (!item.available) return;
    const target = resolveBookmarkTarget(item.targetType, item.targetId);
    navigate(target.pathname, { state: target.state });
  };

  return (
    <>
      {loadError ? (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => void load()}>다시 시도</Button>}>
          {loadError}
        </Alert>
      ) : null}
      {actionError ? <Alert severity="error">{actionError}</Alert> : null}
      <InboxPanel>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
            <CircularProgress size={24} aria-label="북마크 불러오는 중" />
          </Box>
        ) : items.length === 0 && !loadError ? (
          <InboxEmptyState>북마크한 문서가 없습니다.</InboxEmptyState>
        ) : (
          <List disablePadding ref={listRef}>
            {items.map((item) => (
              <InboxListItem
                key={item.reactionId}
                title={item.available ? item.title : UNAVAILABLE_TITLE}
                dateTime={item.createdAt}
                unread={false}
                category={targetIndicators[item.targetType]}
                action={(
                  <Tooltip title="북마크 해제">
                    <span>
                      <IconButton
                        aria-label={`북마크 해제: ${item.available ? item.title : UNAVAILABLE_TITLE}`}
                        size="small"
                        disabled={releasingId !== null}
                        onClick={() => void release(item)}
                      >
                        <BookmarkRemoveOutlined fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                )}
                onClick={() => open(item)}
              />
            ))}
          </List>
        )}
      </InboxPanel>
      {hasNext && !loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <Button variant="outlined" disabled={loadingMore || cursor === null} onClick={() => cursor !== null && void load(cursor)}>
            {loadingMore ? '불러오는 중...' : '더 보기'}
          </Button>
        </Box>
      ) : null}
    </>
  );
}
