import { Alert } from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import { resolvePushNotificationPath } from '../../shared/utils/notificationPath';
import { readShortLinkReturnAfterPasswordChange, resolveShortLinkReturnPath } from '../../shared/utils/shortLinkPath';
import AuthLayout from '../../shared/components/layout/AuthLayout';
import {
  readSessionNotice,
  readSessionNoticeSeverity,
  setSessionNotice,
} from '../../shared/services/authService';
import { useLoginForm } from './hooks/useLoginForm';
import { LoginForm } from './components/LoginForm';
import { PlanBackdrop } from './components/PlanBackdrop';

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const sessionNotice = readSessionNotice();
  const sessionNoticeSeverity = readSessionNoticeSeverity();
  const {
    values,
    errors,
    isSubmitting,
    submitMessage,
    submitStatus,
    showPassword,
    submitDisabled,
    rememberLogin,
    handleRememberLoginChange,
    setShowPassword,
    handleChange,
    handleSubmit,
  } = useLoginForm();

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    const result = await handleSubmit(event);
    if (result?.ok) {
      setSessionNotice(null);
      navigate(resolveShortLinkReturnPath(location.state?.shortLinkPath)
        ?? readShortLinkReturnAfterPasswordChange()
        ?? resolvePushNotificationPath(location.state?.pushNotificationId) ?? '/', { replace: true });
    }
  };

  return (
    <AuthLayout backdrop={<PlanBackdrop />}>
      {sessionNotice ? (
        <Alert severity={sessionNoticeSeverity} sx={{ width: '100%', maxWidth: 440, mb: 2 }}>
          {sessionNotice}
        </Alert>
      ) : null}
      <LoginForm
        values={values}
        errors={errors}
        isSubmitting={isSubmitting}
        submitMessage={submitMessage}
        submitStatus={submitStatus}
        showPassword={showPassword}
        submitDisabled={submitDisabled}
        rememberLogin={rememberLogin}
        onRememberLoginChange={handleRememberLoginChange}
        onChange={handleChange}
        onTogglePassword={() => setShowPassword((current) => !current)}
        onSubmit={onSubmit}
      />
    </AuthLayout>
  );
}

export default LoginPage;
