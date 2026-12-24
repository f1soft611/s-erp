import { apiGet, apiPut } from '../../../../shared/services/apiClient';
import type { SavedWidget } from '../data/widgetLayout';

const PATH = '/api/v1/dashboard/widgets';

function parse(response: { item?: { widgets?: unknown } }): SavedWidget[] {
  const widgets = response.item?.widgets;
  if (!Array.isArray(widgets) || !widgets.every((row) => row !== null && typeof row === 'object'
    && typeof row.key === 'string' && Number.isSafeInteger(row.x) && Number.isSafeInteger(row.y)
    && typeof row.enabled === 'boolean')) {
    throw new Error('위젯 설정 응답을 확인할 수 없습니다.');
  }
  return widgets as SavedWidget[];
}

export const fetchWidgetSettings = (signal?: AbortSignal) =>
  apiGet<{ item?: { widgets?: unknown } }>(PATH, signal).then(parse);

export const saveWidgetSettings = (widgets: SavedWidget[]) =>
  apiPut<{ item?: { widgets?: unknown } }>(PATH, { widgets }).then(parse);
