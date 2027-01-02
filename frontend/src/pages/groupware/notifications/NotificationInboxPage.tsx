import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import CampaignOutlined from '@mui/icons-material/CampaignOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import EventOutlined from '@mui/icons-material/EventOutlined';
import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import MailOutlineOutlined from '@mui/icons-material/MailOutlineOutlined';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  List,
  MenuItem,
  Select,
  Tab,
  Tabs,
  Tooltip,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useEntryScroll, useEntryState } from '../../../shared/hooks/useEntryState';
import { reloadPages } from '../../../shared/utils/reloadPages';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useNotification } from '../../../shared/context/notification';
import { CommonDialog } from '../../../shared/components/CommonDialog';
import { PageLoadBoundary } from '../../../shared/components/PageLoadBoundary';
import { useInitialLoadState } from '../../../shared/hooks/useInitialLoadState';
import { useRealtimeRefresh } from '../../../shared/hooks/useRealtimeRefresh';
import {
  archiveNotification,
  archiveReadNotifications,
  listNotifications,
  markNotificationRead,
} from '../../../shared/services/notificationService';
import type {
  NotificationEventType,
  NotificationItem,
  NotificationTypeQuery,
} from '../../../shared/types/notification.types';
import { resolveNotificationTarget } from '../../../shared/utils/notificationPath';
import { NotificationBookmarksPanel } from './NotificationBookmarksPanel';
import { NotificationMyActivityPanel } from './NotificationMyActivityPanel';
import {
  InboxEmptyState,
  InboxFilterToggle,
  InboxListItem,
  InboxPageShell,
  InboxPanel,
} from '../shared/components/InboxPageLayout';

type InboxTab = 'alerts' | 'activity' | 'bookmarks';
type NotificationFilter = 'ALL' | 'UNREAD';
type NotificationTypeFilter = 'ALL' | NotificationTypeQuery;

const notificationTypeIndicators: Record<NotificationEventType, { label: string; icon: ReactNode }> = {
  APPROVAL_COMMENT_MENTION: {
    label: '문서 멘션',
    icon: <DescriptionOutlined fontSize="small" />,
  },
  WORKSPACE_COMMENT_MENTION: {
    label: 'Works 멘션',
    icon: <DescriptionOutlined fontSize="small" />,
  },
  SALES_COMMENT_MENTION: {
    label: '영업 멘션',
    icon: <DescriptionOutlined fontSize="small" />,
  },
  APPROVAL_WORKFLOW: {
    label: '전자결재',
    icon: <DescriptionOutlined fontSize="small" />,
  },
  SCHEDULE_SHARED: {
    label: '일정 공유',
    icon: <EventOutlined fontSize="small" />,
  },
  WORKS_ROW_CHANGED: {
    label: 'Works 업무',
    icon: <DescriptionOutlined fontSize="small" />,
  },
  WORKSPACE_POST_CHANGED: {
    label: 'Works 방',
    icon: <DescriptionOutlined fontSize="small" />,
  },
  TODO_REMINDER: {
    label: '할 일 알림',
    icon: <NotificationsNoneRounded fontSize="small" />,
  },
  NOTICE_POSTED: {
    label: '공지사항',
    icon: <CampaignOutlined fontSize="small" />,
  },
  DIRECT_MESSAGE_RECEIVED: {
    label: '새 쪽지',
    icon: <MailOutlineOutlined fontSize="small" />,
  },
};

// 업무 표 알림(WORKS_ROW_CHANGED)은 더 생기지 않아 필터에 두지 않는다. 남은 것은 '전체 유형'에 보인다.
const typeFilterOptions: { value: NotificationTypeFilter; label: string }[] = [
  { value: 'ALL', label: '전체 유형' },
  { value: 'MENTION', label: '멘션' },
  { value: 'NOTICE_POSTED', label: '공지사항' },
  { value: 'APPROVAL_WORKFLOW', label: '전자결재' },
  { value: 'SCHEDULE_SHARED', label: '일정 공유' },
  { value: 'WORKSPACE_POST_CHANGED', label: 'Works' },
  { value: 'TODO_REMINDER', label: '할 일' },
  { value: 'DIRECT_MESSAGE_RECEIVED', label: '쪽지' },
];

// 영업 댓글 멘션 유형 값은 모든 업무 문서가 함께 쓴다(DB 제약).
function indicatorOf(item: NotificationItem) {
  const indicator = notificationTypeIndicators[item.eventType];
  return item.eventType === 'SALES_COMMENT_MENTION' && item.targetType && !item.targetType.startsWith('SALES_')
    ? { ...indicator, label: '문서 멘션' }
    : indicator;
}

export function NotificationInboxPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { showError, showSuccess } = useNotification();
  const theme = useTheme();
  // 좁은 화면은 유형 버튼이 가로로 넘쳐 드롭다운으로 고른다.
  const isNarrow = useMediaQuery(theme.breakpoints.down('sm'));
  // 뒤로 가기로 돌아오면 탭·필터·불러온 목록을 되살린다.
  const [tab, setTab] = useEntryState<InboxTab>('inbox.tab', 'alerts');
  const [filter, setFilter] = useEntryState<NotificationFilter>('inbox.filter', 'ALL');
  const [typeFilter, setTypeFilter] = useEntryState<NotificationTypeFilter>('inbox.typeFilter', 'ALL');
  const [items, setItems] = useEntryState<NotificationItem[]>('inbox.items', []);
  const [cursor, setCursor] = useEntryState<number | null>('inbox.cursor', null);
  const [hasNext, setHasNext] = useEntryState('inbox.hasNext', false);
  const [loading, setLoading] = useState(items.length === 0);
  // 되살린 목록의 조건. 이 조건으로 처음 들어온 때는 목록을 비우지 않고 뒤에서 다시 읽는다.
  const restoredFor = useRef(items.length > 0 ? `${filter}|${typeFilter}` : null);
  const listRef = useEntryScroll<HTMLUListElement>('inbox.scroll.alerts', !loading && items.length > 0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const { start, succeed, fail, ...initialLoad } = useInitialLoadState({ networkOnly: true });
  const [archivingId, setArchivingId] = useState<number | null>(null);
  const [archivingRead, setArchivingRead] = useState(false);
  const [confirmArchiveRead, setConfirmArchiveRead] = useState(false);
  const filters = useRef({ filter, typeFilter });
  const requestId = useRef(0);
  const loadedCount = useRef(20);
  const processedPushQuery = useRef<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const pushIds = params.getAll('pushNotificationId');
    if (pushIds.length === 0) {
      processedPushQuery.current = null;
      return;
    }
    if (processedPushQuery.current === location.search) return;
    processedPushQuery.current = location.search;

    const consumePushQuery = () => {
      const nextParams = new URLSearchParams(location.search);
      nextParams.delete('pushNotificationId');
      const query = nextParams.toString();
      navigate({
        pathname: location.pathname,
        search: query ? `?${query}` : '',
        hash: '',
      }, { replace: true });
    };

    if (pushIds.length !== 1 || !/^\d+$/.test(pushIds[0])) {
      consumePushQuery();
      return;
    }
    const notificationId = Number(pushIds[0]);
    if (!Number.isSafeInteger(notificationId) || notificationId <= 0) {
      consumePushQuery();
      return;
    }

    let active = true;
    markNotificationRead(notificationId)
      .then((item) => {
        if (!active) return;
        const target = resolveNotificationTarget(item);
        if (target) navigate(target.pathname, { replace: true, state: target.state });
        else consumePushQuery();
      })
      .catch(() => {
        if (active) consumePushQuery();
      });
    return () => { active = false; };
  }, [location.pathname, location.search, navigate]);

  useLayoutEffect(() => {
    filters.current = { filter, typeFilter };
    loadedCount.current = Math.max(20, items.length);
  }, [filter, typeFilter, items.length]);

  const load = useCallback(async (beforeNotificationId?: number, append = false) => {
    const activeRequestId = ++requestId.current;
    const currentFilters = filters.current;
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError('');
    if (!append) start();
    try {
      const page = await listNotifications({
        limit: 20,
        beforeNotificationId,
        unreadOnly: currentFilters.filter === 'UNREAD',
        eventType: currentFilters.typeFilter === 'ALL' ? undefined : currentFilters.typeFilter,
      });
      if (activeRequestId !== requestId.current) return;
      setItems((current) => append ? [...current, ...page.resultList] : page.resultList);
      setHasNext(page.hasNext);
      setCursor(page.nextBeforeNotificationId);
      if (!append) succeed();
    } catch (cause) {
      if (activeRequestId === requestId.current) {
        if (!append) fail(cause);
        setError('알림함을 불러오지 못했습니다.');
      }
    } finally {
      if (activeRequestId === requestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [start, succeed, fail, setItems, setHasNext, setCursor]);

  const refreshLoaded = useCallback(async () => {
    const activeRequestId = ++requestId.current;
    const currentFilters = filters.current;
    const targetCount = loadedCount.current;
    try {
      const loaded = await reloadPages<NotificationItem, number>(async (beforeNotificationId) => {
        const page = await listNotifications({
          limit: 20, beforeNotificationId,
          unreadOnly: currentFilters.filter === 'UNREAD',
          eventType: currentFilters.typeFilter === 'ALL' ? undefined : currentFilters.typeFilter,
        });
        return { items: page.resultList, next: page.hasNext ? page.nextBeforeNotificationId : null };
      }, targetCount);
      if (activeRequestId !== requestId.current) return;
      setItems(loaded.items);
      setHasNext(loaded.next !== null);
      setCursor(loaded.next);
      setError('');
    } finally {
      if (activeRequestId === requestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [setItems, setHasNext, setCursor]);

  useEffect(() => {
    if (restoredFor.current === `${filter}|${typeFilter}`) {
      // 실패해도 되살린 목록은 그대로 두고 상단에 알린다.
      void refreshLoaded().catch(() => setError('알림함을 불러오지 못했습니다.'));
    } else {
      restoredFor.current = null;
      setItems([]);
      setCursor(null);
      void load();
    }
    return () => {
      requestId.current += 1;
    };
  }, [filter, typeFilter, load, refreshLoaded, setItems, setCursor]);

  useRealtimeRefresh('NOTIFICATION', refreshLoaded);

  const selectItem = async (item: NotificationItem) => {
    if (item.readAt === null) {
      try {
        const updated = await markNotificationRead(item.notificationId);
        requestId.current += 1;
        setLoading(false);
        setLoadingMore(false);
        setItems((current) => current.map((entry) =>
          entry.notificationId === item.notificationId ? updated : entry));
      } catch {
        showError('알림을 읽음 처리하지 못했습니다.');
      }
    }
    const target = resolveNotificationTarget(item);
    if (target === null) {
      showError('알림 원본 정보를 확인할 수 없습니다.');
      return;
    }
    navigate(target.pathname, { state: target.state });
  };

  const hideItem = async (item: NotificationItem) => {
    setArchivingId(item.notificationId);
    try {
      await archiveNotification(item.notificationId);
      requestId.current += 1;
      setLoading(false);
      setLoadingMore(false);
      setItems((current) => current.filter((entry) => entry.notificationId !== item.notificationId));
      showSuccess('알림을 목록에서 숨겼습니다.');
    } catch {
      showError('알림을 숨기지 못했습니다.');
    } finally {
      setArchivingId(null);
    }
  };

  const hideReadNotifications = async () => {
    setArchivingRead(true);
    try {
      const { archivedCount } = await archiveReadNotifications(
        typeFilter === 'ALL' ? undefined : typeFilter,
      );
      setConfirmArchiveRead(false);
      showSuccess(`${archivedCount}건의 읽은 알림을 정리했습니다.`);
      await load();
    } catch {
      showError('읽은 알림을 정리하지 못했습니다.');
    } finally {
      setArchivingRead(false);
    }
  };

  return (
    <InboxPageShell
      title="알림함"
      description="      전자결재, 업무 멘션, 일정 공유와 쪽지 알림을 확인하고 정리하며, 내 활동과 북마크한 문서를 모아 봅니다."
      toolbar={
        <>
        <Tabs
          value={tab}
          onChange={(_event, next: InboxTab) => setTab(next)}
          aria-label="알림함 구분"
          variant="scrollable"
          allowScrollButtonsMobile
          sx={{ minHeight: 40, mb: tab === 'alerts' ? 1 : 0 }}
        >
          <Tab value="alerts" label="알림" sx={{ minHeight: 40 }} />
          <Tab value="activity" label="내 활동" sx={{ minHeight: 40 }} />
          <Tab value="bookmarks" label="북마크" sx={{ minHeight: 40 }} />
        </Tabs>
        {tab === 'alerts' ? (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <InboxFilterToggle
              value={filter}
              ariaLabel="알림 필터"
              options={[{ value: 'ALL', label: '전체' }, { value: 'UNREAD', label: '읽지 않음' }]}
              onChange={setFilter}
            />
            {isNarrow ? (
              <Select
                size="small"
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value as NotificationTypeFilter)}
                SelectDisplayProps={{ 'aria-label': '알림 구분' }}
                sx={{ minWidth: 140 }}
              >
                {typeFilterOptions.map((option) => (
                  <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
                ))}
              </Select>
            ) : (
              <InboxFilterToggle
                value={typeFilter}
                ariaLabel="알림 구분"
                options={typeFilterOptions}
                onChange={setTypeFilter}
              />
            )}
          </Box>
          <Button
            variant="outlined"
            size="small"
            disabled={filter === 'UNREAD' || archivingRead || archivingId !== null}
            onClick={() => setConfirmArchiveRead(true)}
          >
            읽은 알림 정리
          </Button>
        </Box>
        ) : null}
        </>
      }
    >
      {tab === 'bookmarks' ? <NotificationBookmarksPanel /> : tab === 'activity' ? <NotificationMyActivityPanel /> : (
      <PageLoadBoundary {...initialLoad} label="알림함" onRetry={() => void load()}>
      {error ? (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => void load()}>다시 시도</Button>}>
          {error}
        </Alert>
      ) : null}

      <InboxPanel>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
            <CircularProgress size={24} aria-label="알림함 불러오는 중" />
          </Box>
        ) : items.length === 0 && !error ? (
          <InboxEmptyState>
            {filter === 'UNREAD' ? '읽지 않은 알림이 없습니다.' : '알림이 없습니다.'}
          </InboxEmptyState>
        ) : (
          <List disablePadding ref={listRef}>
            {items.map((item) => (
              <InboxListItem
                key={item.notificationId}
                title={item.title}
                summary={item.summary}
                dateTime={item.createdAt}
                unread={item.readAt === null}
                category={indicatorOf(item)}
                action={(
                  <Tooltip title="목록에서 숨기기">
                    <span>
                      <IconButton
                        aria-label={`알림 숨기기: ${item.title}`}
                        size="small"
                        disabled={archivingId !== null || archivingRead}
                        onClick={() => void hideItem(item)}
                      >
                        <ArchiveOutlined fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                )}
                onClick={() => void selectItem(item)}
              />
            ))}
          </List>
        )}
      </InboxPanel>

      {hasNext && !loading && (
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <Button
            variant="outlined"
            disabled={loadingMore || cursor === null}
            onClick={() => cursor !== null && void load(cursor, true)}
          >
            {loadingMore ? '불러오는 중...' : '더 보기'}
          </Button>
        </Box>
      )}
      </PageLoadBoundary>
      )}
      <CommonDialog
        open={confirmArchiveRead}
        onClose={() => !archivingRead && setConfirmArchiveRead(false)}
        title="읽은 알림 정리"
        description="현재 선택한 알림 구분의 읽은 알림을 숨깁니다. 원본 업무 기록은 삭제되지 않습니다."
        size="xs"
        actions={
          <>
            <Button
              onClick={() => setConfirmArchiveRead(false)}
              disabled={archivingRead}
            >
              취소
            </Button>
            <Button
              onClick={() => void hideReadNotifications()}
              disabled={archivingRead}
              variant="contained"
            >
              {archivingRead ? '정리 중...' : '정리'}
            </Button>
          </>
        }
      >
        {null}
      </CommonDialog>
    </InboxPageShell>
  );
}
