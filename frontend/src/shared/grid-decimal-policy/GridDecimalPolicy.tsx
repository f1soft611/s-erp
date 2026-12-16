import { useCallback, useState, type ReactNode } from 'react';
import { GridDecimalModuleContext, usePolicyDecimalRule } from './gridDecimalPolicyContext';
import { F1GridDecimalProvider } from '@f1soft/f1-grid';
import { GridDecimalDemandContext } from '@f1soft/f1-grid/core/gridDecimalValueContext';
import { resolveGridDecimalModuleCode } from './gridDecimalModuleCode';

/** 하위 F1Grid 들이 정책 관리의 모듈별 소수점(GRID_DECIMAL_{모듈코드})을 기본값으로 쓰게 한다. */
export function GridDecimalModuleProvider({
  moduleCode,
  children,
}: {
  moduleCode: string;
  children: ReactNode;
}) {
  return (
    <GridDecimalModuleContext.Provider value={resolveGridDecimalModuleCode(moduleCode)}>
      <GridDecimalPolicyBridge>{children}</GridDecimalPolicyBridge>
    </GridDecimalModuleContext.Provider>
  );
}

function GridDecimalPolicyBridge({ children }: { children: ReactNode }) {
  const [consumers, setConsumers] = useState(0);
  const subscribe = useCallback(() => {
    setConsumers((count) => count + 1);
    return () => setConsumers((count) => count - 1);
  }, []);
  const rule = usePolicyDecimalRule(consumers > 0);
  return (
    <GridDecimalDemandContext.Provider value={subscribe}>
      <F1GridDecimalProvider rule={rule}>{children}</F1GridDecimalProvider>
    </GridDecimalDemandContext.Provider>
  );
}
