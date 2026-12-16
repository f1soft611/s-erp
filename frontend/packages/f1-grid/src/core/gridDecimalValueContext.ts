import { createContext, useContext, useEffect } from 'react';
import type { F1GridRoundingMode, F1GridTrailingZeros } from '../types/grid.types.js';

export type F1GridDecimalRule = {
  places: number;
  trailingZeros: F1GridTrailingZeros;
  rounding: F1GridRoundingMode;
};

export type F1GridDecimalPolicy =
  | F1GridDecimalRule
  | Record<'number' | 'decimal' | 'currency', F1GridDecimalRule>;

export const GridDecimalContext = createContext<F1GridDecimalPolicy | undefined>(undefined);
export const GridDecimalDemandContext = createContext<(() => () => void) | null>(null);

export function useF1GridDecimalPolicy() {
  const subscribe = useContext(GridDecimalDemandContext);
  useEffect(() => subscribe?.(), [subscribe]);
  return useContext(GridDecimalContext);
}
