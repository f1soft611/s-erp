import { getStoredAuth } from '../../../../../shared/services/authService';

/** 로그인 사용자 코드. 글·댓글 작성자(`writerId`)와 같은 값이며 보기 개인 설정 저장 키에 쓴다. */
export const getWorkspaceUserId = (): string => getStoredAuth()?.userId ?? '';
