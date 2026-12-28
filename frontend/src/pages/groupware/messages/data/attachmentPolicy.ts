import { inferImageMimeType } from '../../../../shared/hooks/useAttachmentImageUrls';

/** 서버(DirectMessageServiceImpl)와 같은 제한이다. */
export const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;
const MAX_FILE_NAME_LENGTH = 200;
const BLOCKED_EXTENSIONS = new Set([
  'exe', 'bat', 'cmd', 'com', 'scr', 'msi', 'msp', 'ps1', 'vbs', 'vbe', 'js', 'jse', 'jar', 'sh',
  'reg', 'lnk', 'hta', 'wsf', 'dll',
]);

export function validateAttachment(file: File): string | null {
  if (file.size === 0) return `${file.name}: 빈 파일은 보낼 수 없습니다.`;
  if (file.size > MAX_ATTACHMENT_SIZE) return `${file.name}: 첨부 파일은 10MB 이하만 보낼 수 있습니다.`;
  if (file.name.length > MAX_FILE_NAME_LENGTH) return `${file.name}: 파일명은 200자 이하여야 합니다.`;
  const extension = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '';
  if (BLOCKED_EXTENSIONS.has(extension)) return `${file.name}: 실행 파일은 보낼 수 없습니다.`;
  return null;
}

/** 미리보기 대상은 저장된 MIME이 아니라 확장자로 정한다(svg 등 제외). */
export function previewMimeType(fileName: string): string | undefined {
  return inferImageMimeType(fileName);
}

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)}KB`;
  return `${bytes}B`;
}
