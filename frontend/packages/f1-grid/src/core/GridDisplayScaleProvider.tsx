import type { ReactNode } from 'react';
import { GridDisplayScaleContext } from './gridDisplayScaleContext.js';

export function F1GridDisplayScaleProvider({
  scale,
  children,
}: {
  scale: number;
  children: ReactNode;
}) {
  return <GridDisplayScaleContext.Provider value={scale}>{children}</GridDisplayScaleContext.Provider>;
}
