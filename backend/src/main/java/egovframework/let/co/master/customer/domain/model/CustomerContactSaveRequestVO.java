package egovframework.let.co.master.customer.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "거래처담당자 저장 요청")
@Getter
@Setter
public class CustomerContactSaveRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "기본사용 여부. 신규 미입력 시 Y, 수정 시 필수", allowableValues = { "Y", "N" }, example = "Y")
    private String useAt;

    @Schema(description = "거래처담당자명. 앞뒤 공백 제거 후 필수", required = true)
    private String contactName;

    @Schema(description = "성별. M 또는 F. 필수", allowableValues = { "M", "F" }, required = true)
    private String gender;

    @Schema(description = "직함")
    private String positionTitle;

    @Schema(description = "담당구분(자유 텍스트)")
    private String dutyType;

    @Schema(description = "소속및직위")
    private String deptPosition;

    @Schema(description = "핸드폰. 필수", required = true)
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

    @Schema(description = "명함사진. F1Grid 이미지 컬럼과 동일한 data:image/...;base64,... 전체 문자열. 압축·인코딩은 클라이언트에서 처리하며 없으면 비워 둔다")
    private String cardImage;

    @Schema(description = "표시 순서(No). 신규 미입력 시 0")
    private Integer sortSeq;
}
