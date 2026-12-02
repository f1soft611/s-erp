package egovframework.com.common.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "메일 발송 이력 검색 조건")
public class CommonMailHistorySearchVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private static final int DEFAULT_PAGE_UNIT = 20;
    private static final int MAX_PAGE_UNIT = 100;
    /** 오프셋이 int 범위를 넘지 않도록 페이지 번호 상한을 둔다. */
    private static final int MAX_PAGE_INDEX = 10000;

    private Long tenantId;
    /** yyyy-MM-dd, 포함 */
    private String from;
    /** yyyy-MM-dd, 포함 */
    private String to;
    private String statusCd;
    private String recipient;
    private String mailTypeCd;
    private int pageIndex = 1;
    private int pageUnit = DEFAULT_PAGE_UNIT;
    private boolean unpaged;

    public Long getTenantId() { return tenantId; }
    public void setTenantId(Long tenantId) { this.tenantId = tenantId; }
    public String getFrom() { return from; }
    public void setFrom(String from) { this.from = blankToNull(from); }
    public String getTo() { return to; }
    public void setTo(String to) { this.to = blankToNull(to); }
    public String getStatusCd() { return statusCd; }
    public void setStatusCd(String statusCd) { this.statusCd = blankToNull(statusCd); }
    public String getRecipient() { return recipient; }
    public void setRecipient(String recipient) { this.recipient = blankToNull(recipient); }
    public String getMailTypeCd() { return mailTypeCd; }
    public void setMailTypeCd(String mailTypeCd) { this.mailTypeCd = blankToNull(mailTypeCd); }
    public int getPageIndex() { return pageIndex; }
    public void setPageIndex(int pageIndex) { this.pageIndex = pageIndex < 1 ? 1 : Math.min(pageIndex, MAX_PAGE_INDEX); }
    public int getPageUnit() { return pageUnit; }
    public boolean isUnpaged() { return unpaged; }
    public void setUnpaged(boolean unpaged) { this.unpaged = unpaged; }

    public void setPageUnit(int pageUnit) {
        this.pageUnit = pageUnit < 1 ? DEFAULT_PAGE_UNIT : Math.min(pageUnit, MAX_PAGE_UNIT);
    }

    public int getOffset() { return (pageIndex - 1) * pageUnit; }

    private static String blankToNull(String value) {
        return value == null || value.trim().isEmpty() ? null : value.trim();
    }
}
