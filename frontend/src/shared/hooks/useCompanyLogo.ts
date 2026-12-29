import { useEffect, useState } from 'react';
import { apiGet } from '../services/apiClient';

const COMPANY_LOGO_CHANGED = 's-erp:company-logo-changed';

/** 회사정보에서 저장한 로고를 열려 있는 화면에 바로 알린다. */
export function notifyCompanyLogoChanged(logoImage: string) {
  window.dispatchEvent(new CustomEvent<string>(COMPANY_LOGO_CHANGED, { detail: logoImage }));
}

/** 로그인한 회사의 로고. 불러오는 중이면 null, 없거나 읽지 못하면 빈 문자열이다. */
export function useCompanyLogo(): string | null {
  const [logoImage, setLogoImage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const handleChange = (event: Event) => {
      active = false;
      setLogoImage((event as CustomEvent<string>).detail);
    };
    window.addEventListener(COMPANY_LOGO_CHANGED, handleChange);
    void (async () => {
      try {
        const result = await apiGet<{ item?: { logoImage?: string | null } }>('/api/v1/co/master/company/logo');
        if (active) setLogoImage(result.item?.logoImage ?? '');
      } catch {
        // 로고는 장식이라 실패해도 안내하지 않는다.
        if (active) setLogoImage('');
      }
    })();
    return () => {
      active = false;
      window.removeEventListener(COMPANY_LOGO_CHANGED, handleChange);
    };
  }, []);

  return logoImage;
}
