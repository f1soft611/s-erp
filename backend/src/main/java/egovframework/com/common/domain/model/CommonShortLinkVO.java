package egovframework.com.common.domain.model;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CommonShortLinkVO {
    private String shortCode;
    private String linkScope;
    private Long tenantId;
    private String contentType;
    private Long contentId;
    private Long shareId;
}
