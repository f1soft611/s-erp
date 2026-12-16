package egovframework.let.search.domain.model;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import egovframework.let.system.history.change.service.ChangeDoc;

/**
 * 파일 owner_type(댓글 첨부는 댓글의 owner_type 으로 환원한 값) → 부모 문서 종류 매핑표.
 * <p>
 * 전자결재·공지는 전용 규칙(kind)을, 업무 문서는 {@link SearchDocType} 을 쓴다. 업무 문서의 owner_type 은
 * 댓글 등록부(CommentOwner)·ChangeDoc 과 같은 enum 이름이며, 자료실은 ARCHIVE, 협업글은 WORKSPACE 다.
 * 여기에 없는 owner_type(예: DRAFTING_WORK_TEMPLATE, PRODUCTION_BATCH)은 내가 올린 파일일 때만 이동 없이 노출한다.
 * 모든 값은 하드코딩된 상수이므로 SQL 식별자로 써도 사용자 입력이 섞이지 않는다.
 * @author S-ERP
 * @since 2026.12.16
 */
public final class SearchFileParent {
    public static final String KIND_APPROVAL = "APPROVAL";
    public static final String KIND_NOTICE = "NOTICE";
    public static final String KIND_BUSINESS = "BUSINESS";

    private static final List<SearchFileParent> ALL;

    static {
        List<SearchFileParent> list = new ArrayList<SearchFileParent>();
        list.add(new SearchFileParent("APPROVAL", KIND_APPROVAL, null, ChangeDoc.APPROVAL_DOCUMENT));
        list.add(new SearchFileParent("NOTICE", KIND_NOTICE, null, ChangeDoc.NOTICE));
        for (SearchDocType type : SearchDocType.businessTypes()) {
            String ownerType;
            if (type == SearchDocType.BOARD_ARCHIVE) {
                ownerType = "ARCHIVE";
            } else if (type == SearchDocType.WORKSPACE_POST) {
                ownerType = "WORKSPACE";
            } else {
                ownerType = type.name();
            }
            list.add(new SearchFileParent(ownerType, KIND_BUSINESS, type, type.getChangeDoc()));
        }
        ALL = Collections.unmodifiableList(list);
    }

    private final String ownerType;
    private final String kind;
    private final SearchDocType docType;
    private final ChangeDoc changeDoc;

    private SearchFileParent(String ownerType, String kind, SearchDocType docType, ChangeDoc changeDoc) {
        this.ownerType = ownerType;
        this.kind = kind;
        this.docType = docType;
        this.changeDoc = changeDoc;
    }

    /** 부모 문서의 owner_type 값. */
    public String getOwnerType() {
        return ownerType;
    }

    /** APPROVAL, NOTICE, BUSINESS 중 하나. SQL 이 열람 규칙을 고르는 기준이다. */
    public String getKind() {
        return kind;
    }

    /** 업무 문서 종류. 전자결재·공지는 null. */
    public SearchDocType getDocType() {
        return docType;
    }

    /** 구분 배지 표시명(ChangeDoc 표시명). */
    public String getLabel() {
        return changeDoc.getLabel();
    }

    /** 부모 문서 열람에 필요한 메뉴 READ 경로. */
    public String getReadMenuPath() {
        return changeDoc.getReadMenuPath();
    }

    /** 부모 문서로 이동하는 경로. 전자결재·공지는 문서를 바로 열고, 업무 문서는 종류의 현황 메뉴로 이동한다. */
    public String path(Long parentId) {
        if (KIND_APPROVAL.equals(kind)) {
            return getReadMenuPath() + "?approvalId=" + parentId;
        }
        if (KIND_NOTICE.equals(kind)) {
            return getReadMenuPath() + "?dashboardPostId=" + parentId;
        }
        return getReadMenuPath();
    }

    /** 선언 순서(전자결재, 공지, 업무 문서 SearchDocType 순)의 전체 매핑. */
    public static List<SearchFileParent> all() {
        return ALL;
    }

    /** 부모 owner_type 으로 찾는다. 매핑이 없거나 null 이면 null. */
    public static SearchFileParent fromOwnerType(String ownerType) {
        if (ownerType == null) {
            return null;
        }
        for (SearchFileParent parent : ALL) {
            if (parent.ownerType.equals(ownerType)) {
                return parent;
            }
        }
        return null;
    }
}
