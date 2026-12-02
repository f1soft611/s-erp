import { useEffect, useState } from 'react';
import {
  fetchGridDecimalPolicy,
  subscribeGridDecimalPolicy,
  type GridDecimalModuleRule,
} from '../../../../../shared/services/gridDecimalPolicy.service';

/**
 * 품목 소수점 정책의 모듈 코드. 서버가 품목 저장을 검증하는 모듈(`DecimalPolicy.forModule("COMMON")`)과 같다.
 * 기준정보 화면의 모듈 ID(`co`)와 정책 모듈 코드가 달라서 화면 컨텍스트 대신 이 코드로 정책을 직접 가져온다.
 */
export const MATERIAL_DECIMAL_MODULE = 'COMMON';

/** 품목 저장 검증과 같은 소수점 정책 규칙. 불러오기 전이나 정책이 없으면 undefined. */
export function useMaterialDecimalRule(): GridDecimalModuleRule | undefined {
  const [rule, setRule] = useState<GridDecimalModuleRule>();

  useEffect(() => {
    let active = true;
    let requestId = 0;
    const refresh = () => {
      const current = ++requestId;
      void fetchGridDecimalPolicy().then((policy) => {
        if (active && current === requestId) setRule(policy[MATERIAL_DECIMAL_MODULE]);
      });
    };
    const unsubscribe = subscribeGridDecimalPolicy(refresh);
    refresh();
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return rule;
}
