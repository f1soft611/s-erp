package egovframework.let.co.master.material.domain.model;

import egovframework.let.system.history.change.service.HistoryIgnore;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "품목 조회 응답")
public class MaterialInfoVO extends MaterialInfoSaveRequestVO {
    private static final long serialVersionUID = 1L;
    @Schema(description = "품목 ID. DB 기본 시퀀스 생성")
    private Long materialId;
    private String itemClsPath;
    @Schema(description = "상위 품목 코드(표시용)")
    private String parentMaterialCode;
    @Schema(description = "상위 품목명(표시용)")
    private String parentMaterialName;
    @Schema(description = "제조사 거래처명(표시용). 제조사 코드가 가리키는 거래처")
    private String customerName;
    @Schema(description = "상위 품목 여부 Y/N. 하위 품목이 한 번이라도 지정된 상위 품목은 Y(반제품만 가능). 서버가 하위 품목 등록 시 갱신하며 요청으로 바꿀 수 없다")
    private String parentAt;
    @Schema(description = "삭제되지 않은 하위 품목 수")
    @HistoryIgnore
    private Integer childCount;
    @Schema(description = "등록된 이미지 장수(목록 표시용, 이미지 내용은 포함하지 않는다). 저장되지 않는 값")
    @HistoryIgnore
    private Integer imageCount;
    @Schema(description = "셋트 구성 제품 수(품목구분=SET일 때만 의미 있음). "
            + "이 품목을 대상으로 한 작업표준서의 셋트제품 구성(tb_co_work_standard_set_product_dt) 행 수. 저장되지 않는 값")
    @HistoryIgnore
    private Integer setComponentCount;
    @Schema(description = "조회 조건에는 맞지 않지만 하위 품목의 상위라서 함께 내려준 품목이면 true. 저장되지 않는 값")
    @HistoryIgnore
    private boolean contextOnly;
    @Schema(description = "인증 테넌트 ID")
    private Long tenantId;
    @Schema(description = "삭제여부. 이 화면은 N인 품목만 조회")
    @HistoryIgnore
    private String deleteStatus;
    @Schema(description = "삭제일시")
    @HistoryIgnore
    private String deletedAt;
    @Schema(description = "등록자 ID 문자열")
    private String createdBy;
    @Schema(description = "등록일시")
    private String createdAt;
    @Schema(description = "수정자 ID 문자열")
    private String updatedBy;
    @Schema(description = "수정일시")
    private String updatedAt;
}
