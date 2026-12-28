import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Stack,
  Typography,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import LoginFormField from '../../../shared/components/LoginFormField';
import { ProductWordmark } from './ProductWordmark';
import type {
  LoginFormField as LoginFieldType,
  LoginFormValues,
} from '../types/auth';

const BRAND_NAVY = '#0f172a';
const BRAND_PINK = '#db0060';
const BRAND_PINK_DARK = '#b0004d';

type LoginFormProps = {
  values: LoginFormValues;
  errors: Partial<Record<LoginFieldType, string>>;
  isSubmitting: boolean;
  submitMessage: string | null;
  submitStatus: 'error' | null;
  showPassword: boolean;
  submitDisabled: boolean;
  rememberLogin: boolean;
  onRememberLoginChange: (checked: boolean) => void;
  onChange: (field: LoginFieldType, value: string) => void;
  onTogglePassword: () => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => Promise<void>;
};

export function LoginForm({
  values,
  errors,
  isSubmitting,
  submitMessage,
  submitStatus,
  showPassword,
  submitDisabled,
  rememberLogin,
  onRememberLoginChange,
  onChange,
  onTogglePassword,
  onSubmit,
}: LoginFormProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  // 로고처럼 세로·위 획이 F를 이루고, 로그인 버튼이 마지막 획이 되어 E가 된다.
  const frameColor = isDark ? '#e2e8f0' : BRAND_NAVY;

  return (
    <Stack spacing={2} sx={{ width: '100%', maxWidth: 600, alignItems: 'center' }}>
      <Box
        component="form"
        onSubmit={onSubmit}
        noValidate
        sx={{
          width: '100%',
          display: 'grid',
          gridTemplateColumns: 'clamp(32px, 10vw, 112px) minmax(0, 1fr)',
          overflow: 'hidden',
          borderTopLeftRadius: 64,
          bgcolor: 'background.paper',
          boxShadow: isDark
            ? '0 18px 48px rgba(2, 6, 23, 0.34)'
            : '0 20px 52px rgba(15, 23, 42, 0.1)',
        }}
      >
        <Box
          sx={{
            gridColumn: '1 / 3',
            height: { xs: 96, sm: 112 },
            pl: 'clamp(52px, 16vw, 144px)',
            display: 'flex',
            alignItems: 'center',
            bgcolor: frameColor,
            color: isDark ? BRAND_NAVY : '#ffffff',
          }}
        >
          <Typography component="h1" sx={{ lineHeight: 1 }}>
            <ProductWordmark height={30} />
          </Typography>
        </Box>
        <Box sx={{ bgcolor: frameColor }} />
        <Box sx={{ minWidth: 0 }}>
          <Stack spacing={1} sx={{ px: { xs: 2.5, sm: 4 }, pt: 3.5, pb: 2 }}>
            <LoginFormField
              label="업체코드"
              value={values.tenantCode}
              error={errors.tenantCode}
              onChange={(value) => onChange('tenantCode', value)}
              autoComplete="organization"
              placeholder="예: A001"
            />

            <LoginFormField
              label="사용자 ID"
              value={values.userId}
              error={errors.userId}
              onChange={(value) => onChange('userId', value)}
              autoComplete="username"
              placeholder="사용자 ID를 입력하세요"
            />

            <LoginFormField
              label="비밀번호"
              type={showPassword ? 'text' : 'password'}
              value={values.password}
              error={errors.password}
              onChange={(value) => onChange('password', value)}
              autoComplete="current-password"
              placeholder="비밀번호를 입력하세요"
              endAdornment={
                <InputAdornment position="end">
                  <IconButton
                    aria-label="toggle password visibility"
                    onClick={onTogglePassword}
                    edge="end"
                    sx={{
                      color: 'text.secondary',
                    }}
                  >
                    {showPassword ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              }
            />

            <FormControlLabel
              control={
                <Checkbox
                  checked={rememberLogin}
                  onChange={(_, checked) => onRememberLoginChange(checked)}
                  disabled={isSubmitting}
                  sx={{ '&.Mui-checked': { color: BRAND_PINK } }}
                />
              }
              label="로그인 저장"
            />

            {submitMessage ? (
              <Alert severity={submitStatus === 'error' ? 'error' : 'success'}>
                {submitMessage}
              </Alert>
            ) : null}
          </Stack>
          <Box sx={{ pl: 2.5 }}>
            <Button
              type="submit"
              variant="contained"
              fullWidth
              disabled={submitDisabled}
              sx={{
                minHeight: { xs: 72, sm: 88 },
                borderRadius: 0,
                fontSize: 20,
                fontWeight: 700,
                color: '#ffffff',
                bgcolor: BRAND_PINK,
                '&:hover': { bgcolor: BRAND_PINK_DARK },
                '&.Mui-focusVisible': { outline: '3px solid #ffffff', outlineOffset: '-7px' },
              }}
            >
              {isSubmitting ? '로그인 중...' : '로그인'}
            </Button>
          </Box>
        </Box>
      </Box>

      {import.meta.env.DEV ? (
        <Box
          sx={{
            width: '100%',
            p: 1.25,
            borderRadius: 1,
            border: `1px solid ${alpha(theme.palette.divider, 0.55)}`,
            bgcolor: isDark
              ? alpha(theme.palette.background.default, 0.4)
              : alpha(theme.palette.background.default, 0.6),
          }}
        >
          <Typography
            variant="caption"
            sx={{
              display: 'block',
              color: 'text.secondary',
              fontWeight: 600,
              lineHeight: 1.5,
            }}
          >
            개발용 테스트 계정입니다.
          </Typography>
          <Typography
            variant="caption"
            sx={{
              display: 'block',
              color: 'text.secondary',
              lineHeight: 1.5,
              overflowWrap: 'anywhere',
            }}
          >
            (업체코드: T1358606250 / 아이디: admin / 비밀번호: f1soft@611)
          </Typography>
        </Box>
      ) : null}

      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        © F1soft Inc.
      </Typography>
    </Stack>
  );
}
