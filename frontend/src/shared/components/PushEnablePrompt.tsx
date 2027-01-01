import { Alert, Button, Portal, Snackbar } from '@mui/material';
import { useEffect, useState } from 'react';
import { useNotification } from '../context/notification';
import { getStoredAuth } from '../services/authService';
import {
  enablePushOnCurrentDevice,
  getPushSubscriptionStatus,
} from '../services/pushSubscriptionService';
import { clearPushRestore, shouldRestorePush } from '../services/pushTenant';

const promptKey = (tenantCode: string, userId: string) => `s-erp:push-prompt:${tenantCode}:${userId}`;

/** 웹 푸시를 켤 수 있는데 꺼 둔 기기에 한 번 안내한다. */
export function PushEnablePrompt() {
  const { showSuccess } = useNotification();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const auth = getStoredAuth();
    if (!auth) return;
    const key = promptKey(auth.tenantCode, auth.userId);
    const restore = shouldRestorePush(auth.tenantCode, auth.userId);
    // 안내할 일도 되살릴 일도 없으면 서버에 묻지 않는다.
    if (!restore && window.localStorage.getItem(key)) return;
    let active = true;
    const check = async () => {
      const status = await getPushSubscriptionStatus();
      if (!active) return;
      // 이미 켠 사용자는 다음부터 확인하지 않는다. 나중에 끄는 것은 본인의 선택이다.
      if (status.state === 'enabled') window.localStorage.setItem(key, '1');
      if (status.state !== 'disabled' || !status.enabled) return;
      if (restore && Notification.permission === 'granted') {
        await enablePushOnCurrentDevice();
        clearPushRestore();
        return;
      }
      if (!window.localStorage.getItem(key)) setOpen(true);
    };
    // 상태를 확인할 수 없으면 안내하지 않는다. 내 정보 화면에서 켤 수 있다.
    void check().catch(() => undefined);
    return () => { active = false; };
  }, []);

  const close = () => {
    const auth = getStoredAuth();
    if (auth) window.localStorage.setItem(promptKey(auth.tenantCode, auth.userId), '1');
    setOpen(false);
  };

  const enable = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const result = await enablePushOnCurrentDevice();
      if (result.state === 'enabled') showSuccess('웹 푸시를 켰습니다.');
      close();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    // 상단바(AppBar) 안에 그리면 그 쌓임 순서(1100)에 갇혀 사이드바(1200) 밑에 깔린다.
    <Portal>
      <Snackbar open={open} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}>
        <Alert
          severity={failed ? 'error' : 'info'}
          sx={{ wordBreak: 'keep-all' }}
          action={(
            <>
              <Button color="inherit" size="small" disabled={busy} onClick={() => void enable()}>켜기</Button>
              <Button color="inherit" size="small" disabled={busy} onClick={close}>닫기</Button>
            </>
          )}
        >
          {failed
            ? '웹 푸시를 켜지 못했습니다. 내 정보에서 다시 시도해 주세요.'
            : '이 기기에서 알림을 받으려면 웹 푸시를 켜 주세요.'}
        </Alert>
      </Snackbar>
    </Portal>
  );
}
