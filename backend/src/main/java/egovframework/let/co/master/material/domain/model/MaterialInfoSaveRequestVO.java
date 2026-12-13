package egovframework.let.co.master.material.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import egovframework.let.co.master.classification.domain.model.ClassificationIdDeserializer;
import egovframework.let.system.history.change.service.HistoryIgnore;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "품목 저장 요청. 테넌트, 감사 및 삭제 상태는 서버에서 결정")
public class MaterialInfoSaveRequestVO implements Serializable {
    private static final long serialVersionUID = 1L;
    @Schema(description = "품목코드. 서버에서 신규 저장 시 eGov IDS 6자리로 자동 채번하며 요청값은 무시되고, 수정 시 기존 코드가 유지됩니다.")
    private String materialCode;
    @Schema(description = "품목명", required = true)
    private String materialName;
    @Schema(description = "품목영문명. 품목 폼에서 제거되어 저장하지 않으며 요청 값은 무시합니다")
    @HistoryIgnore
    private String materialEngName;
    @Schema(description = "품목모델명. 품목 폼에서 제거되어 저장하지 않으며 요청 값은 무시합니다")
    @HistoryIgnore
    private String materialModelName;
    @Schema(description = "품목규격")
    private String materialSpec;
    @Schema(description = "단위중량(낱개 1개의 무게, 기본단위당). 선택, 0 이상, 소수 자릿수는 소수점 정책(co.material)을 따름")
    private BigDecimal materialWeight;
    @Schema(description = "PKG중량(한 포장의 무게). 선택, 0 이상. PKG수량 × 단위중량. PKG수량과 함께 입력")
    private BigDecimal pkgWeight;
    @Schema(description = "PKG수량(한 포장에 든 낱개 수). 선택, 0 이상. PKG중량 ÷ 단위중량. PKG중량과 함께 입력")
    private BigDecimal pkgQty;
    @Schema(description = "판당수량(제품 1판에 구성되는 수량, 생산 참고용). 선택, 0 이상, 소수 2자리")
    private BigDecimal plateQty;
    @Schema(description = "내입수량(구). 선택, 0 이상 정수. 계산식과 무관한 레거시 참고값")
    @JsonDeserialize(using = MaterialIntegerJsonDeserializers.IntegerValue.class)
    private Integer legacyInnerQty;
    @Schema(description = "단위")
    private String unit;
    @Schema(description = "품목계정코드", required = true)
    private String materialTypeCode;
    @Schema(description = "제조사 코드")
    private String customerCode;
    @Schema(description = "안전재고. 선택 유한 실수")
    private Double safeInvoice;
    @Schema(description = "회계코드. 품목 폼에서 제거되어 저장하지 않으며 요청 값은 무시합니다")
    @HistoryIgnore
    private String accountingCode;
    @Schema(description = "창고코드")
    private String warehouseCode;
    @Schema(description = "도면번호. 품목 폼에서 제거되어 저장하지 않으며 요청 값은 무시합니다")
    @HistoryIgnore
    private String drawing;
    @Schema(description = "비고")
    private String etc;
    @Schema(description = "Part No. 품목 폼에서 제거되어 저장하지 않으며 요청 값은 무시합니다")
    @HistoryIgnore
    private String partNo;
    @Schema(description = "제조. 품목 폼에서 제거되어 저장하지 않으며 요청 값은 무시합니다")
    @HistoryIgnore
    private String manufactory;
    @Schema(description = "품목분류. 빈 문자열 허용")
    private String matCataType;
    @Schema(description = "품목구분(공통코드 MATERIAL_DIVISION: GROUP=품군/SPEC=품규/SET=셋트/ETC=기타). "
            + "품목계정=SEMI면 GROUP·ETC만, PRODUCT면 SPEC·SET·ETC만 허용하며 둘 다 필수입니다.")
    private String materialDivisionCode;
    @Schema(description = "품목분류 ID. null은 해제, 수정 시 미전송은 기존 값 유지")
    @JsonDeserialize(using = ClassificationIdDeserializer.class)
    private Long itemClsId;
    @JsonIgnore
    private boolean itemClsIdProvided;

    public void setItemClsId(Long itemClsId) {
        this.itemClsId = itemClsId;
        this.itemClsIdProvided = true;
    }
    @Schema(description = "위치정보")
    private String location;
    @Schema(description = "품목규격2")
    private String materialSpec2;
    @Schema(description = "품목계정(item_type). 품목 폼에서 제거되어 저장하지 않으며 요청 값은 무시합니다")
    @HistoryIgnore
    private String itemType;
    @Schema(description = "통합검색명칭. 품목 폼에서 제거되어 저장하지 않으며 요청 값은 무시합니다")
    @HistoryIgnore
    private String searchItemName;
    @Schema(description = "품목재질")
    private String materialQuality;
    @Schema(description = "박스종류. BOX_TYPE 공통코드")
    private String boxTypeCode;
    @Schema(description = "품목바코드")
    private String itemBarcode;
    @Schema(description = "품목번호(화면 이름은 고객사품번)")
    private String materialNo;
    @Schema(description = "품목유형. MATERIAL_TYPE 공통코드")
    private String materialKind;
    @Schema(description = "보관방법. STORE_METHOD 공통코드")
    private String storeMethod;
    @Schema(description = "소비기한기준. 미입력 기본 NONE", allowableValues = {"NONE", "DAY", "MONTH", "YEAR"})
    private String expiryedStatus;
    @Schema(description = "소비기한계산숫자. 선택 또는 양의 정수")
    @JsonDeserialize(using = MaterialIntegerJsonDeserializers.IntegerValue.class)
    private Integer expiryedCount;
    @Schema(description = "품목보고번호")
    private String kfdaReportNo;
    @Schema(description = "상위 품목 ID. 등록 시에만 지정하며 수정 시에는 기존 값과 같아야 합니다. 수정 시 미전송은 기존 값 유지")
    private Long parentMaterialId;
    @JsonIgnore
    private boolean parentMaterialIdProvided;

    public void setParentMaterialId(Long parentMaterialId) {
        this.parentMaterialId = parentMaterialId;
        this.parentMaterialIdProvided = true;
    }
    @Schema(description = "사용 여부. 미전송 시 등록은 Y, 수정은 기존 값 유지", allowableValues = {"Y", "N"})
    private String useAt;
}
