package egovframework.let.sales.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

/** 품목의 창고별 현재고(수량 0 제외). */
@Getter
@Setter
public class SalesCalendarStockWarehouseVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private String warehouseName;
    private BigDecimal stockQty;
}
