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
    /** true면 폴더와 무관하게 내가 즐겨찾기한 파일만 조회한다. */
    private Boolean bookmarkedOnly;
}
