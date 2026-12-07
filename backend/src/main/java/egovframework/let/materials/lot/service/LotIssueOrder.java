package egovframework.let.materials.lot.service;

import java.util.Arrays;
import java.util.List;

/**
 * 한 문서의 여러 행에 LOT를 발급할 때의 호출 순서. 품목 ID 오름차순(같은 품목은 입력 순서)으로 고정한다.
 * 미관리 품목의 고정 LOT(X+품목코드)는 문서 안에서 최초 생성될 때 고유 인덱스를 잡으므로, 두 문서가 서로 반대 순서로
 * 만들면 서로 기다리는 교착이 생긴다. 모든 문서가 같은 순서로 발급하면 이를 막는다.
 */
public final class LotIssueOrder {

    private LotIssueOrder() {
    }

    /** 반환 배열의 값은 입력 목록의 인덱스이며, 품목 ID 오름차순(null은 앞)·입력 순서 안정 정렬이다. */
    public static Integer[] byMaterialId(final List<Long> materialIds) {
        Integer[] order = new Integer[materialIds.size()];
        for (int i = 0; i < order.length; i++) {
            order[i] = Integer.valueOf(i);
        }
        Arrays.sort(order, (left, right) -> {
            Long l = materialIds.get(left.intValue());
            Long r = materialIds.get(right.intValue());
            long lv = l == null ? Long.MIN_VALUE : l.longValue();
            long rv = r == null ? Long.MIN_VALUE : r.longValue();
            return lv < rv ? -1 : (lv == rv ? 0 : 1);
        });
        return order;
    }
}
