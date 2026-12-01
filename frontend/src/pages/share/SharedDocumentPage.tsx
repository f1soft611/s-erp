import PrintIcon from '@mui/icons-material/Print';
import { Alert, Box, Button, Paper, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { AppLoadingSpinner } from '../../shared/components/AppLoadingSpinner';
import { getDocumentShare } from '../../shared/components/document-share/documentShareRegistry';
import type { SharedMeta } from '../../shared/components/document-share/types';
import { ApiResponseError } from '../../shared/services/apiErrors';
import { getSharedMeta, logSharedPrint, verifySharedCode } from '../../shared/services/documentShareApi';
import './registerShareDocuments';

const UNAVAILABLE = '열 수 없는 링크입니다. 링크가 만료되었거나 취소되었을 수 있습니다.';
const SHARE_ERRORS: Record<string, string> = {
  EXPIRED: '공유 링크가 만료되었습니다. 공유한 사람에게 새 링크를 요청해 주세요.',
  CANCELED: '공유가 취소되었습니다. 공유한 사람에게 새 링크를 요청해 주세요.',
  LOCKED: '접근 코드 입력이 잠겼습니다. 잠시 후 다시 시도해 주세요.',
  CODE_INVALID: '접근 코드가 올바르지 않습니다.',
  UNAVAILABLE,
};

function errorMessageOf(cause: unknown): string {
  if (cause instanceof ApiResponseError && cause.code && Object.hasOwn(SHARE_ERRORS, cause.code)) {
    return SHARE_ERRORS[cause.code];
  }
  if (cause instanceof ApiResponseError && cause.status === 429) {
    return '요청이 많습니다. 잠시 후 다시 시도해 주세요.';
  }
  if (cause instanceof ApiResponseError && cause.status === 403) {
    return UNAVAILABLE;
  }
  return cause instanceof Error ? cause.message : '문서를 불러오지 못했습니다.';
}

/** 로그인 없이 링크와 코드로 공유 문서를 보고 인쇄하는 공개 화면 */
export default function SharedDocumentPage() {
  const { token = '' } = useParams();
  const [meta, setMeta] = useState<SharedMeta | null>(null);
  const [loadError, setLoadError] = useState('');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [payload, setPayload] = useState<unknown>(undefined);
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    document.head.appendChild(robots);
    return () => robots.remove();
  }, []);

  useEffect(() => {
    let active = true;
    setMeta(null);
    setLoadError('');
    getSharedMeta(token)
      .then((value) => { if (active) setMeta(value); })
      .catch((cause) => { if (active) setLoadError(errorMessageOf(cause)); });
    return () => { active = false; };
  }, [token]);

  const entry = meta?.docType ? getDocumentShare(meta.docType) : undefined;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (verifying || !code.trim()) return;
    setVerifying(true);
    setCodeError('');
    try {
      if (!entry) {
        setCodeError('표시할 수 없는 문서 종류입니다.');
        return;
      }
      const result = await verifySharedCode(token, code.trim());
      setPayload(result.payload);
      setOpened(true);
    } catch (cause) {
      setCodeError(errorMessageOf(cause));
    } finally {
      setVerifying(false);
    }
  };

  const print = () => {
    const bodyClass = entry?.printBodyClass;
    const added = Boolean(bodyClass) && !document.body.classList.contains(bodyClass as string);
    if (added) document.body.classList.add(bodyClass as string);
    try {
      window.print();
    } finally {
      if (added) document.body.classList.remove(bodyClass as string);
    }
    void logSharedPrint(token).catch(() => undefined);
  };

  const Renderer = entry?.Renderer;
  return (
    <Box sx={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', bgcolor: 'background.default', px: 2, py: 3 }}>
      <Box sx={{ maxWidth: opened ? 'none' : 420, mx: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
        {loadError ? <Alert severity="error">{loadError}</Alert> : null}
        {!meta && !loadError ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><AppLoadingSpinner /></Box> : null}
        {meta && !meta.available ? <Alert severity="warning">{meta.status === 'EXPIRED' || meta.status === 'CANCELED' ? SHARE_ERRORS[meta.status] : UNAVAILABLE}</Alert> : null}
        {meta?.available && !opened ? (
          <Paper component="form" onSubmit={submit} variant="outlined" sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="h6" component="h1">{meta.docTitle || '공유 문서'}</Typography>
            <Typography variant="body2" color="text.secondary">전달받은 접근 코드를 입력하면 문서를 확인하고 인쇄할 수 있습니다.</Typography>
            {codeError ? <Alert severity="error">{codeError}</Alert> : null}
            <TextField label="접근 코드" size="small" value={code} onChange={(e) => setCode(e.target.value)}
              autoComplete="off" autoFocus fullWidth slotProps={{ htmlInput: { maxLength: 16 } }} />
            <Button type="submit" variant="contained" disabled={verifying || !code.trim()}>확인</Button>
          </Paper>
        ) : null}
        {opened && Renderer ? (
          <>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }} className="share-page-actions">
              <Button startIcon={<PrintIcon />} variant="contained" onClick={print}>인쇄</Button>
            </Box>
            <Box sx={{ overflowX: 'auto', bgcolor: 'grey.200', p: 2 }}>
              <Renderer payload={payload as never} />
            </Box>
          </>
        ) : null}
      </Box>
    </Box>
  );
}
