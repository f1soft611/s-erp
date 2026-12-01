import { createRoot } from 'react-dom/client';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { DocumentShareMenuButton } from '../src/shared/components/document-share/DocumentShareMenuButton';
import { NotificationProvider } from '../src/shared/context/NotificationContext';
import { createAppTheme } from '../src/theme/theme';

// 실제 브라우저 확인용: 공유 메뉴 버튼만 띄운다. API는 브라우저 스크립트가 page.route로 대체한다.
createRoot(document.getElementById('root')!).render(
  <ThemeProvider theme={createAppTheme('light')}>
    <CssBaseline />
    <NotificationProvider>
      <div style={{ padding: 24 }}>
        <DocumentShareMenuButton
          docType="SALES_STATEMENT" docRefId={10} docTitle="거래명세서 TS-20261126-0001"
          buildOptions={() => ({ rules: {} })}
          defaultRecipient={{ name: '세상종합상사', email: 'buyer@example.com' }}
        />
      </div>
    </NotificationProvider>
  </ThemeProvider>,
);
