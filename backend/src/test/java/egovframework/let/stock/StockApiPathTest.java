package egovframework.let.stock;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;

import egovframework.com.common.service.CommentOwner;
import egovframework.let.system.history.change.service.ChangeDoc;
import org.junit.jupiter.api.Test;
import org.springframework.web.bind.annotation.RequestMapping;

/**
 * 재고관리 모듈(STOCK)의 API 경로와 변경이력·댓글 등록부 경로가 새 모듈 기준인지 검증한다.
 *
 * @author S-ERP
 */
class StockApiPathTest {

    private static String[] mapping(String controllerClassName) throws Exception {
        RequestMapping mapping = Class.forName(controllerClassName).getAnnotation(RequestMapping.class);
        return mapping.value();
    }

    @Test
    void 재고입출마감_API는_stock_경로다() throws Exception {
        assertArrayEquals(new String[] {"/api/v1/stock/closings"},
                mapping("egovframework.let.stock.closing.controller.StockClosingApiController"));
    }

    @Test
    void 기초재고_API는_stock_경로다() throws Exception {
        assertArrayEquals(new String[] {"/api/v1/stock/openings"},
                mapping("egovframework.let.stock.opening.controller.StockOpeningApiController"));
    }

    @Test
    void 재고현황_API는_stock_경로다() throws Exception {
        assertArrayEquals(new String[] {"/api/v1/stock/status"},
                mapping("egovframework.let.stock.status.controller.StockStatusApiController"));
    }

    @Test
    void 기초재고_변경이력은_STOCK_모듈과_새_메뉴_경로를_쓴다() {
        assertEquals("STOCK", ChangeDoc.STOCK_OPENING.getModuleCd());
        assertEquals("/stock/opening-status", ChangeDoc.STOCK_OPENING.getReadMenuPath());
    }

    @Test
    void 기초재고_댓글_소유자는_새_메뉴_경로를_쓴다() {
        assertEquals("/stock/opening-status", CommentOwner.STOCK_OPENING.getMenuPath());
    }
}
