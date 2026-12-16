import { createContext, useContext } from 'react';

export const GridDisplayScaleContext = createContext(0.9);

export function useF1GridDisplayScale() {
  return useContext(GridDisplayScaleContext);
}
