package egovframework.let.materials.lot.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;

import org.junit.jupiter.api.Test;

/** 한 문서 안 LOT 발급 순서: 품목 ID 오름차순, 같은 품목은 입력 순서(교착 방지). */
class LotIssueOrderTest {

    @Test
    void ordersByMaterialIdKeepingInputOrderForTies() {
        Integer[] order = LotIssueOrder.byMaterialId(Arrays.asList(9L, 3L, 9L, 1L, 3L));

        assertThat(order).containsExactly(3, 1, 4, 0, 2);
    }

    @Test
    void sameSetInOppositeRowOrderYieldsTheSameMaterialSequence() {
        Integer[] a = LotIssueOrder.byMaterialId(Arrays.asList(5L, 8L));
        Integer[] b = LotIssueOrder.byMaterialId(Arrays.asList(8L, 5L));

        assertThat(a).containsExactly(0, 1); // 5 → 8
        assertThat(b).containsExactly(1, 0); // 5 → 8
    }

    @Test
    void emptyAndNullMaterialAreHandled() {
        assertThat(LotIssueOrder.byMaterialId(Arrays.<Long>asList())).isEmpty();
        assertThat(LotIssueOrder.byMaterialId(Arrays.asList(4L, null))).containsExactly(1, 0);
    }
}
