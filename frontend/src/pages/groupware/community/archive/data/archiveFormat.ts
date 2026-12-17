import type { GridDecimalRule } from '../../../../../shared/services/gridDecimalPolicy.service';
import { formatFileSize } from '../../../shared/utils/formatFileSize';

export function formatSize(value: number | string | null | undefined, rule: GridDecimalRule | undefined) {
  const size = Number(value ?? 0);
  if (!Number.isFinite(size) || size <= 0) return '—';
  return formatFileSize(size, rule);
}

export function formatDate(value?: string | Date | null) {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString('ko-KR');
}
