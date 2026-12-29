import { Alert, Snackbar, type AlertColor } from '@mui/material';
import {
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { NotificationContext } from './notification';

type Toast = { key: number; severity: AlertColor; message: string };

const LIGHT_TOAST_COLORS: Record<AlertColor, { bgcolor: string; color: string }> = {
  success: { bgcolor: '#e8f5e9', color: '#1b5e20' },
  info: { bgcolor: '#e3f2fd', color: '#0d47a1' },
  warning: { bgcolor: '#fff3e0', color: '#8a3b00' },
  error: { bgcolor: '#fdecea', color: '#b71c1c' },
};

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
        <Alert
          severity={toast?.severity ?? 'success'}
          variant="filled"
          onClose={close}
          // 밝은 테마는 연한 배경 + 같은 계열의 진한 글자를 쓴다(아이콘·닫기 버튼 포함).
          // 어두운 테마의 성공 토스트는 MUI가 어두운 글자를 골라 잘 안 보이므로 흰색으로 지정한다.
          sx={(theme) => {
            const severity = toast?.severity ?? 'success';
            if (theme.palette.mode === 'light') return LIGHT_TOAST_COLORS[severity];
            return severity === 'success' ? { color: '#ffffff' } : {};
          }}
        >
          {toast?.message}
        </Alert>
      </Snackbar>
    </NotificationContext.Provider>
  );
}
