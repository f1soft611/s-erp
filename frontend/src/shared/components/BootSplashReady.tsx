import { useEffect } from 'react';
import { markBootViewReady } from '../bootSplash';

export function BootSplashReady() {
  useEffect(() => {
    markBootViewReady();
  }, []);

  return null;
}
