package egovframework.let.stock.ledger.domain.model;

import java.util.Objects;

/**
 * 현재고 한 행의 키(창고+Location+품목+LOT). 정렬 가능하며, 여러 행을 한 번에 잠글 때 순서를 고정하는 데 쓴다.
 * sourceDetailId가 있고 lotId가 없으면 "그 원천 상세의 LOT를 새 창고·Location으로 옮기는 계획"으로 해석한다.
 * 사양서 docs/spec/20261207/20261207_005_재고교착방지_상세사양서.md
 */
public class StockUnitKeyVO implements Comparable<StockUnitKeyVO> {

    private Long warehouseId;
    private String locationCode;
    private Long materialId;
    private Long lotId;
    private Long sourceDetailId;

    public StockUnitKeyVO() {
    }

    public StockUnitKeyVO(Long warehouseId, String locationCode, Long materialId, Long lotId) {
        this.warehouseId = warehouseId;
        this.locationCode = locationCode == null ? "" : locationCode;
        this.materialId = materialId;
        this.lotId = lotId;
    }

    /** 원천 상세의 LOT를 지정 창고·Location으로 옮기는 계획 키. */
    public static StockUnitKeyVO relocation(Long sourceDetailId, Long warehouseId, String locationCode) {
        StockUnitKeyVO key = new StockUnitKeyVO(warehouseId, locationCode, null, null);
        key.sourceDetailId = sourceDetailId;
        return key;
    }

    public Long getWarehouseId() {
        return warehouseId;
    }

    public void setWarehouseId(Long warehouseId) {
        this.warehouseId = warehouseId;
    }

    public String getLocationCode() {
        return locationCode == null ? "" : locationCode;
    }

    public void setLocationCode(String locationCode) {
        this.locationCode = locationCode;
    }

    public Long getMaterialId() {
        return materialId;
    }

    public void setMaterialId(Long materialId) {
        this.materialId = materialId;
    }

    public Long getLotId() {
        return lotId;
    }

    public void setLotId(Long lotId) {
        this.lotId = lotId;
    }

    public Long getSourceDetailId() {
        return sourceDetailId;
    }

    public void setSourceDetailId(Long sourceDetailId) {
        this.sourceDetailId = sourceDetailId;
    }

    @Override
    public int compareTo(StockUnitKeyVO other) {
        int result = compareLong(warehouseId, other.warehouseId);
        if (result == 0) {
            result = getLocationCode().compareTo(other.getLocationCode());
        }
        if (result == 0) {
            result = compareLong(materialId, other.materialId);
        }
        if (result == 0) {
            result = compareLong(lotId, other.lotId);
        }
        return result;
    }

    private static int compareLong(Long left, Long right) {
        long l = left == null ? Long.MIN_VALUE : left.longValue();
        long r = right == null ? Long.MIN_VALUE : right.longValue();
        return l < r ? -1 : (l == r ? 0 : 1);
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) {
            return true;
        }
        if (!(o instanceof StockUnitKeyVO)) {
            return false;
        }
        return compareTo((StockUnitKeyVO) o) == 0;
    }

    @Override
    public int hashCode() {
        return Objects.hash(warehouseId, getLocationCode(), materialId, lotId);
    }
}
