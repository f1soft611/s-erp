package egovframework.let.co.master.material.domain.model;

import java.math.BigDecimal;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "품목 도움창 행. 이미지 내용은 포함하지 않는다")
public class MaterialPickerVO {
    private Long materialId;
    private String materialCode;
    private String materialName;
    private String materialSpec;
    private String materialSpec2;
    private String unit;
    private String materialTypeCode;
    private String materialKind;
    @Schema(description = "품목구분 코드(GROUP/SPEC/SET/ETC). 없으면 빈 값")
    private String materialDivisionCode;
    private String storeMethod;
    private String expiryedStatus;
    private Integer expiryedCount;
    private Long itemClsId;
    private String itemClsPath;
    @Schema(description = "품군 여부 Y/N")
    private String parentAt;
    private Long parentMaterialId;
    private String parentMaterialCode;
    private String parentMaterialName;
    private String warehouseCode;
    @Schema(description = "제조사 거래처 코드")
    private String customerCode;
    @Schema(description = "제조사 거래처명")
    private String customerName;
    private BigDecimal safeInvoice;
    private BigDecimal materialWeight;
    private BigDecimal pkgWeight;
    private BigDecimal pkgQty;
    private String itemBarcode;
    private String materialNo;
    private String etc;
    @Schema(description = "등록된 이미지 장수")
    private Integer imageCount;
    @Schema(description = "거래처에 단가가 연결된 품목이면 Y(거래처가 없으면 N)")
    private String mapped;
    @Schema(description = "품군이 조회되어 함께 포함된 품규이면 Y")
    private String relatedOnly;
    @Schema(description = "includeParentContext 요청에서 누락 부모 문맥으로만 추가된 행이면 true. 선택할 수 없음")
    private boolean parentContextOnly;
    @Schema(description = "작업표준서 등록 여부 Y/N. includeWorkStandard=true일 때만 채운다")
    private String workStandardRegistered;
    @Schema(description = "기준일 유효 단가(거래처·거래구분이 있을 때만)")
    private BigDecimal unitPrice;
    private String currency;
    private BigDecimal foreignUnitPrice;
    private String taxType;
    private String vatIncludedAt;
}
