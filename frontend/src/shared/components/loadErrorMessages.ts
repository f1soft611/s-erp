import type { PageLoadError, PanelLoadError } from '../hooks/useInitialLoadState';

/** 페이지 본문과 상세 패널이 함께 쓰는 조회 실패 문구. */
export const PAGE_LOAD_ERROR_MESSAGES: Record<PageLoadError, string> = {
  network: '서버에 연결하지 못했습니다. 네트워크 상태를 확인한 뒤 다시 시도해 주세요.',
  authentication: '로그인이 필요합니다. 다시 로그인해 주세요.',
  forbidden: '조회 권한이 없습니다. 접근 권한을 확인해 주세요.',
  server: '정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
};

export const PANEL_LOAD_ERROR_MESSAGES: Record<PanelLoadError, string> = {
  ...PAGE_LOAD_ERROR_MESSAGES,
  notFound: '삭제되었거나 존재하지 않는 문서입니다.',
};
