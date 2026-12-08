package egovframework.let.co.master.material.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.session.Configuration;
import org.egovframe.rte.fdl.idgnr.EgovIdGnrService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.invocation.InvocationOnMock;
import org.mockito.stubbing.Answer;

import egovframework.let.co.master.classification.domain.repository.ClassificationDAO;
import egovframework.let.co.master.classification.service.ClassificationSelectionValidator;
import egovframework.let.co.master.material.domain.model.MaterialInfoBatchChangeSetVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoBatchSaveRequestVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoChangeVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoSaveRequestVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoSearchCondition;
import egovframework.let.co.master.material.domain.model.MaterialInfoVO;
import egovframework.let.co.master.material.domain.repository.MaterialInfoDAO;
import egovframework.let.co.master.material.service.MaterialInfoService;
import egovframework.let.system.policies.service.SystemPolicyService;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

@ExtendWith(MockitoExtension.class)
class MaterialInfoHierarchyTest {
    @Mock MaterialInfoDAO dao;
    @Mock EgovIdGnrService generator;
    @Mock ClassificationDAO classificationDao;
    @Mock SystemPolicyService systemPolicyService;
    MaterialInfoServiceImpl service;
    final Map<Long, MaterialInfoVO> stored = new HashMap<Long, MaterialInfoVO>();

    @BeforeEach
    void setup() throws Exception {
        service = new MaterialInfoServiceImpl(dao, generator, new ClassificationSelectionValidator(classificationDao),
                systemPolicyService, org.mockito.Mockito.mock(SystemChangeHistoryService.class));
        stored.clear();
    }

    private MaterialInfoVO material(Long id, String code, String type, Long parentId, String useAt, Integer childCount) {
        MaterialInfoVO row = new MaterialInfoVO();
        row.setMaterialId(id);
        row.setMaterialCode(code);
        row.setMaterialTypeCode(type);
        // 반제품 고정값은 품군으로 둔다: 이 파일의 반제품 픽스처는 전부 상위 품목(품군) 후보로 쓰인다.
        if ("SEMI".equals(type)) row.setMaterialDivisionCode("GROUP");
        if (parentId != null) row.setParentMaterialId(parentId);
        row.setUseAt(useAt);
        row.setChildCount(childCount);
        stored.put(id, row);
        return row;
    }

    private void stubLookup() throws Exception {
        when(dao.selectMaterialById(anyMap())).thenAnswer(new Answer<MaterialInfoVO>() {
            @Override
            public MaterialInfoVO answer(InvocationOnMock invocation) {
                Map<String, Object> params = invocation.getArgument(0);
                return stored.get((Long) params.get("materialId"));
            }
        });
    }

    private MaterialInfoSaveRequestVO payload(String type) {
        MaterialInfoSaveRequestVO p = new MaterialInfoSaveRequestVO();
        p.setMaterialName("맛있는 생초콜릿");
        p.setMaterialTypeCode(type);
        // 품목구분은 반제품·제품에서 필수라, 다른 걸 검증하는 테스트가 막히지 않도록 무난한 기본값을 채운다.
        if ("SEMI".equals(type)) p.setMaterialDivisionCode("GROUP");
        if ("PRODUCT".equals(type)) p.setMaterialDivisionCode("ETC");
        return p;
    }

    private Map<String, Object> captureInsert() throws Exception {
        ArgumentCaptor<Map<String, Object>> captured = ArgumentCaptor.forClass(Map.class);
        verify(dao).insertMaterial(captured.capture());
        return captured.getValue();
    }

    private void stubInsert() throws Exception {
        when(dao.selectMaterialIdByCode(anyMap())).thenReturn(null);
        when(generator.getNextStringId()).thenReturn("000104");
        when(dao.insertMaterial(anyMap())).thenReturn(104L);
        material(104L, "000104", "PRODUCT", null, "Y", 0);
    }

    // ---- 목록: 상위 품목 동반 반환 ----

    @Test
    void listWithAncestorsAddsMissingParentsAsContextOnlyInCodeOrder() throws Exception {
        MaterialInfoVO child = material(3L, "000003", "PRODUCT", 1L, "Y", 0);
        MaterialInfoVO other = material(9L, "000009", "RAW", null, "Y", 0);
        MaterialInfoVO parent = material(1L, "000001", "SEMI", null, "Y", 1);
        when(dao.selectMaterialList(anyMap())).thenReturn(Arrays.asList(child, other));
        when(dao.selectMaterialsByIds(anyMap())).thenReturn(Collections.singletonList(parent));
        MaterialInfoSearchCondition condition = new MaterialInfoSearchCondition();
        condition.setIncludeAncestors(true);

        List<MaterialInfoVO> rows = service.listMaterials(9L, condition);

        assertThat(rows).extracting(MaterialInfoVO::getMaterialCode).containsExactly("000001", "000003", "000009");
        assertThat(parent.isContextOnly()).isTrue();
        assertThat(child.isContextOnly()).isFalse();
        ArgumentCaptor<Map<String, Object>> captured = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectMaterialsByIds(captured.capture());
        assertThat(captured.getValue()).containsEntry("tenantId", 9L).containsEntry("materialIds", Arrays.asList(1L));
    }

    @Test
    void listDoesNotAddAncestorsByDefaultOrWhenAlreadyPresent() throws Exception {
        MaterialInfoVO parent = material(1L, "000001", "SEMI", null, "Y", 1);
        MaterialInfoVO child = material(3L, "000003", "PRODUCT", 1L, "Y", 0);
        when(dao.selectMaterialList(anyMap())).thenReturn(Arrays.asList(parent, child));

        assertThat(service.listMaterials(9L, new MaterialInfoSearchCondition())).containsExactly(parent, child);
        MaterialInfoSearchCondition withAncestors = new MaterialInfoSearchCondition();
        withAncestors.setIncludeAncestors(true);
        assertThat(service.listMaterials(9L, withAncestors)).containsExactly(parent, child);
        verify(dao, never()).selectMaterialsByIds(anyMap());
        assertThat(parent.isContextOnly()).isFalse();
    }

    @Test
    void listWithAncestorsAddsChildrenOfMatchedParentsAsContextOnly() throws Exception {
        MaterialInfoVO parent = material(1L, "000001", "SEMI", null, "Y", 2);
        parent.setParentAt("Y");
        MaterialInfoVO matchedChild = material(3L, "000003", "PRODUCT", 1L, "Y", 0);
        MaterialInfoVO unmatchedChild = material(4L, "000004", "GOODS", 1L, "N", 0);
        MaterialInfoVO plain = material(9L, "000009", "RAW", null, "Y", 0);
        when(dao.selectMaterialList(anyMap())).thenReturn(Arrays.asList(parent, matchedChild, plain));
        when(dao.selectChildrenByParentIds(anyMap())).thenReturn(Arrays.asList(matchedChild, unmatchedChild));
        MaterialInfoSearchCondition condition = new MaterialInfoSearchCondition();
        condition.setIncludeAncestors(true);

        List<MaterialInfoVO> rows = service.listMaterials(9L, condition);

        assertThat(rows).extracting(MaterialInfoVO::getMaterialCode).containsExactly("000001", "000003", "000004", "000009");
        assertThat(unmatchedChild.isContextOnly()).isTrue();
        assertThat(matchedChild.isContextOnly()).isFalse();
        assertThat(parent.isContextOnly()).isFalse();
        ArgumentCaptor<Map<String, Object>> captured = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectChildrenByParentIds(captured.capture());
        assertThat(captured.getValue()).containsEntry("tenantId", 9L).containsEntry("parentIds", Arrays.asList(1L));
        verify(dao, never()).selectMaterialsByIds(anyMap());
    }

    @Test
    void listWithAncestorsDoesNotAddSiblingsOfAMatchedChildOrQueryChildrenWithoutParents() throws Exception {
        MaterialInfoVO child = material(3L, "000003", "PRODUCT", 1L, "Y", 0);
        MaterialInfoVO parent = material(1L, "000001", "SEMI", null, "Y", 2);
        parent.setParentAt("Y");
        when(dao.selectMaterialList(anyMap())).thenReturn(Collections.singletonList(child));
        when(dao.selectMaterialsByIds(anyMap())).thenReturn(Collections.singletonList(parent));
        MaterialInfoSearchCondition condition = new MaterialInfoSearchCondition();
        condition.setIncludeAncestors(true);

        List<MaterialInfoVO> rows = service.listMaterials(9L, condition);

        assertThat(rows).extracting(MaterialInfoVO::getMaterialCode).containsExactly("000001", "000003");
        assertThat(parent.isContextOnly()).isTrue();
        verify(dao, never()).selectChildrenByParentIds(anyMap());
    }

    @Test
    void listFiltersByUseAtAndRejectsOtherValues() throws Exception {
        when(dao.selectMaterialList(anyMap())).thenReturn(Collections.<MaterialInfoVO>emptyList());
        MaterialInfoSearchCondition condition = new MaterialInfoSearchCondition();
        condition.setUseAt(" N ");
        service.listMaterials(9L, condition);
        ArgumentCaptor<Map<String, Object>> captured = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectMaterialList(captured.capture());
        assertThat(captured.getValue()).containsEntry("useAt", "N");

        condition.setUseAt("X");
        assertThatThrownBy(() -> service.listMaterials(9L, condition)).hasMessageContaining("사용 여부");
    }

    // ---- 등록 ----

    @Test
    void createsAChildUnderASemiProductAndDefaultsToUsed() throws Exception {
        material(1L, "000001", "SEMI", null, "Y", 0);
        stubLookup();
        stubInsert();
        MaterialInfoSaveRequestVO p = payload("PRODUCT");
        p.setParentMaterialId(1L);

        service.createMaterial(9L, "101", p);

        assertThat(captureInsert()).containsEntry("parentMaterialId", 1L).containsEntry("useAt", "Y")
                .containsEntry("materialCode", "000104");
        ArgumentCaptor<Map<String, Object>> marked = ArgumentCaptor.forClass(Map.class);
        verify(dao).updateParentAt(marked.capture());
        assertThat(marked.getValue()).containsEntry("tenantId", 9L).containsEntry("materialId", 1L);
    }

    @Test
    void doesNotTouchParentAtForAStandaloneItem() throws Exception {
        stubLookup();
        stubInsert();

        service.createMaterial(9L, "101", payload("SEMI"));

        verify(dao, never()).updateParentAt(anyMap());
    }

    @Test
    void createsAChildAccountOfProductGoodsOrSemiUnderASemiParent() throws Exception {
        for (String childType : new String[] {"PRODUCT", "GOODS", "SEMI"}) {
            stored.clear();
            org.mockito.Mockito.reset(dao);
            material(1L, "000001", "SEMI", null, "Y", 0);
            stubLookup();
            stubInsert();
            MaterialInfoSaveRequestVO p = payload(childType);
            p.setParentMaterialId(1L);

            service.createMaterial(9L, "101", p);

            assertThat(captureInsert()).containsEntry("materialTypeCode", childType);
        }
    }

    @Test
    void parentAtIsNeverTakenFromTheRequest() throws Exception {
        material(1L, "000001", "SEMI", null, "Y", 0);
        stubLookup();
        stubInsert();
        MaterialInfoSaveRequestVO p = payload("PRODUCT");
        p.setParentMaterialId(1L);

        service.createMaterial(9L, "101", p);

        assertThat(captureInsert()).doesNotContainKey("parentAt");
    }

    @Test
    void createsAStandaloneItemWithAnyAccountWithoutAParent() throws Exception {
        stubLookup();
        stubInsert();

        service.createMaterial(9L, "101", payload("RAW"));

        assertThat(captureInsert()).containsEntry("parentMaterialId", null).containsEntry("useAt", "Y");
    }

    @Test
    void rejectsAChildWhoseParentIsMissingOrAlreadyAChild() throws Exception {
        material(2L, "000002", "PRODUCT", 1L, "Y", 0);
        stubLookup();
        MaterialInfoSaveRequestVO missing = payload("PRODUCT");
        missing.setParentMaterialId(77L);
        assertThatThrownBy(() -> service.createMaterial(9L, "101", missing)).hasMessage("품군을 찾을 수 없습니다.");
        MaterialInfoSaveRequestVO deeper = payload("PRODUCT");
        deeper.setParentMaterialId(2L);
        assertThatThrownBy(() -> service.createMaterial(9L, "101", deeper))
                .hasMessage("품규 아래에는 품규를 둘 수 없습니다.");
        verify(dao, never()).insertMaterial(anyMap());
    }

    @Test
    void rejectsChildAccountsOutsideSemiProductGoodsAndParentsThatAreNotSemi() throws Exception {
        material(1L, "000001", "SEMI", null, "Y", 0);
        material(5L, "000005", "RAW", null, "Y", 0);
        material(6L, "000006", "PRODUCT", null, "Y", 0);
        material(7L, "000007", "GOODS", null, "Y", 0);
        stubLookup();
        MaterialInfoSaveRequestVO rawChild = payload("RAW");
        rawChild.setParentMaterialId(1L);
        assertThatThrownBy(() -> service.createMaterial(9L, "101", rawChild))
                .hasMessage("품규는 반제품·제품·상품만 가능합니다.");
        for (long parentId : new long[] {5L, 6L, 7L}) {
            MaterialInfoSaveRequestVO child = payload("PRODUCT");
            child.setParentMaterialId(parentId);
            assertThatThrownBy(() -> service.createMaterial(9L, "101", child))
                    .hasMessage("품군은 반제품만 가능합니다.");
        }
        verify(dao, never()).insertMaterial(anyMap());
        verify(dao, never()).updateParentAt(anyMap());
    }

    @Test
    void refusesAGoodsOrProductParentButAcceptsAGoodsChildUnderASemiParent() throws Exception {
        material(1L, "000001", "GOODS", null, "Y", 0);
        material(2L, "000002", "SEMI", null, "Y", 0);
        stubLookup();
        MaterialInfoSaveRequestVO underGoods = payload("GOODS");
        underGoods.setParentMaterialId(1L);
        assertThatThrownBy(() -> service.createMaterial(9L, "101", underGoods))
                .hasMessage("품군은 반제품만 가능합니다.");
        verify(dao, never()).insertMaterial(anyMap());

        stubInsert();
        MaterialInfoSaveRequestVO goodsChild = payload("GOODS");
        goodsChild.setParentMaterialId(2L);

        service.createMaterial(9L, "101", goodsChild);

        assertThat(captureInsert()).containsEntry("parentMaterialId", 2L).containsEntry("materialTypeCode", "GOODS");
    }

    @Test
    void rejectsAChildUnderADisusedParent() throws Exception {
        material(1L, "000001", "SEMI", null, "N", 0);
        stubLookup();
        MaterialInfoSaveRequestVO p = payload("PRODUCT");
        p.setParentMaterialId(1L);

        assertThatThrownBy(() -> service.createMaterial(9L, "101", p))
                .hasMessage("미사용 품군 아래에는 품규를 등록할 수 없습니다.");
    }

    // ---- 품목구분 ----

    @Test
    void requiresMaterialDivisionForSemiAndProductOnly() throws Exception {
        stubLookup();
        stubInsert();

        MaterialInfoSaveRequestVO semiNoDivision = payload("SEMI");
        semiNoDivision.setMaterialDivisionCode(null);
        assertThatThrownBy(() -> service.createMaterial(9L, "101", semiNoDivision)).hasMessage("품목구분은 필수입니다.");

        MaterialInfoSaveRequestVO semiWrongDivision = payload("SEMI");
        semiWrongDivision.setMaterialDivisionCode("SPEC");
        assertThatThrownBy(() -> service.createMaterial(9L, "101", semiWrongDivision))
                .hasMessage("반제품의 품목구분은 품군 또는 기타만 가능합니다.");

        MaterialInfoSaveRequestVO productNoDivision = payload("PRODUCT");
        productNoDivision.setMaterialDivisionCode("");
        assertThatThrownBy(() -> service.createMaterial(9L, "101", productNoDivision)).hasMessage("품목구분은 필수입니다.");

        MaterialInfoSaveRequestVO productWrongDivision = payload("PRODUCT");
        productWrongDivision.setMaterialDivisionCode("GROUP");
        assertThatThrownBy(() -> service.createMaterial(9L, "101", productWrongDivision))
                .hasMessage("제품의 품목구분은 품규·셋트·기타만 가능합니다.");

        MaterialInfoSaveRequestVO rawWithDivision = payload("RAW");
        rawWithDivision.setMaterialDivisionCode("SET");
        assertThatThrownBy(() -> service.createMaterial(9L, "101", rawWithDivision))
                .hasMessage("이 품목계정에는 기타 외의 품목구분을 지정할 수 없습니다.");

        // 반제품·제품은 각각 품군/기타, 품규·셋트·기타가 통과하고, 그 외 계정은 비워 두거나 기타만 허용된다.
        service.createMaterial(9L, "101", payload("SEMI"));
        MaterialInfoSaveRequestVO product = payload("PRODUCT");
        product.setMaterialDivisionCode("SPEC");
        service.createMaterial(9L, "101", product);
        MaterialInfoSaveRequestVO rawEtc = payload("RAW");
        rawEtc.setMaterialDivisionCode("ETC");
        service.createMaterial(9L, "101", rawEtc);
    }

    @Test
    void acceptsAParentOnlyWhenItsMaterialDivisionIsGroup() throws Exception {
        MaterialInfoVO semiEtc = material(1L, "000001", "SEMI", null, "Y", 0);
        semiEtc.setMaterialDivisionCode("ETC");
        stubLookup();
        MaterialInfoSaveRequestVO child = payload("PRODUCT");
        child.setParentMaterialId(1L);

        assertThatThrownBy(() -> service.createMaterial(9L, "101", child))
                .hasMessage("품목구분이 품군인 반제품만 상위 품목(품군)으로 지정할 수 있습니다.");
        verify(dao, never()).insertMaterial(anyMap());
    }

    @Test
    void refusesToChangeAParentsDivisionAwayFromGroupWhileItHasChildren() throws Exception {
        material(1L, "000001", "SEMI", null, "Y", 2);
        stubLookup();

        MaterialInfoSaveRequestVO etc = payload("SEMI");
        etc.setMaterialDivisionCode("ETC");
        assertThatThrownBy(() -> service.updateMaterial(9L, "101", 1L, etc))
                .hasMessage("품규가 있는 품군의 품목구분은 품군이어야 합니다.");
        verify(dao, never()).updateMaterial(anyMap());
    }

    @Test
    void rejectsAnUnknownUseAtValue() throws Exception {
        MaterialInfoSaveRequestVO p = payload("RAW");
        p.setUseAt("maybe");

        assertThatThrownBy(() -> service.createMaterial(9L, "101", p)).hasMessage("사용 여부는 Y 또는 N이어야 합니다.");
    }

    // ---- 수정 ----

    private Map<String, Object> captureUpdate() throws Exception {
        ArgumentCaptor<Map<String, Object>> captured = ArgumentCaptor.forClass(Map.class);
        verify(dao).updateMaterial(captured.capture());
        return captured.getValue();
    }

    @Test
    void rejectsChangingTheParentButAllowsTheSameOrOmittedParent() throws Exception {
        material(1L, "000001", "SEMI", null, "Y", 1);
        material(2L, "000002", "PRODUCT", 1L, "Y", 0);
        material(3L, "000003", "SEMI", null, "Y", 0);
        stubLookup();
        when(dao.updateMaterial(anyMap())).thenReturn(1);

        MaterialInfoSaveRequestVO moved = payload("PRODUCT");
        moved.setParentMaterialId(3L);
        assertThatThrownBy(() -> service.updateMaterial(9L, "101", 2L, moved)).hasMessage("품군은 변경할 수 없습니다.");
        MaterialInfoSaveRequestVO detached = payload("PRODUCT");
        detached.setParentMaterialId(null);
        assertThatThrownBy(() -> service.updateMaterial(9L, "101", 2L, detached)).hasMessage("품군은 변경할 수 없습니다.");
        MaterialInfoSaveRequestVO attached = payload("SEMI");
        attached.setParentMaterialId(1L);
        assertThatThrownBy(() -> service.updateMaterial(9L, "101", 3L, attached)).hasMessage("품군은 변경할 수 없습니다.");
        verify(dao, never()).updateMaterial(anyMap());

        MaterialInfoSaveRequestVO same = payload("PRODUCT");
        same.setParentMaterialId(1L);
        service.updateMaterial(9L, "101", 2L, same);
        service.updateMaterial(9L, "101", 2L, payload("PRODUCT"));
        ArgumentCaptor<Map<String, Object>> captured = ArgumentCaptor.forClass(Map.class);
        verify(dao, org.mockito.Mockito.times(2)).updateMaterial(captured.capture());
        assertThat(captured.getAllValues().get(0)).doesNotContainKey("parentMaterialId");
    }

    @Test
    void keepsRelatedItemsInsideTheAllowedAccounts() throws Exception {
        material(1L, "000001", "SEMI", null, "Y", 2);
        material(2L, "000002", "PRODUCT", 1L, "Y", 0);
        material(8L, "000008", "RAW", null, "Y", 0);
        stubLookup();
        when(dao.updateMaterial(anyMap())).thenReturn(1);

        assertThatThrownBy(() -> service.updateMaterial(9L, "101", 1L, payload("RAW")))
                .hasMessage("품규가 있는 품군의 계정은 반제품이어야 합니다.");
        assertThatThrownBy(() -> service.updateMaterial(9L, "101", 1L, payload("PRODUCT")))
                .hasMessage("품규가 있는 품군의 계정은 반제품이어야 합니다.");
        assertThatThrownBy(() -> service.updateMaterial(9L, "101", 2L, payload("SUB")))
                .hasMessage("품규의 계정은 반제품·제품·상품만 선택할 수 있습니다.");
        service.updateMaterial(9L, "101", 2L, payload("SEMI"));
        service.updateMaterial(9L, "101", 8L, payload("SUPPLY"));
        verify(dao, org.mockito.Mockito.times(2)).updateMaterial(anyMap());
    }

    @Test
    void refusesToDisuseAParentThatStillHasUsedChildren() throws Exception {
        material(1L, "000001", "SEMI", null, "Y", 2);
        stubLookup();
        when(dao.selectActiveChildCount(anyMap())).thenReturn(1L);
        MaterialInfoSaveRequestVO p = payload("SEMI");
        p.setUseAt("N");

        assertThatThrownBy(() -> service.updateMaterial(9L, "101", 1L, p))
                .hasMessage("사용 중인 품규가 있는 품군은 미사용으로 바꿀 수 없습니다.");
        verify(dao, never()).updateMaterial(anyMap());
    }

    @Test
    void disusesAParentWhenNoUsedChildRemainsAndKeepsUseAtWhenOmitted() throws Exception {
        material(1L, "000001", "SEMI", null, "Y", 2);
        material(4L, "000004", "RAW", null, "N", 0);
        stubLookup();
        when(dao.selectActiveChildCount(anyMap())).thenReturn(0L);
        when(dao.updateMaterial(anyMap())).thenReturn(1);
        MaterialInfoSaveRequestVO off = payload("SEMI");
        off.setUseAt("N");
        service.updateMaterial(9L, "101", 1L, off);
        service.updateMaterial(9L, "101", 4L, payload("RAW"));

        ArgumentCaptor<Map<String, Object>> captured = ArgumentCaptor.forClass(Map.class);
        verify(dao, org.mockito.Mockito.times(2)).updateMaterial(captured.capture());
        assertThat(captured.getAllValues().get(0)).containsEntry("useAt", "N");
        assertThat(captured.getAllValues().get(1)).containsEntry("useAt", "N");
    }

    @Test
    void refusesToReuseAChildWhoseParentIsDisused() throws Exception {
        material(1L, "000001", "SEMI", null, "N", 1);
        material(2L, "000002", "PRODUCT", 1L, "N", 0);
        stubLookup();
        MaterialInfoSaveRequestVO p = payload("PRODUCT");
        p.setUseAt("Y");

        assertThatThrownBy(() -> service.updateMaterial(9L, "101", 2L, p))
                .hasMessage("미사용 품군의 품규는 사용으로 바꿀 수 없습니다.");
    }

    // ---- 일괄 저장 순서 ----

    private MaterialInfoChangeVO change(String id, Long parentId, String useAt) {
        MaterialInfoChangeVO row = new MaterialInfoChangeVO();
        row.setMaterialId(id);
        row.setMaterialCode("0000" + id);
        row.setMaterialName("품목 " + id);
        row.setMaterialTypeCode("SEMI");
        if (parentId != null) row.setParentMaterialId(parentId);
        row.setUseAt(useAt);
        return row;
    }

    private MaterialInfoBatchSaveRequestVO updates(MaterialInfoChangeVO... rows) {
        MaterialInfoBatchChangeSetVO changes = new MaterialInfoBatchChangeSetVO();
        changes.setInsertedRows(new ArrayList<MaterialInfoChangeVO>());
        changes.setUpdatedRows(new ArrayList<MaterialInfoChangeVO>(Arrays.asList(rows)));
        MaterialInfoBatchSaveRequestVO request = new MaterialInfoBatchSaveRequestVO();
        request.setMaterials(changes);
        return request;
    }

    @Test
    void batchDisusesChildrenBeforeTheirParentAndReusesParentsFirst() throws Exception {
        MaterialInfoService materials = mock(MaterialInfoService.class);
        MaterialInfoBatchServiceImpl batch = new MaterialInfoBatchServiceImpl(materials);
        when(materials.updateMaterial(eq(9L), eq("101"), any(Long.class), any(MaterialInfoSaveRequestVO.class)))
                .thenReturn(new MaterialInfoVO());

        batch.saveBatch(9L, "101", updates(change("1", null, "N"), change("2", 1L, "N")));
        InOrder disuse = inOrder(materials);
        disuse.verify(materials).updateMaterial(eq(9L), eq("101"), eq(2L), any(MaterialInfoSaveRequestVO.class));
        disuse.verify(materials).updateMaterial(eq(9L), eq("101"), eq(1L), any(MaterialInfoSaveRequestVO.class));

        MaterialInfoService reuse = mock(MaterialInfoService.class);
        MaterialInfoBatchServiceImpl reuseBatch = new MaterialInfoBatchServiceImpl(reuse);
        when(reuse.updateMaterial(eq(9L), eq("101"), any(Long.class), any(MaterialInfoSaveRequestVO.class)))
                .thenReturn(new MaterialInfoVO());
        reuseBatch.saveBatch(9L, "101", updates(change("4", 3L, "Y"), change("3", null, "Y")));
        InOrder reuseOrder = inOrder(reuse);
        reuseOrder.verify(reuse).updateMaterial(eq(9L), eq("101"), eq(3L), any(MaterialInfoSaveRequestVO.class));
        reuseOrder.verify(reuse).updateMaterial(eq(9L), eq("101"), eq(4L), any(MaterialInfoSaveRequestVO.class));
    }

    // ---- 매퍼 ----

    @Test
    void mapperDeclaresTheHierarchyStatementsAndColumns() throws Exception {
        String resource = "egovframework/mapper/let/co/master/material/MaterialInfo_SQL_postgresql.xml";
        Configuration configuration = new Configuration();
        try (InputStream stream = getClass().getClassLoader().getResourceAsStream(resource)) {
            assertThat(stream).isNotNull();
            new XMLMapperBuilder(stream, configuration, resource, configuration.getSqlFragments()).parse();
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 9L);
        params.put("materialIds", Arrays.asList(1L, 2L));
        params.put("useAt", "Y");
        String byIds = configuration.getMappedStatement("MaterialInfoDAO.selectMaterialsByIds").getBoundSql(params)
                .getSql().replaceAll("\\s+", " ");
        assertThat(byIds.replace(" ", "")).contains("material_idIN(?,?)", "parent_material_id", "use_at", "parent_at");
        String list = configuration.getMappedStatement("MaterialInfoDAO.selectMaterialList").getBoundSql(params)
                .getSql().replaceAll("\\s+", " ");
        assertThat(list).contains("AND use_at = ?", "AS parent_material_code", "AS child_count", "parent_at");
        assertThat(configuration.getMappedStatement("MaterialInfoDAO.selectActiveChildCount").getBoundSql(params)
                .getSql().replaceAll("\\s+", " ")).contains("parent_material_id = ?", "use_at = 'Y'");
        String insert = configuration.getMappedStatement("MaterialInfoDAO.insertMaterial").getBoundSql(params)
                .getSql().replaceAll("\\s+", " ");
        assertThat(insert).contains("parent_material_id, use_at").doesNotContain("parent_at");
        String update = configuration.getMappedStatement("MaterialInfoDAO.updateMaterial").getBoundSql(params)
                .getSql().replaceAll("\\s+", " ");
        assertThat(update).contains("use_at = ?").doesNotContain("parent_material_id =").doesNotContain("parent_at");
        String parentAt = configuration.getMappedStatement("MaterialInfoDAO.updateParentAt").getBoundSql(params)
                .getSql().replaceAll("\\s+", " ");
        assertThat(parentAt).contains("SET parent_at = 'Y'", "material_id = ?", "parent_at <> 'Y'");
    }
}
