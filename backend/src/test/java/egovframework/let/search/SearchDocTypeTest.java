package egovframework.let.search;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.Test;

import egovframework.let.search.domain.model.SearchDocType;
import egovframework.let.system.history.change.service.ChangeDoc;

class SearchDocTypeTest {

    private static final List<String> EXPECTED = Arrays.asList(
            "SALES_ORDER", "SALES_QUOTATION", "SALES_DELIVERY_PLAN", "SALES_DELIVERY", "SALES_STATEMENT",
            "PURCHASE_REQUEST", "PURCHASE_CONFIRM", "PURCHASE_ORDER", "PURCHASE_ARRIVAL", "PURCHASE_RECEIPT",
            "PURCHASE_OUTBOUND_REQUEST", "PURCHASE_OUTBOUND", "QUALITY_INSPECTION", "STOCK_OPENING",
            "WORK_STANDARD", "BOARD_ARCHIVE", "WORKSPACE_POST",
            "PRODUCTION_PACKAGE", "PRODUCTION_BATCH");

    @Test
    void businessTypesContainExactlyTheNineteenTypesInOrder() {
        List<SearchDocType> types = SearchDocType.businessTypes();
        assertEquals(19, types.size());
        for (int i = 0; i < EXPECTED.size(); i++) {
            assertEquals(EXPECTED.get(i), types.get(i).getChangeDoc().name());
        }
        Set<String> names = new HashSet<String>();
        for (SearchDocType t : types) {
            names.add(t.getChangeDoc().name());
        }
        assertFalse(names.contains("APPROVAL_DOCUMENT"));
        assertFalse(names.contains("NOTICE"));
    }

    @Test
    void everyTypeLinksChangeDocAndUsesSafeIdentifiers() {
        for (SearchDocType t : SearchDocType.businessTypes()) {
            assertNotNull(t.getChangeDoc());
            assertEquals(t.getChangeDoc().getLabel(), t.getLabel());
            assertEquals(t.getChangeDoc().getReadMenuPath(), t.getReadMenuPath());
            assertTrue(t.getTable().matches("^[a-z_]+$"), t.name());
            assertTrue(t.getNumberColumn().matches("^[a-z_]+$"), t.name());
            assertTrue(t.getIdColumn().matches("^[a-z_]+$"), t.name());
            assertTrue(t.getAuthorColumn().matches("^[a-z_]+$"), t.name());
        }
    }

    @Test
    void fromChangeDocResolvesKnownAndRejectsUnknown() {
        assertEquals(SearchDocType.SALES_ORDER, SearchDocType.fromChangeDoc("SALES_ORDER"));
        assertNull(SearchDocType.fromChangeDoc("NOTICE"));
        assertNull(SearchDocType.fromChangeDoc("NOPE"));
        assertNull(SearchDocType.fromChangeDoc(null));
        assertEquals(ChangeDoc.BOARD_ARCHIVE, SearchDocType.BOARD_ARCHIVE.getChangeDoc());
    }

    @Test
    void verifiedColumnContracts() {
        assertEquals("writer_id", SearchDocType.BOARD_ARCHIVE.getAuthorColumn());
        assertEquals("writer_id", SearchDocType.WORKSPACE_POST.getAuthorColumn());
        assertEquals("created_by", SearchDocType.SALES_ORDER.getAuthorColumn());
        assertTrue(SearchDocType.PURCHASE_ORDER.getPartnerNameSql().contains("vendor_name"));
        assertTrue(SearchDocType.SALES_STATEMENT.getPartnerNameSql().contains("customer_name"));
        assertNull(SearchDocType.PURCHASE_REQUEST.getPartnerNameSql());
        assertFalse(SearchDocType.WORK_STANDARD.hasRemark());
        assertFalse(SearchDocType.SALES_DELIVERY_PLAN.hasRemark());
        assertTrue(SearchDocType.SALES_ORDER.hasRemark());
        assertTrue(SearchDocType.BOARD_ARCHIVE.getActiveCondition().contains("ARCHIVE"));
        assertNull(SearchDocType.WORK_STANDARD.getActiveCondition());
    }
}
