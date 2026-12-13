import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { resolvePushNotificationPath } from '../shared/utils/notificationPath';
import { readShortLinkReturnAfterPasswordChange, resolveShortLinkReturnPath } from '../shared/utils/shortLinkPath';
import { getShortLinkScope } from '../shared/services/documentShareApi';
import { ApiResponseError } from '../shared/services/apiErrors';
import { ShareLinkLoading } from '../shared/components/ShareLinkLoading';
import { CenteredErrorState } from '../shared/components/CenteredErrorState';
import {
  isAuthenticated,
  isPasswordChangeRequired,
  subscribeAuthChange,
} from '../shared/services/authService';
import { PwaInstallPrompt } from '../shared/components/PwaInstallPrompt';
import { BootSplashReady } from '../shared/components/BootSplashReady';

const LoginPage = lazy(() => import('../pages/auth/LoginPage'));
const ForcePasswordChangePage = lazy(() => import('../pages/auth/ForcePasswordChangePage'));
const DashboardPage = lazy(() => import('../pages/dashboard/DashboardPage'));
const ProfileSettingsPage = lazy(() =>
  import('../pages/dashboard/ProfileSettingsPage'),
);
const SecuritySettingsPage = lazy(() =>
  import('../pages/dashboard/SecuritySettingsPage'),
);
const F1GridDocsPage = lazy(() =>
  import('../pages/f1-grid-docs/F1GridDocsPage').then((module) => ({
    default: module.F1GridDocsPage,
  })),
);
const ProductionOrderLayoutMockupPage = lazy(() =>
  import('../pages/_mockup/production-order-layouts/ProductionOrderLayoutMockupPage').then((module) => ({
    default: module.ProductionOrderLayoutMockupPage,
  })),
);
const SharedDocumentPage = lazy(() => import('../pages/share/SharedDocumentPage'));
const InternalShortLinkPage = lazy(() => import('../pages/share/InternalShortLinkPage'));
const NotFoundPage = lazy(() =>
  import('../pages/errors/NotFoundPage').then((module) => ({
    default: module.NotFoundPage,
  })),
);

function useAuthState() {
  return useSyncExternalStore(
    subscribeAuthChange,
    isAuthenticated,
    () => false,
  );
}

function usePasswordChangeRequired() {
  return useSyncExternalStore(
    subscribeAuthChange,
    isPasswordChangeRequired,
    () => false,
  );
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const isAuthed = useAuthState();
  const location = useLocation();

  return isAuthed
    ? <Navigate to={resolveShortLinkReturnPath(location.state?.shortLinkPath)
      ?? readShortLinkReturnAfterPasswordChange()
      ?? resolvePushNotificationPath(location.state?.pushNotificationId) ?? '/'} replace />
    : <>{children}</>;
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isAuthed = useAuthState();
  const passwordChangeRequired = usePasswordChangeRequired();
  const location = useLocation();
  const pushIds = new URLSearchParams(location.search).getAll('pushNotificationId');
  const pushNotificationId = location.pathname === '/groupware/notifications'
    && pushIds.length === 1 && /^\d+$/.test(pushIds[0])
    && resolvePushNotificationPath(Number(pushIds[0]))
    ? Number(pushIds[0]) : null;

  if (isAuthed && passwordChangeRequired) {
    // 임시 비밀번호 계정은 비밀번호를 바꾸기 전까지 다른 화면을 열 수 없다.
    return <ForcePasswordChangePage />;
  }

  return isAuthed ? <>{children}</>
    : <Navigate to="/login" state={{
      pushNotificationId,
      shortLinkPath: resolveShortLinkReturnPath(location.pathname),
    }} replace />;
}

function ShortLinkRoute() {
  const { token = '' } = useParams();
  const [scope, setScope] = useState<'INTERNAL' | 'EXTERNAL' | null | undefined>(undefined);
  const [loadError, setLoadError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setScope(undefined);
    setLoadError('');
    if (!resolveShortLinkReturnPath(`/s/${token}`)) {
      setScope(null);
      return () => { active = false; };
    }
    getShortLinkScope(token)
      .then((result) => { if (active) setScope(result.scope); })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(error instanceof ApiResponseError && error.status === 429
            ? '요청이 많습니다. 잠시 후 다시 시도해 주세요.'
            : '링크를 확인하지 못했습니다. 다시 시도해 주세요.');
        }
      });
    return () => { active = false; };
  }, [token, retry]);
  if (loadError) return <CenteredErrorState message={loadError} onRetry={() => setRetry((value) => value + 1)} />;
  if (scope === undefined) return <ShareLinkLoading />;
  if (scope === 'EXTERNAL') return <SharedDocumentPage />;
  if (scope === 'INTERNAL') return <ProtectedRoute><InternalShortLinkPage /></ProtectedRoute>;
  return <CenteredErrorState message="열 수 없는 링크입니다." />;
}

function AppRouter() {
  const isAuthed = useAuthState();
  const location = useLocation();

  return (
    <>
      <Suspense fallback={location.pathname.startsWith('/s/') || location.state?.shortLinkDetail ? <ShareLinkLoading /> : null}>
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/login"
            element={
              <PublicRoute>
                <LoginPage />
              </PublicRoute>
            }
          />
          <Route path="/s/:token" element={<ShortLinkRoute />} />
          <Route path="/f1-grid-docs" element={<F1GridDocsPage />} />
          <Route path="/mockup/production-order" element={<ProductionOrderLayoutMockupPage />} />
          <Route
            path="/dashboard/profile"
            element={
              <ProtectedRoute>
                <ProfileSettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/security"
            element={
              <ProtectedRoute>
                <SecuritySettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/*"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/search"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/groupware/*"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/sales/*"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/materials/*"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/stock/*"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/quality/*"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hr/*"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/co/*"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pr/*"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings/*"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        <BootSplashReady />
      </Suspense>
      <PwaInstallPrompt
        enabled={isAuthed && location.pathname === '/groupware/overview'}
      />
    </>
  );
}

export default AppRouter;
