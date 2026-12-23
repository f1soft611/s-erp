package egovframework.let.groupware.community.archive.domain.model;

import java.io.Serializable;
import java.util.Date;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ArchiveBoardFileItemVO implements Serializable {
    private static final long serialVersionUID = 1L;

    private Long boardFileId;
    private Long postId;
    private String fileName;
    private Long fileSize;
    private String mimeType;
    private Date uploadedAt;
    private String writerId;
    private String writerName;
    /** 현재 로그인 사용자가 올린 자료인지(수정·삭제 가능 여부 표시용). */
    private boolean owned;
    private String categoryCode;
    /** 현재 로그인 사용자의 즐겨찾기 여부. */
    private boolean bookmarked;
}
