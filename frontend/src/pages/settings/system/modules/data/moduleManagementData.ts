import type { ModuleManagementRow } from '../types/moduleManagement.types';

export { MODULE_ICON_OPTIONS } from '../../../../../shared/constants/moduleIcons';

export const canEditModuleCode = (row: ModuleManagementRow): boolean =>
  !row.id || String(row.id).startsWith('new-module-');
