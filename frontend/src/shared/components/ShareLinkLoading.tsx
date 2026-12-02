import { useTheme } from '@mui/material/styles';
import bootHtml from '../../../index.html?raw';

const bootDocument = new DOMParser().parseFromString(bootHtml, 'text/html');
const bootMarkup = bootDocument.getElementById('boot-splash')?.innerHTML ?? '';
const bootStyles = (bootDocument.querySelector('style')?.textContent ?? '')
  .replaceAll('html[data-boot-theme="dark"] #boot-splash', '.share-link-splash[data-boot-theme="dark"]')
  .replaceAll('#boot-splash', '.share-link-splash');

export function ShareLinkLoading() {
  const theme = useTheme();
  return (
    <>
      <style>{bootStyles}</style>
      <div className="share-link-splash" data-testid="share-link-loading"
        data-boot-theme={theme.palette.mode} role="status" aria-label="시스템 시동을 걸고 있습니다..."
        dangerouslySetInnerHTML={{ __html: bootMarkup }} />
    </>
  );
}
