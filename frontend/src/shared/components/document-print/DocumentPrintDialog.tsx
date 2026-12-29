import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import PrintIcon from '@mui/icons-material/Print';
import { Alert, Box, Button } from '@mui/material';
import { apiGet } from '../../services/apiClient';
import { getStoredAuth } from '../../services/authService';
import { useCompanyLogo } from '../../hooks/useCompanyLogo';
import { CommonDialog } from '../CommonDialog';
import { formatPrintDateTime } from './formatPrintDate';
import { PrintSheet } from './PrintSheet';
import type { PrintDocument } from './types';
import './document-print.css';

/*
 * @page 는 선택자로 한정할 수 없어 CSS 파일에 두면 앱 전체 인쇄에 적용된다.
 * 창이 열린 동안에만 넣고, 닫으면 함께 사라지게 한다.
 */
const PAGE_RULE = '@page{size:A4;margin:12mm 12mm 16mm;@bottom-center{content:counter(page) " / " counter(pages);font-size:10px}}';

/** 출력자 이름. 불러오는 중이면 null, 이름을 구하지 못하면 로그인 아이디다. */
function usePrinterName() {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const userId = getStoredAuth()?.userId ?? '';
    Promise.resolve()
      .then(() => apiGet<{ name?: string | null } | undefined>('/api/v1/users/me/profile'))
      .then((profile) => profile?.name?.trim() || userId, () => userId)
      .then((value) => { if (active) setName(value); });
    return () => { active = false; };
  }, []);
  return name;
}

/** 공통 출력 미리보기. 인쇄와 PDF 저장은 브라우저 인쇄 창에서 고른다. */
export function DocumentPrintDialog({ data, onClose, pendingReason, error }: {
  data: PrintDocument;
  onClose: () => void;
  /** 아직 인쇄할 수 없는 이유. 있으면 인쇄를 막고 Ctrl+P 에도 문서 대신 이 문구가 나온다. */
  pendingReason?: string;
  error?: string;
}) {
  const [printedAt] = useState(() => formatPrintDateTime(new Date()));
  const printedBy = usePrinterName();
  const logoImage = useCompanyLogo();
  const waiting = pendingReason
    ?? (printedBy === null ? '출력자 정보를 불러오는 중입니다.' : undefined)
    ?? (logoImage === null ? '회사 로고를 불러오는 중입니다.' : undefined);

  useEffect(() => {
    document.body.classList.add('doc-printing');
    return () => document.body.classList.remove('doc-printing');
  }, []);

  const sheet = <PrintSheet data={data} printedBy={printedBy ?? ''} printedAt={printedAt} logoImage={logoImage ?? ''} />;
  return (
    <>
      <CommonDialog
        open
        title="출력 미리보기"
        onClose={onClose}
        size="lg"
        fullScreenOnMobile
        actions={<>
          <Button startIcon={<PrintIcon />} variant="contained" disabled={Boolean(waiting)} onClick={() => window.print()}>인쇄</Button>
          <Button onClick={onClose}>닫기</Button>
        </>}
      >
        {error ? <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert> : null}
        {waiting ? <Alert severity="info" role="status" sx={{ mb: 2 }}>{waiting}</Alert> : null}
        <Box sx={{ overflowX: 'auto', bgcolor: 'action.hover', p: 2 }}>
          <div className="doc-print-preview">{sheet}</div>
        </Box>
      </CommonDialog>
      {createPortal(
        <div className="doc-print-host">
          <style data-doc-print-page="">{PAGE_RULE}</style>
          {waiting ? <p>{waiting}</p> : sheet}
        </div>,
        document.body,
      )}
    </>
  );
}
