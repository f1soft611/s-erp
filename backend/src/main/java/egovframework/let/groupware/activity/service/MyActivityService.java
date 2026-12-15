package egovframework.let.groupware.activity.service;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.activity.domain.model.MyActivityPageVO;

/**
 * 알림함 `내 활동`: 본인이 한 문서 변경·댓글·결재 처리·좋아요/북마크를 시간순으로 모아 보여 준다.
 * @author S-ERP
 * @since 2026.12.15
 * @version 1.0
 */
public interface MyActivityService {
    /**
     * @param kind CHANGE/COMMENT/APPROVAL/REACTION(선택)
     * @param moduleCd ChangeDoc 모듈 코드(선택)
     * @param from yyyy-MM-dd(선택, to와 함께)
     * @param to yyyy-MM-dd 종료일 포함(선택)
     * @param before 이전 응답의 nextBefore(선택)
     */
    MyActivityPageVO list(LoginVO user, String kind, String moduleCd, String from, String to, int limit,
            String before) throws Exception;
}
