package egovframework.let.stock;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/**
 * 재고관리 Mapper XML이 참조하는 자바 타입(resultType·parameterType·type)이 모두 실제 클래스인지 검증한다.
 * 패키지 이동 후 Mapper의 패키지 문자열 오타는 컴파일이 아니라 런타임에만 드러나므로 테스트로 먼저 잡는다.
 *
 * @author S-ERP
 */
class StockMapperTypeReferenceTest {

    private static final Path MAPPER_ROOT = Paths.get("src/main/resources/egovframework/mapper/let/stock");
    private static final Pattern TYPE_ATTR =
            Pattern.compile("\\b(?:resultType|parameterType|type)=\"(egovframework\\.[^\"]+)\"");

    @Test
    void 기초재고_재고현황_재고입출마감_Mapper가_stock_폴더에_있다() {
        String[] expected = {
            "closing/EgovStockClosing_SQL_postgresql.xml",
            "opening/EgovStockOpening_SQL_postgresql.xml",
            "status/EgovStockStatus_SQL_postgresql.xml"
        };
        for (String file : expected) {
            assertTrue(Files.isRegularFile(MAPPER_ROOT.resolve(file)), "이동 대상 Mapper가 없다: " + file);
        }
    }

    @Test
    void 재고_Mapper가_참조하는_모든_타입이_존재한다() throws Exception {
        assertTrue(Files.isDirectory(MAPPER_ROOT), "재고 Mapper 폴더가 없다: " + MAPPER_ROOT);
        List<String> unresolved = new ArrayList<String>();
        int refs = 0;
        for (Path xml : mapperFiles()) {
            String text = new String(Files.readAllBytes(xml), StandardCharsets.UTF_8);
            Matcher m = TYPE_ATTR.matcher(text);
            while (m.find()) {
                refs++;
                try {
                    Class.forName(m.group(1));
                } catch (ClassNotFoundException e) {
                    unresolved.add(xml.getFileName() + " -> " + m.group(1));
                }
            }
        }
        assertTrue(refs > 0, "검사한 타입 참조가 없다");
        assertTrue(unresolved.isEmpty(), "해석되지 않는 타입:\n" + String.join("\n", unresolved));
    }

    @Test
    void 재고_Mapper에_옛_materials_패키지_참조가_없다() throws Exception {
        for (Path xml : mapperFiles()) {
            String text = new String(Files.readAllBytes(xml), StandardCharsets.UTF_8);
            assertFalse(text.contains("let.materials.stock"), xml.getFileName() + " 에 옛 패키지 참조가 남아 있다");
        }
    }

    private static List<Path> mapperFiles() throws IOException {
        try (Stream<Path> s = Files.walk(MAPPER_ROOT)) {
            return s.filter(p -> p.toString().endsWith(".xml")).collect(Collectors.toList());
        }
    }
}
