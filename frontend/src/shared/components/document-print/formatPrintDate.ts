const pad = (value: number) => String(value).padStart(2, '0');

function parse(value?: string | Date | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** 'YYYY-MM-DD HH:mm' (로컬 시각). 빈 값·해석 불가면 '' */
export function formatPrintDateTime(value?: string | Date | null): string {
  const date = parse(value);
  if (!date) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** 'MM-DD' (로컬 시각). 빈 값·해석 불가면 '' */
export function formatPrintDate(value?: string | null): string {
  return formatPrintDateTime(value).slice(5, 10);
}
