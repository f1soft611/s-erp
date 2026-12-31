package egovframework.let.search;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Collections;

import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.search.controller.RelatedDocumentApiController;
import egovframework.let.search.domain.model.RelatedDocumentsVO;
import egovframework.let.search.domain.model.RelatedItemVO;
import egovframework.let.search.domain.model.SearchItemVO;
import egovframework.let.search.service.RelatedDocumentService;

class RelatedDocumentApiControllerTest {
    @Test
    void returnsUpstreamDownstreamAndDepth() throws Exception {
        RelatedDocumentService service = mock(RelatedDocumentService.class);
        when(service.related(any(), eq("SALES_ORDER"), eq(10L))).thenReturn(new RelatedDocumentsVO(Collections.emptyList(),
                Collections.singletonList(new RelatedItemVO(
                        new SearchItemVO(20L, "DOCUMENT", "DN-20", "", "/path"), 1)), false));
        MockMvc mvc = MockMvcBuilders
                .standaloneSetup(new RelatedDocumentApiController(new ResultVoHelper(), service)).build();

        mvc.perform(get("/api/v1/search/related").param("docType", "SALES_ORDER").param("id", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.item.downstream[0].item.title").value("DN-20"))
                .andExpect(jsonPath("$.result.item.downstream[0].depth").value(1))
                .andExpect(jsonPath("$.result.item.truncated").value(false));
    }
}
