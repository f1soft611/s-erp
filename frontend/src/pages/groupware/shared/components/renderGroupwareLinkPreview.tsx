import type { ReactNode } from 'react';
import { DocumentLinkPreviews } from '../../documents/write/components/DocumentLinkPreviews';

/** 영업 등 타 모듈 댓글에서 문서·공지·외부·영업 링크 미리보기를 렌더링한다. */
export function renderGroupwareLinkPreview(html: string): ReactNode {
  return <DocumentLinkPreviews html={html} testId="owner-comment-link-previews" />;
}
