package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "창고별 재고 정보 모델")
@Getter
@Setter
public class PurchaseCalendarStockWarehouseVO implements Serializable {
    private static final long serialVersionUID = 1L;

    @Schema(description = "창고명")
    private String warehouseName;

    @Schema(description = "창고별 재고 수량")
    private BigDecimal stockQty;
}
