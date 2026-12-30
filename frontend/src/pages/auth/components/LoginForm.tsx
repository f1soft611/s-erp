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
import { alpha, ThemeProvider } from '@mui/material/styles';
import LoginFormField from '../../../shared/components/LoginFormField';
import { createAppTheme } from '../../../theme/theme';
import { PlanKeyMark } from './PlanKeyMark';
import { ProductWordmark } from './ProductWordmark';
import type {
  LoginFormField as LoginFieldType,
  LoginFormValues,
} from '../types/auth';

const BRAND_PINK = '#db0060';
const BRAND_PINK_DARK = '#b0004d';
const BRAND_PINK_LIP = '#8f003f';
// 키 윗면은 다크 모드에서도 흰색이므로 안쪽 입력란은 항상 밝은 테마로 그린다.
const keyTopTheme = createAppTheme('light');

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

  const keyLip = isDark ? '#5b6f9a' : '#0f172a';

  // 로그인 창 전체가 F1 키 모양이고, 로그인 버튼도 눌리는 키다.
  return (
    <Stack spacing={2} sx={{ width: '100%', maxWidth: 440 }}>
      <ThemeProvider theme={keyTopTheme}>
        <Stack
          component="form"
          onSubmit={onSubmit}
          noValidate
          spacing={1}
          sx={{
            px: { xs: 2.5, sm: 4.5 },
            pt: 3.5,
            pb: 2.5,
            border: `3px solid ${keyLip}`,
            borderBottomWidth: 20,
            borderRadius: '32px',
            bgcolor: '#ffffff',
            color: 'text.primary',
            colorScheme: 'light',
          }}
        >
          <Stack direction="row" spacing={1.75} sx={{ alignItems: 'center', pb: 0.5 }}>
            <PlanKeyMark size={56} />
            <ProductWordmark height={28} />
          </Stack>
          <Typography component="h1" sx={{ pb: 0.5, fontSize: 26, fontWeight: 700, lineHeight: 1.4 }}>
            로그인
          </Typography>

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

          <Button
            type="submit"
            variant="contained"
            fullWidth
            disabled={submitDisabled}
            sx={{
              height: 60,
              borderRadius: '10px',
              borderBottom: `8px solid ${BRAND_PINK_LIP}`,
              fontSize: 17,
              fontWeight: 700,
              color: '#ffffff',
              bgcolor: BRAND_PINK,
              '&:hover': { bgcolor: BRAND_PINK_DARK },
              '&:active': { height: 54, mt: '14px !important', borderBottomWidth: 2 },
              '&.Mui-focusVisible': { outline: `3px solid ${BRAND_PINK}`, outlineOffset: '3px' },
              '&.Mui-disabled': { borderBottomColor: '#b8bfcc' },
            }}
          >
            {isSubmitting ? '로그인 중...' : '로그인'}
          </Button>
          <Typography variant="caption" sx={{ pt: 1, color: 'text.secondary' }}>
            © F1soft Inc.
          </Typography>
        </Stack>
      </ThemeProvider>

      {import.meta.env.DEV ? (
        <Box
          sx={{
            width: '100%',
            p: 1.25,
            borderRadius: 1,
            border: `1px solid ${alpha(theme.palette.divider, 0.55)}`,
            bgcolor: 'background.paper',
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
    </Stack>
  );
}
