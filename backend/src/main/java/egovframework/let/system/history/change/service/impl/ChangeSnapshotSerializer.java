package egovframework.let.system.history.change.service.impl;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import com.fasterxml.jackson.core.JsonGenerator;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.introspect.AnnotatedMember;
import com.fasterxml.jackson.databind.introspect.JacksonAnnotationIntrospector;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;

import egovframework.let.system.history.change.service.HistoryIgnore;

/**
 * 업무 변경 이력 스냅샷 직렬화. VO 를 JSON 트리로 만들고 민감 키를 제거하며, 변경 여부를 비교한다.
 * <ul>
 * <li>{@link HistoryIgnore} 필드는 제외한다.</li>
 * <li>키 이름(대소문자 무시)에 password, passwd, pwd, token, secret, apikey 가 들어 있으면 모든 깊이에서 제거한다.</li>
 * <li>BigDecimal 은 자릿수를 유지한 숫자, 날짜는 ISO-8601 문자열로 저장한다.</li>
 * </ul>
 * @author S-ERP
 * @since 2026.12.01
 * @version 1.0
 */
final class ChangeSnapshotSerializer {

    private static final List<String> SENSITIVE_KEY_PARTS =
            Arrays.asList("password", "passwd", "pwd", "token", "secret", "apikey");

    /** 변경 여부 비교에서 제외하는 감사 필드(스냅샷에는 그대로 저장된다) */
    private static final Set<String> AUDIT_KEYS = Collections.unmodifiableSet(
            new HashSet<String>(Arrays.asList("createdAt", "createdBy", "updatedAt", "updatedBy")));

    private final ObjectMapper mapper;

    ChangeSnapshotSerializer() {
        ObjectMapper om = new ObjectMapper();
        om.findAndRegisterModules();
        om.disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
        om.disable(SerializationFeature.FAIL_ON_EMPTY_BEANS);
        om.enable(JsonGenerator.Feature.WRITE_BIGDECIMAL_AS_PLAIN);
        om.setNodeFactory(JsonNodeFactory.withExactBigDecimals(true));
        om.setAnnotationIntrospector(new JacksonAnnotationIntrospector() {
            private static final long serialVersionUID = 1L;

            @Override
            public boolean hasIgnoreMarker(AnnotatedMember member) {
                return member.hasAnnotation(HistoryIgnore.class) || super.hasIgnoreMarker(member);
            }
        });
        this.mapper = om;
    }

    /** 객체를 JSON 트리로 만들고 민감 키를 제거한다. 직렬화할 수 없으면 예외를 던진다. */
    JsonNode toTree(Object value) {
        JsonNode tree = mapper.valueToTree(value);
        stripSensitive(tree);
        return tree;
    }

    String toJson(JsonNode tree) throws Exception {
        return mapper.writeValueAsString(tree);
    }

    /** 감사 필드를 제외하고 두 트리가 같은지 비교한다. */
    boolean sameIgnoringAudit(JsonNode before, JsonNode after) {
        return withoutAudit(before).equals(withoutAudit(after));
    }

    private JsonNode withoutAudit(JsonNode node) {
        JsonNode copy = node.deepCopy();
        stripKeys(copy);
        return copy;
    }

    private static void stripKeys(JsonNode node) {
        if (node instanceof ObjectNode) {
            ObjectNode object = (ObjectNode) node;
            object.remove(AUDIT_KEYS);
            Iterator<Map.Entry<String, JsonNode>> it = object.fields();
            while (it.hasNext()) {
                stripKeys(it.next().getValue());
            }
        } else if (node instanceof ArrayNode) {
            for (JsonNode child : node) {
                stripKeys(child);
            }
        }
    }

    private static void stripSensitive(JsonNode node) {
        if (node instanceof ObjectNode) {
            ObjectNode object = (ObjectNode) node;
            Iterator<Map.Entry<String, JsonNode>> it = object.fields();
            while (it.hasNext()) {
                Map.Entry<String, JsonNode> entry = it.next();
                if (isSensitive(entry.getKey())) {
                    it.remove();
                } else {
                    stripSensitive(entry.getValue());
                }
            }
        } else if (node instanceof ArrayNode) {
            for (JsonNode child : node) {
                stripSensitive(child);
            }
        }
    }

    private static boolean isSensitive(String key) {
        String lower = key.toLowerCase(Locale.ROOT);
        for (String part : SENSITIVE_KEY_PARTS) {
            if (lower.contains(part)) {
                return true;
            }
        }
        return false;
    }
}
