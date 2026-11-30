import { Alert, Snackbar, type AlertColor } from '@mui/material';
import {
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { NotificationContext } from './notification';

type Toast = { key: number; severity: AlertColor; message: string };

const AUTO_HIDE_MS: Record<'success' | 'warning' | 'error', number> = {
  success: 4000,
  warning: 6000,
  error: 6000,
};

/**
 * 공통 토스트는 한 번에 하나만 표시한다. 새 토스트가 오면 이전 토스트를 바로 대체한다.
 * 성공·경고·오류가 같은 위치(우측 하단)에서 겹치지 않게 하기 위함이다.
 */
export function NotificationProvider({ children }: PropsWithChildren) {
  const [toast, setToast] = useState<Toast | null>(null);
  const nextKey = useRef(0);

  const value = useMemo(() => {
    const show = (severity: 'success' | 'warning' | 'error') => (message: string) => {
      nextKey.current += 1;
      setToast(message ? { key: nextKey.current, severity, message } : null);
    };
    return { showSuccess: show('success'), showWarning: show('warning'), showError: show('error') };
  }, []);

  const close = () => setToast(null);

  return (
    <NotificationContext.Provider value={value}>
      {children}
      {/* key가 바뀌면 새 Snackbar로 다시 시작해 자동 닫힘 시간도 새로 센다. */}
      <Snackbar
        key={toast?.key}
        open={Boolean(toast)}
        autoHideDuration={toast ? AUTO_HIDE_MS[toast.severity as keyof typeof AUTO_HIDE_MS] : null}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        // 바깥 클릭(clickaway)으로는 닫지 않는다. 새 토스트를 띄운 그 클릭이 바로 닫아 버리기 때문이다.
        onClose={(_event, reason) => { if (reason !== 'clickaway') close(); }}
      >
        <Alert severity={toast?.severity ?? 'success'} variant="filled" onClose={close}>
          {toast?.message}
        </Alert>
      </Snackbar>
    </NotificationContext.Provider>
  );
}
