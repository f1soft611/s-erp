export type ShareMessageInput = {
  docTitle: string;
  url: string;
  code: string;
  /** ISO 문자열 또는 epoch 밀리초 */
  expiresAt: string | number;
};

const pad = (value: number) => String(value).padStart(2, '0');

/** 메일 본문과 같은 모양의 일시 `YYYY-MM-DD HH:mm`. 해석할 수 없으면 값을 그대로 쓴다. */
export function formatShareDateTime(value: string | number): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** 공유하기 창에서 한 번에 복사하는 안내문. 받는 사람이 메일로 받는 내용과 같은 구성이다. */
export function buildShareMessage({ docTitle, url, code, expiresAt }: ShareMessageInput): string {
  return [
    `[${docTitle}] 문서가 공유되었습니다.`,
    '',
    '문서 확인 링크',
    url,
    '',
    '접근 코드',
    code,
    '',
    `유효기간: ${formatShareDateTime(expiresAt)} 까지`,
    '링크를 열고 접근 코드를 입력하면 문서를 확인하고 인쇄할 수 있습니다.',
    '접근 코드를 다른 사람에게 알려 주지 마세요.',
  ].join('\n');
}
