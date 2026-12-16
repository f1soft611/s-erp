import { useEffect, useState } from 'react';
import { resolveGridDecimalModuleCode } from '../../grid-decimal-policy/gridDecimalModuleCode';
import {
  fetchGridDecimalPolicy,
  subscribeGridDecimalPolicy,
  type GridDecimalModuleRule,
  type GridDecimalRule,
} from '../../services/gridDecimalPolicy.service';
import { DEFAULT_STOCK_DECIMAL_RULE } from './stockDecimal';

/** 재고관리 모듈의 정책 코드(GRID_DECIMAL_STOCK). 재고 화면(모듈 id 'stock')과 같은 변환을 쓴다. */
const STOCK_MODULE_CODE = resolveGridDecimalModuleCode('stock') ?? 'STOCK';

/** 모듈 규칙에서 수량(number) 규칙을 꺼낸다. 재고 수량 컬럼은 number만 쓴다. */
function quantityRule(rule: GridDecimalModuleRule | undefined): GridDecimalRule {
  if (!rule) return DEFAULT_STOCK_DECIMAL_RULE;
  return 'places' in rule ? rule : rule.number;
}

/**
 * 재고관리 소수점 정책(GRID_DECIMAL_STOCK)의 수량 규칙. 다른 업무 화면(예: 영업 출하) 안에서도
 * 재고 연계 수량(가용·LOT 배정)만은 이 규칙으로 표시·입력한다. 재고 화면이 쓰는 정책 조회(캐시·변경 구독)를 그대로 쓰며,
 * 정책을 아직 못 얻었거나 없으면 기본값(최대 6자리, HALF_UP, 소수가 있을 때만 표시)을 돌려준다.
 */
export function useStockDecimalRule(): GridDecimalRule {
  const [rule, setRule] = useState<GridDecimalRule>(DEFAULT_STOCK_DECIMAL_RULE);
  useEffect(() => {
    let active = true;
    let requestId = 0;
    const refresh = () => {
      const current = ++requestId;
      void fetchGridDecimalPolicy().then((policy) => {
        if (active && current === requestId) setRule(quantityRule(policy[STOCK_MODULE_CODE]));
      });
    };
    const unsubscribe = subscribeGridDecimalPolicy(refresh);
    refresh();
    return () => { active = false; unsubscribe(); };
  }, []);
  return rule;
}
