import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { useBlocker, useLocation } from 'react-router-dom';
import { Box } from '@mui/material';
import { UnsavedChangesConfirmDialog } from '../../../../shared/components/UnsavedChangesConfirmDialog';
import type { PermissionActionGroupDefinition } from '../../../../shared/components/PermissionGroup';
import { useNotification } from '../../../../shared/context/notification';
import { useCommonConfirmDialog } from '../../../../shared/hooks/useCommonConfirmDialog';
import { getWorkspaceUserId } from '../workspace/data/workspaceUser';
import { fetchCurrentMember } from '../workspace/services/workspace.service';
import type { WorkspaceMember } from '../workspace/types/workspace.types';
import { WorkspacePage } from '../workspace/WorkspacePage';
import { AppSettingsDialog } from './components/AppSettingsDialog';
import { SheetNav } from './components/SheetNav';
import { SheetView } from './components/SheetView';
import { fetchApps, saveApp } from './services/works.service';
import type { WorksAppSummary } from './types/works.types';

type Props = Omit<ComponentProps<typeof WorkspacePage>, 'sheets'>;

/** 업무 알림이 가리키는 표. 알림 클릭은 state, 주소 링크는 appId 를 쓴다. */
const targetApp = (search: string, state: unknown) => {
  const target = state as { worksTarget?: { appId?: unknown } } | null;
  return Number(target?.worksTarget?.appId ?? new URLSearchParams(search).get('appId')) || null;
};

/** 알림·공유 링크처럼 협업방의 글을 가리키는 이동인지. */
const pointsToRoom = (search: string, state: unknown) => {
  const target = state as { workspaceTarget?: unknown; shortLinkDetail?: unknown } | null;
  const params = new URLSearchParams(search);
  return Boolean(target?.workspaceTarget || target?.shortLinkDetail || params.get('roomId') || params.get('commentId'));
};

function LeaveGuard() {
  const blocker = useBlocker(true);
  return (
    <UnsavedChangesConfirmDialog
      open={blocker.state === 'blocked'}
      description="저장되지 않은 업무 표 내용이 있습니다. 이동하면 입력 내용이 사라집니다. 이동하시겠습니까?"
      cancelLabel="계속 작성"
      continueLabel="변경사항 버리고 이동"
      onCancel={() => {
        if (blocker.state === 'blocked') blocker.reset();
      }}
      onContinue={() => {
        if (blocker.state === 'blocked') blocker.proceed();
      }}
    />
  );
}

/** Works: 좌측 메뉴의 협업방 또는 업무 표를 골라 연다. */
export function WorksPage(props: Props) {
  const { selectedMenuPermissions } = props;
  const readDenied = selectedMenuPermissions != null && !selectedMenuPermissions.read;
  const [apps, setApps] = useState<WorksAppSummary[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  // 새로고침해도 보던 업무 표를 이어서 연다(협업방의 마지막 방 기억과 같이 사용자별 localStorage).
  const lastAppKey = useMemo(() => `works-last-app:${getWorkspaceUserId()}`, []);
  const location = useLocation();
  const [selectedAppId, setSelectedAppId] = useState<number | null>(() => {
    const target = targetApp(location.search, location.state);
    if (target) return target;
    // 알림·공유 링크로 들어오면 협업방이 먼저다.
    if (pointsToRoom(location.search, location.state)) return null;
    try {
      return Number(localStorage.getItem(lastAppKey)) || null;
    } catch {
      return null;
    }
  });
  const [dirty, setDirty] = useState(false);
  const [creating, setCreating] = useState(false);
  const [sheetActions, setSheetActions] = useState<PermissionActionGroupDefinition[]>([]);
  const [defaultMember, setDefaultMember] = useState<WorkspaceMember | null>(null);
  const { showSuccess } = useNotification();
  const { confirm, dialog } = useCommonConfirmDialog();

  const loadApps = useCallback(async () => {
    try {
      const items = await fetchApps();
      setApps(items);
      setListError(null);
      // 기억해 둔 표가 삭제됐거나 권한이 없어졌으면 협업방을 연다.
      setSelectedAppId((current) => (current === null || items.some((item) => item.appId === current) ? current : null));
    } catch (reason) {
      setListError(reason instanceof Error ? reason.message : '업무 표 목록을 조회하지 못했습니다.');
    }
  }, []);

  useEffect(() => {
    if (readDenied) return undefined;
    let active = true;
    void loadApps();
    fetchCurrentMember()
      .then((member) => {
        if (active) setDefaultMember(member);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [readDenied, loadApps]);

  const open = useCallback(
    (appId: number | null) => {
      setDirty(false);
      setSelectedAppId(appId);
      try {
        if (appId === null) localStorage.removeItem(lastAppKey);
        else localStorage.setItem(lastAppKey, String(appId));
      } catch {
        // 저장소를 쓸 수 없어도 선택 자체는 동작해야 한다.
      }
    },
    [lastAppKey],
  );

  const leave = async () =>
    !dirty ||
    confirm({
      title: '저장하지 않은 변경이 있습니다',
      description: '이동하면 변경한 내용이 사라집니다.',
      confirmLabel: '버리고 이동',
      cancelLabel: '계속 편집',
    });

  const select = async (appId: number) => {
    if (appId !== selectedAppId && (await leave())) open(appId);
  };

  const lastKey = useRef(location.key);
  useEffect(() => {
    if (lastKey.current === location.key) return;
    lastKey.current = location.key;
    const target = targetApp(location.search, location.state);
    if (target) {
      // 저장하지 않은 변경이 있으면 화면 이동 확인(LeaveGuard)을 거친 뒤에 여기로 온다.
      open(target);
      void loadApps();
    } else if (pointsToRoom(location.search, location.state)) open(null);
  }, [location, open, loadApps]);

  return (
    <>
      <WorkspacePage
        {...props}
        sheets={{
          currentName: apps.find((app) => app.appId === selectedAppId)?.name ?? null,
          listError,
          nav: (keyword, onPick) => (
            <SheetNav
              apps={apps.filter((app) => app.name.toLowerCase().includes(keyword))}
              selectedAppId={selectedAppId}
              error={listError}
              onSelect={(appId) => {
                onPick();
                void select(appId);
              }}
              onRetry={() => void loadApps()}
            />
          ),
          onCreate: () => void leave().then((ok) => {
            if (ok) setCreating(true);
          }),
          onLeave: async () => {
            if (!(await leave())) return false;
            open(null);
            return true;
          },
          actions: sheetActions,
          onRetry: () => void loadApps(),
          content: selectedAppId === null ? null : (
            <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, overflow: 'auto' }}>
              <SheetView
                key={selectedAppId}
                appId={selectedAppId}
                defaultMember={defaultMember}
                onDirtyChange={setDirty}
                onActionsChange={setSheetActions}
                onAppsChanged={(deletedAppId) => {
                  if (deletedAppId !== undefined) open(null);
                  void loadApps();
                }}
              />
            </Box>
          ),
        }}
      />
      <AppSettingsDialog
        open={creating}
        app={null}
        defaultMember={defaultMember}
        onClose={() => setCreating(false)}
        onSave={async (request) => {
          const saved = await saveApp(request);
          showSuccess('업무 표를 만들었습니다.');
          await loadApps();
          open(saved.appId);
        }}
      />
      {dirty ? <LeaveGuard /> : null}
      {dialog}
    </>
  );
}
