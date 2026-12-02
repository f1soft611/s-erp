const pad = (value: number) => String(value).padStart(2, '0');
export const localDate = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const localDateTime = (date: Date) => `${localDate(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;

/** 기본 기간: 오늘을 포함한 최근 7일. */
export function defaultAccessPeriod(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  return { from: localDate(start), to: localDate(now) };
}

/** 유효하지 않은 날짜(범위를 벗어난 epoch 등)는 NaN 대신 원문을 돌려 준다. */
const formatDate = (date: Date, fallback: string) => (Number.isNaN(date.getTime()) ? fallback : localDateTime(date));

/** occurredAt은 ISO 문자열(오프셋 포함·미포함)이나 epoch 숫자로 올 수 있어 모두 yyyy-MM-dd HH:mm:ss로 보여 준다. */
export function formatOccurredAt(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value === 'number') return Number.isFinite(value) ? formatDate(new Date(value), String(value)) : '';
  const text = value.trim();
  if (/^\d{10,}$/.test(text)) return formatDate(new Date(Number(text)), text);
  if (/^\d{4}-\d{2}-\d{2}T/.test(text) && /(?:Z|[+-]\d{2}:?\d{2})$/.test(text)) {
    return formatDate(new Date(text), text);
  }
  return text.replace('T', ' ').slice(0, 19);
}

export function formatBrowserInfo(userAgent: string | null | undefined): string {
  const value = userAgent?.trim() ?? '';
  const browser = /Edg(?:A|iOS)?\//i.test(value)
    ? 'Edge'
    : /(?:Chrome|CriOS|Chromium)\//i.test(value)
      ? 'Chrome'
      : /(?:Firefox|FxiOS)\//i.test(value)
        ? 'Firefox'
        : /Safari\//i.test(value) && /Version\//i.test(value)
          ? 'Safari'
          : '기타 브라우저';
  const os = /Android/i.test(value)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(value)
      ? 'iOS'
      : /Windows NT/i.test(value)
        ? 'Windows'
        : /Mac OS X|Macintosh/i.test(value)
          ? 'macOS'
          : /Linux/i.test(value)
            ? 'Linux'
            : '운영체제 확인 불가';
  return `${browser} · ${os}`;
}
