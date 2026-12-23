package egovframework.let.groupware.community.archive.domain.model;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ArchiveBoardFileSearchVO {
    private Long tenantId;
    private String keyword;
    private String folderCode;
    private String uploadedFrom;
    private String uploadedTo;
    private String fileType;
    /** true 이면 폴더와 무관하게 로그인 사용자의 즐겨찾기 파일만 조회한다. */
    private boolean favoriteOnly;
}
