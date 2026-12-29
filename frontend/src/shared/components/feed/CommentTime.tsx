import { useEffect, useState } from 'react';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const REFRESH_INTERVAL = 30 * 1000;

const pad = (value: number) => String(value).padStart(2, '0');

const formatExactTime = (date: Date): string =>
  `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** 7일 미만은 지난 시간으로, 그 이후는 정확한 일시로 표시한다. */
export function formatRelativeTime(date: Date, now: Date): string {
  const elapsed = now.getTime() - date.getTime();
  if (elapsed < MINUTE) return '방금 전';
  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)}분 전`;
  if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)}시간 전`;
  if (elapsed < 7 * DAY) return `${Math.floor(elapsed / DAY)}일 전`;
  return formatExactTime(date);
}

export function CommentTime({
  createdAt,
  fallback,
}: {
  createdAt?: string;
  fallback: string;
}) {
  const [now, setNow] = useState(() => new Date());
  const date = createdAt ? new Date(createdAt) : null;
  const isValid = date !== null && !Number.isNaN(date.getTime());

  useEffect(() => {
    if (!isValid) return undefined;
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), REFRESH_INTERVAL);
    return () => window.clearInterval(timer);
  }, [createdAt, isValid]);

  if (!isValid) return <>{fallback}</>;
  return (
    <time dateTime={createdAt} title={formatExactTime(date)}>
      {formatRelativeTime(date, now)}
    </time>
  );
}
