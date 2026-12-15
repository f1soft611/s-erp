package egovframework.let.groupware.community.archive.domain.model;

import java.io.Serializable;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;

import egovframework.let.system.history.change.service.HistoryIgnore;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ArchiveBoardPostVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long postId;
    private String boardTypeCode;
    private String title;
    @HistoryIgnore
    private String contents;
    private String contentsText;
    /** 문서번호(AR-YYYYMMDD-NNNN). 화면에는 표시하지 않고 이력에만 쓴다. */
    private String docNo;
    private String categoryCode;
    private String writerId;
    private String writerName;
    private Date createdAt;
    private Date updatedAt;
    @HistoryIgnore
    private Long attachmentCount;
    @HistoryIgnore
    private List<ArchiveBoardFileVO> attachments = new ArrayList<>();
}
