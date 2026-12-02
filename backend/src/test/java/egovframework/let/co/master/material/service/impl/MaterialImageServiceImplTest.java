package egovframework.let.co.master.material.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.material.domain.model.MaterialImageContentVO;
import egovframework.let.co.master.material.domain.model.MaterialImageHistoryVO;
import egovframework.let.co.master.material.domain.model.MaterialImageVO;
import egovframework.let.co.master.material.domain.repository.MaterialImageDAO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

class MaterialImageServiceImplTest {
    private static final String BAD_TYPE = "PNG, JPEG, WEBP 형식의 이미지만 등록할 수 있습니다.";
    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0};
    private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 0};
    private static final byte[] WEBP = {'R', 'I', 'F', 'F', 1, 2, 3, 4, 'W', 'E', 'B', 'P', 'V', 'P', '8', ' '};

    private final MaterialImageDAO dao = mock(MaterialImageDAO.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private MaterialImageServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new MaterialImageServiceImpl(dao, history);
        when(dao.selectMaterialCodeForUpdate(anyMap())).thenReturn("000007");
        when(dao.selectMaterialCode(anyMap())).thenReturn("000007");
        when(dao.selectImages(anyMap())).thenReturn(new ArrayList<MaterialImageVO>());
        when(dao.selectMaxSortSeq(anyMap())).thenReturn(0);
        when(dao.insertImage(anyMap())).thenReturn(55L);
        when(dao.selectLoginCodeByUserId(anyMap())).thenReturn("admin");
    }

    private static MockMultipartFile file(String name, String type, byte[] data) {
        return new MockMultipartFile("file", name, type, data);
    }

    private static MaterialImageVO image(long id, String name, int seq) {
        MaterialImageVO vo = new MaterialImageVO();
        vo.setImageId(id);
        vo.setMaterialId(7L);
        vo.setFileName(name);
        vo.setSortSeq(seq);
        return vo;
    }

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void addsPngAndRecordsHistory() throws Exception {
        when(dao.selectImages(anyMap())).thenReturn(new ArrayList<MaterialImageVO>(Arrays.asList(image(1, "a.png", 1))));
        when(dao.selectMaxSortSeq(anyMap())).thenReturn(3);

        MaterialImageVO created = service.addImage(9L, "101", 7L, file("c:\\dir\\b.png", "image/png", PNG));

        assertThat(created.getImageId()).isEqualTo(55L);
        assertThat(created.getFileName()).isEqualTo("b.png");
        assertThat(created.getContentType()).isEqualTo("image/png");
        assertThat(created.getSortSeq()).isEqualTo(4);
        assertThat(created.getFileSize()).isEqualTo(PNG.length);
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass((Class) Map.class);
        verify(dao).insertImage(params.capture());
        assertThat(params.getValue()).containsEntry("tenantId", 9L).containsEntry("materialId", 7L)
                .containsEntry("actor", "101").containsEntry("sortSeq", 4);
        ArgumentCaptor<Object> before = ArgumentCaptor.forClass(Object.class);
        ArgumentCaptor<Object> after = ArgumentCaptor.forClass(Object.class);
        verify(history).recordUpdate(eq(ChangeDoc.MATERIAL), eq(9L), eq("admin"), eq(7L), eq("000007"),
                before.capture(), after.capture());
        assertThat(((MaterialImageHistoryVO) before.getValue()).getImageNames()).isEqualTo("a.png");
        assertThat(((MaterialImageHistoryVO) before.getValue()).getImageCount()).isEqualTo(1);
        assertThat(((MaterialImageHistoryVO) after.getValue()).getImageNames()).isEqualTo("a.png, b.png");
        assertThat(((MaterialImageHistoryVO) after.getValue()).getImageCount()).isEqualTo(2);
    }

    @Test
    void acceptsJpegAndWebp() throws Exception {
        assertThat(service.addImage(9L, "101", 7L, file("a.jpg", "image/jpeg", JPEG)).getContentType()).isEqualTo("image/jpeg");
        assertThat(service.addImage(9L, "101", 7L, file("a.webp", "IMAGE/WEBP", WEBP)).getContentType()).isEqualTo("image/webp");
    }

    @Test
    void usesImageWhenFileNameMissingAndTruncatesLongNames() {
        assertThat(MaterialImageServiceImpl.normalizeFileName(null)).isEqualTo("image");
        assertThat(MaterialImageServiceImpl.normalizeFileName("  /x/ ")).isEqualTo("image");
        StringBuilder longName = new StringBuilder();
        for (int i = 0; i < 300; i++) longName.append('가');
        assertThat(MaterialImageServiceImpl.normalizeFileName("a/" + longName)).hasSize(200);
    }

    @Test
    void rejectsMissingOrEmptyFile() throws Exception {
        assertThatThrownBy(() -> service.addImage(9L, "101", 7L, null))
                .isInstanceOf(IllegalArgumentException.class).hasMessage("이미지 파일을 선택해 주세요.");
        assertThatThrownBy(() -> service.addImage(9L, "101", 7L, file("a.png", "image/png", new byte[0])))
                .isInstanceOf(IllegalArgumentException.class).hasMessage("이미지 파일을 선택해 주세요.");
        verify(dao, never()).insertImage(anyMap());
    }

    @Test
    void rejectsDisallowedDeclaredType() throws Exception {
        assertThatThrownBy(() -> service.addImage(9L, "101", 7L, file("a.gif", "image/gif", PNG)))
                .isInstanceOf(IllegalArgumentException.class).hasMessage(BAD_TYPE);
        assertThatThrownBy(() -> service.addImage(9L, "101", 7L, file("a.png", null, PNG)))
                .isInstanceOf(IllegalArgumentException.class).hasMessage(BAD_TYPE);
        verify(dao, never()).insertImage(anyMap());
    }

    @Test
    void rejectsContentThatIsNotTheDeclaredImageType() throws Exception {
        byte[] text = "<html>not an image</html>".getBytes("UTF-8");
        assertThatThrownBy(() -> service.addImage(9L, "101", 7L, file("a.png", "image/png", text)))
                .isInstanceOf(IllegalArgumentException.class).hasMessage(BAD_TYPE);
        assertThatThrownBy(() -> service.addImage(9L, "101", 7L, file("a.png", "image/png", JPEG)))
                .isInstanceOf(IllegalArgumentException.class).hasMessage(BAD_TYPE);
        byte[] riffWave = {'R', 'I', 'F', 'F', 1, 2, 3, 4, 'W', 'A', 'V', 'E'};
        assertThatThrownBy(() -> service.addImage(9L, "101", 7L, file("a.webp", "image/webp", riffWave)))
                .isInstanceOf(IllegalArgumentException.class).hasMessage(BAD_TYPE);
        verify(dao, never()).insertImage(anyMap());
    }

    @Test
    void rejectsFilesOverThreeMegabytes() throws Exception {
        byte[] big = new byte[3 * 1024 * 1024 + 1];
        System.arraycopy(PNG, 0, big, 0, PNG.length);
        assertThatThrownBy(() -> service.addImage(9L, "101", 7L, file("a.png", "image/png", big)))
                .isInstanceOf(IllegalArgumentException.class).hasMessage("이미지는 3MB 이하만 등록할 수 있습니다.");
        byte[] exact = new byte[3 * 1024 * 1024];
        System.arraycopy(PNG, 0, exact, 0, PNG.length);
        assertThat(service.addImage(9L, "101", 7L, file("a.png", "image/png", exact)).getFileSize())
                .isEqualTo(3 * 1024 * 1024);
    }

    @Test
    void rejectsSixthImage() throws Exception {
        List<MaterialImageVO> five = new ArrayList<MaterialImageVO>();
        for (int i = 1; i <= 5; i++) five.add(image(i, "i" + i + ".png", i));
        when(dao.selectImages(anyMap())).thenReturn(five);
        assertThatThrownBy(() -> service.addImage(9L, "101", 7L, file("a.png", "image/png", PNG)))
                .isInstanceOf(IllegalArgumentException.class).hasMessage("품목당 이미지는 최대 5장까지 등록할 수 있습니다.");
        verify(dao, never()).insertImage(anyMap());
        verify(history, never()).recordUpdate(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void failsWhenMaterialIsMissing() throws Exception {
        when(dao.selectMaterialCodeForUpdate(anyMap())).thenReturn(null);
        assertThatThrownBy(() -> service.addImage(9L, "101", 7L, file("a.png", "image/png", PNG)))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("품목을 찾을 수 없습니다.");
        when(dao.selectMaterialCode(anyMap())).thenReturn(null);
        assertThatThrownBy(() -> service.listImages(9L, 7L)).isInstanceOf(ResponseStatusException.class);
        verify(dao, never()).insertImage(anyMap());
    }

    @Test
    void usesActorWhenLoginCodeLookupFails() throws Exception {
        when(dao.selectLoginCodeByUserId(anyMap())).thenThrow(new IllegalStateException("db"));
        service.addImage(9L, "101", 7L, file("a.png", "image/png", PNG));
        verify(history).recordUpdate(eq(ChangeDoc.MATERIAL), eq(9L), eq("101"), eq(7L), eq("000007"), any(), any());
    }

    @Test
    void validatesTenantAndIds() {
        assertThatThrownBy(() -> service.listImages(null, 7L)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.listImages(9L, 0L)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getImageContent(9L, 7L, null)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void listsImagesInStoredOrder() throws Exception {
        List<MaterialImageVO> rows = Arrays.asList(image(1, "a.png", 1), image(2, "b.png", 2));
        when(dao.selectImages(anyMap())).thenReturn(rows);
        assertThat(service.listImages(9L, 7L)).isSameAs(rows);
    }

    @Test
    void returnsContentOrNotFound() throws Exception {
        MaterialImageContentVO content = new MaterialImageContentVO();
        content.setImageData(PNG);
        content.setContentType("image/png");
        when(dao.selectImageContent(anyMap())).thenReturn(content);
        assertThat(service.getImageContent(9L, 7L, 1L)).isSameAs(content);
        when(dao.selectImageContent(anyMap())).thenReturn(null);
        assertThatThrownBy(() -> service.getImageContent(9L, 7L, 1L)).isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void deletesImageAndRecordsHistory() throws Exception {
        when(dao.selectImages(anyMap())).thenReturn(new ArrayList<MaterialImageVO>(
                Arrays.asList(image(1, "a.png", 1), image(2, "b.png", 2))));
        when(dao.deleteImage(anyMap())).thenReturn(1);

        service.deleteImage(9L, "101", 7L, 2L);

        ArgumentCaptor<Object> before = ArgumentCaptor.forClass(Object.class);
        ArgumentCaptor<Object> after = ArgumentCaptor.forClass(Object.class);
        verify(history).recordUpdate(eq(ChangeDoc.MATERIAL), eq(9L), eq("admin"), eq(7L), eq("000007"),
                before.capture(), after.capture());
        assertThat(((MaterialImageHistoryVO) before.getValue()).getImageNames()).isEqualTo("a.png, b.png");
        assertThat(((MaterialImageHistoryVO) after.getValue()).getImageNames()).isEqualTo("a.png");
        assertThat(((MaterialImageHistoryVO) after.getValue()).getImageCount()).isEqualTo(1);
    }

    @Test
    void deleteOfUnknownImageFailsWithoutHistory() throws Exception {
        when(dao.selectImages(anyMap())).thenReturn(Collections.singletonList(image(1, "a.png", 1)));
        assertThatThrownBy(() -> service.deleteImage(9L, "101", 7L, 2L))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("이미지를 찾을 수 없습니다.");
        verify(dao, never()).deleteImage(anyMap());
        verify(history, never()).recordUpdate(any(), any(), any(), any(), any(), any(), any());
    }
}
