import { useEffect, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

/**
 * 주소의 쿼리 파라미터가 양의 정수 하나이면 상세를 열고, 연 뒤 파라미터를 주소에서 제거(replace)한다.
 */
export function useOpenDetailFromQuery(
  paramName: string,
  onOpen: (id: number) => void,
): void {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  const handledRef = useRef<string | null>(null);

  useEffect(() => {
    const detail = location.state?.shortLinkDetail;
    if (detail?.paramName === paramName && Number.isSafeInteger(detail.contentId) && detail.contentId > 0) {
      const key = `state:${paramName}:${detail.contentId}`;
      if (handledRef.current !== key) {
        handledRef.current = key;
        onOpenRef.current(detail.contentId);
      }
      navigate({ pathname: location.pathname, search: location.search, hash: location.hash }, { replace: true, state: null });
      return;
    }
    const values = searchParams.getAll(paramName);
    if (values.length === 0) {
      handledRef.current = null;
      return;
    }
    const handledKey = `${paramName}:${values.join(',')}`;
    if (handledRef.current === handledKey) return;
    handledRef.current = handledKey;
    if (values.length === 1 && /^[1-9]\d*$/.test(values[0])) {
      const id = Number(values[0]);
      if (Number.isSafeInteger(id)) onOpenRef.current(id);
    }
    const next = new URLSearchParams(searchParams);
    next.delete(paramName);
    const search = next.toString();
    navigate({ search: search ? `?${search}` : '' }, { replace: true });
  }, [paramName, searchParams, navigate, location]);
}
