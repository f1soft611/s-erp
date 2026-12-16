import type { ReactNode } from 'react';
import { GridDecimalContext, type F1GridDecimalPolicy } from './gridDecimalValueContext.js';

export function F1GridDecimalProvider({
  rule,
  children,
}: {
  rule?: F1GridDecimalPolicy;
  children: ReactNode;
}) {
  return <GridDecimalContext.Provider value={rule}>{children}</GridDecimalContext.Provider>;
}
