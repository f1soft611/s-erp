import { useState } from 'react';
import { Alert, Box, Button, MenuItem, Step, StepLabel, Stepper, TextField, Typography } from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { DB_SERVER_OPTIONS, EMPTY_ADMIN, EMPTY_COMPANY, formatBusinessNo, toDbName, toTenantCode } from '../data/tenantData';
import type { AdminForm, CompanyForm } from '../types/tenant.types';

const STEPS = ['회사 기본정보', '최초 관리자 계정', '확인 및 생성'];

const gridSx = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 } as const;

type Props = {
  existingCodes: string[];
  onClose: () => void;
};

export function TenantRegisterDialog({ existingCodes, onClose }: Props) {
  const [step, setStep] = useState(0);
  const [company, setCompany] = useState<CompanyForm>(EMPTY_COMPANY);
  const [admin, setAdmin] = useState<AdminForm>(EMPTY_ADMIN);
  const [dbServer, setDbServer] = useState('DEFAULT');
  const [error, setError] = useState('');

  const tenantCode = toTenantCode(company.businessNo);
  const dbName = toDbName(company.businessNo);

  const validate = (): string => {
    if (step === 0) {
      if (!tenantCode) return '사업자등록번호 10자리를 입력해 주세요.';
      if (existingCodes.includes(tenantCode)) return '이미 등록된 사업자번호입니다.';
      if (!company.companyName.trim()) return '회사명을 입력해 주세요.';
    }
    if (step === 1) {
      if (!admin.adminName.trim() || !admin.adminEmail.trim() || !admin.loginId.trim()) {
        return '관리자 이름, 이메일, 로그인 ID를 입력해 주세요.';
      }
    }
    return '';
  };

  const next = () => {
    const message = validate();
    setError(message);
    if (!message) setStep((current) => current + 1);
  };

  const previous = () => {
    setError('');
    setStep((current) => current - 1);
  };

  const companyField = (field: keyof CompanyForm, label: string, required = false) => (
    <TextField
      size="small"
      margin="none"
      label={label}
      required={required}
      value={company[field]}
      onChange={(event) => setCompany((current) => ({ ...current, [field]: event.target.value }))}
      sx={field === 'address' ? { gridColumn: '1 / -1' } : undefined}
    />
  );

  const adminField = (field: keyof AdminForm, label: string) => (
    <TextField
      size="small"
      margin="none"
      label={label}
      required
      value={admin[field]}
      onChange={(event) => setAdmin((current) => ({ ...current, [field]: event.target.value }))}
    />
  );

  return (
    <CommonDialog
      open
      onClose={onClose}
      title="테넌트 등록"
      size="sm"
      fullScreenOnMobile
      footerStart={<Button onClick={onClose}>취소</Button>}
      actions={(
        <>
          {step > 0 ? <Button variant="outlined" onClick={previous}>이전</Button> : null}
          {step < 2
            ? <Button variant="contained" onClick={next}>다음</Button>
            : <Button variant="contained" disabled>DB 생성</Button>}
        </>
      )}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Stepper activeStep={step} alternativeLabel>
          {STEPS.map((label) => <Step key={label}><StepLabel>{label}</StepLabel></Step>)}
        </Stepper>
        {error ? <Alert severity="error">{error}</Alert> : null}
        {step === 0 ? (
          <>
            <Box sx={gridSx}>
              <TextField
                size="small"
      margin="none"
                label="사업자등록번호"
                required
                value={company.businessNo}
                onChange={(event) => setCompany((current) => ({ ...current, businessNo: formatBusinessNo(event.target.value) }))}
                slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              />
              <TextField size="small" margin="none" label="테넌트코드 (자동 입력)" value={tenantCode} disabled />
              {companyField('companyName', '회사명', true)}
              {companyField('presidentName', '대표자명')}
              {companyField('corporateNo', '법인등록번호')}
              {companyField('businessType', '업태')}
              {companyField('businessCategory', '종목')}
              {companyField('postCode', '우편번호')}
              {companyField('address', '주소')}
              {companyField('telephoneNo', '전화번호')}
              {companyField('facsimileNo', '팩스번호')}
            </Box>
            <Alert severity="info">입력한 정보는 새 DB의 회사정보에 저장됩니다. 로고와 직인은 생성 후 회사정보 화면에서 등록합니다.</Alert>
          </>
        ) : null}
        {step === 1 ? (
          <Box sx={gridSx}>
            {adminField('adminName', '이름')}
            {adminField('adminEmail', '이메일')}
            {adminField('loginId', '로그인 ID')}
            <TextField size="small" margin="none" label="임시 비밀번호" value="생성 완료 후 한 번만 표시" disabled />
          </Box>
        ) : null}
        {step === 2 ? (
          <>
            <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 2, rowGap: 0.75, m: 0, '& dt': { color: 'text.secondary' }, '& dd': { m: 0, overflowWrap: 'anywhere' } }}>
              <dt>테넌트코드</dt><dd>{tenantCode}</dd>
              <dt>회사명</dt><dd>{company.companyName}</dd>
              <dt>최초 관리자</dt><dd>{`${admin.adminName} (${admin.loginId})`}</dd>
              <dt>DB명</dt><dd>{dbName}</dd>
            </Box>
            <TextField select size="small" margin="none" label="DB 서버" value={dbServer} onChange={(event) => setDbServer(event.target.value)}>
              {DB_SERVER_OPTIONS.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
            </TextField>
            <Alert severity="info">
              <Typography variant="body2">함께 만들어지는 기초 데이터: 테넌트 정보, 모듈/메뉴, 공통코드, 시스템 권한(메뉴 권한 포함), 시스템 정책, 최초 관리자 계정. 업무 데이터는 복사하지 않습니다.</Typography>
            </Alert>
          </>
        ) : null}
      </Box>
    </CommonDialog>
  );
}
