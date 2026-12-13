import type { ReactNode } from 'react';
import { getModuleIcon } from '../../../shared/constants/moduleIcons';

export function DashboardModuleIcon({ name }: { name: string }): ReactNode {
  return getModuleIcon(name, 'medium') ?? getModuleIcon('Settings', 'medium');
}
