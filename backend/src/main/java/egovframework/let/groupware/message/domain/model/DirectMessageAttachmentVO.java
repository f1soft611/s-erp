package egovframework.let.groupware.message.domain.model;

import lombok.AllArgsConstructor;
import lombok.Getter;

/** 쪽지 첨부의 화면 표시 정보. 저장소 경로는 노출하지 않는다. */
@Getter
@AllArgsConstructor
public class DirectMessageAttachmentVO {
    private final Long fileId;
    private final String fileName;
    private final Long fileSize;
    private final String mimeType;
}
