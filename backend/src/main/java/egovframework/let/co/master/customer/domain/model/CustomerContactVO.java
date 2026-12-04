package egovframework.let.co.master.customer.domain.model;

import java.io.Serializable;
import java.util.Date;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "거래처담당자 정보")
@Getter
@Setter
public class CustomerContactVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "거래처담당자 ID")
    private Long contactId;

    @Schema(description = "테넌트 ID")
    private Long tenantId;

    @Schema(description = "거래처 ID")
    private Long customerId;

    @Schema(description = "기본사용 여부", allowableValues = { "Y", "N" }, example = "Y")
    private String useAt;

    @Schema(description = "거래처담당자명")
    private String contactName;

    @Schema(description = "성별", allowableValues = { "M", "F" })
    private String gender;

    @Schema(description = "직함")
    private String positionTitle;

    @Schema(description = "담당구분")
    private String dutyType;

    @Schema(description = "소속및직위")
    private String deptPosition;

    @Schema(description = "핸드폰")
    private String mobilePhone;

    @Schema(description = "이메일")
    private String email;

    @Schema(description = "전화번호1")
    private String phone1;

    @Schema(description = "전화번호2")
    private String phone2;

    @Schema(description = "팩스번호")
    private String fax;

    @Schema(description = "비고")
    private String remark;

    @Schema(description = "명함사진. F1Grid 이미지 컬럼과 동일한 data:image/...;base64,... 전체 문자열. 없으면 null")
    private String cardImage;

    @Schema(description = "표시 순서")
    private Integer sortSeq;

    @Schema(description = "생성 사용자 ID")
    private Long createdBy;

    @Schema(description = "생성 일시")
    private Date createdAt;

    @Schema(description = "수정 사용자 ID")
    private Long updatedBy;

    @Schema(description = "수정 일시")
    private Date updatedAt;
}
