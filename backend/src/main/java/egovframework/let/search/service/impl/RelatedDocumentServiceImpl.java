package egovframework.let.search.service.impl;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.search.domain.model.BusinessDocumentRowVO;
import egovframework.let.search.domain.model.RelatedDocLink;
import egovframework.let.search.domain.model.RelatedDocumentsVO;
import egovframework.let.search.domain.model.RelatedItemVO;
import egovframework.let.search.domain.model.RelatedLinkVO;
import egovframework.let.search.domain.model.SearchDocType;
import egovframework.let.search.domain.model.SearchItemVO;
import egovframework.let.search.domain.repository.UnifiedSearchDAO;
import egovframework.let.search.service.RelatedDocumentService;
import egovframework.let.system.menus.service.SystemMenuService;

/**
 * 문서의 상위·하위 연결 문서를 찾는다. 방향마다 그 방향으로만 따라가며(형제는 섞지 않는다), 삭제 문서는 경유하지
 * 않고, 읽기 권한이 없는 종류는 표시하지 않되 경유한다. 여러 경로로 이어지면 가장 긴 경로의 깊이에 둔다.
 */
@Service("relatedDocumentService")
public class RelatedDocumentServiceImpl implements RelatedDocumentService {
    private static final int LIMIT = 100;
    private static final Comparator<Node> SIBLING_ORDER =
            Comparator.<Node, SearchDocType>comparing(node -> node.type).thenComparing(node -> node.id);
    private final SystemMenuService menuService;
    private final UnifiedSearchDAO searchDAO;

    public RelatedDocumentServiceImpl(SystemMenuService menuService, UnifiedSearchDAO searchDAO) {
        this.menuService = menuService;
        this.searchDAO = searchDAO;
    }

    @Override
    @Transactional(readOnly = true)
    public RelatedDocumentsVO related(LoginVO user, String docType, long id) throws Exception {
        SearchAccess.requireLogin(user);
        SearchDocType type = null;
        for (SearchDocType candidate : SearchDocType.values()) {
            if (candidate.name().equals(docType)) type = candidate;
        }
        if (type == null || id <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "조회 조건이 올바르지 않습니다.");
        }
        Set<String> readablePaths = SearchAccess.readableMenus(menuService, user).stream()
                .map(SearchItemVO::getPath).collect(Collectors.toSet());
        if (!readablePaths.contains(type.getReadMenuPath())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "조회 권한이 없습니다.");
        }
        Map<Long, BusinessDocumentRowVO> root = headers(user, type, java.util.Collections.singleton(id));
        if (!root.containsKey(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "문서를 찾을 수 없습니다.");
        }
        boolean[] truncated = new boolean[1];
        List<RelatedItemVO> upstream = walk(user, new Node(type, id, root.get(id)), false, readablePaths, truncated);
        List<RelatedItemVO> downstream = walk(user, new Node(type, id, root.get(id)), true, readablePaths, truncated);
        return new RelatedDocumentsVO(upstream, downstream, truncated[0]);
    }

    /** 너비 우선 탐색. 더 깊은 경로로 다시 만난 문서는 깊이를 갱신하고 다시 확장한다(연결이 순환하지 않아 끝난다). */
    private List<RelatedItemVO> walk(LoginVO user, Node start, boolean downstream, Set<String> readablePaths,
            boolean[] truncated) throws Exception {
        Map<String, Node> nodes = new HashMap<>();
        List<Node> frontier = java.util.Collections.singletonList(start);
        for (int depth = 1; !frontier.isEmpty(); depth++) {
            Map<SearchDocType, Map<Long, Node>> byType = new LinkedHashMap<>();
            for (Node node : frontier) {
                byType.computeIfAbsent(node.type, key -> new LinkedHashMap<>()).put(node.id, node);
            }
            // 다음 종류 -> (문서 ID -> 그 문서로 이어진 현재 깊이의 문서)
            Map<SearchDocType, Map<Long, Node>> found = new LinkedHashMap<>();
            for (RelatedDocLink link : RelatedDocLink.values()) {
                Map<Long, Node> sources = byType.get(downstream ? link.getFrom() : link.getTo());
                if (sources == null) continue;
                SearchDocType next = downstream ? link.getTo() : link.getFrom();
                Map<String, Object> params = new HashMap<>();
                params.put("tenantId", user.getTenantId());
                params.put("link", link);
                params.put("downstream", downstream);
                params.put("ids", join(sources.keySet()));
                for (RelatedLinkVO pair : searchDAO.selectRelatedLinks(params)) {
                    Node source = sources.get(downstream ? pair.getFromId() : pair.getToId());
                    if (source != null) {
                        found.computeIfAbsent(next, key -> new LinkedHashMap<>())
                                .putIfAbsent(downstream ? pair.getToId() : pair.getFromId(), source);
                    }
                }
            }
            frontier = new ArrayList<>();
            for (Map.Entry<SearchDocType, Map<Long, Node>> entry : found.entrySet()) {
                SearchDocType type = entry.getKey();
                Set<Long> unseen = entry.getValue().keySet().stream()
                        .filter(id -> !nodes.containsKey(type.name() + id))
                        .collect(Collectors.toCollection(LinkedHashSet::new));
                Map<Long, BusinessDocumentRowVO> rows = unseen.isEmpty()
                        ? java.util.Collections.<Long, BusinessDocumentRowVO>emptyMap() : headers(user, type, unseen);
                for (Map.Entry<Long, Node> next : entry.getValue().entrySet()) {
                    Node node = nodes.get(type.name() + next.getKey());
                    if (node == null) {
                        BusinessDocumentRowVO row = rows.get(next.getKey());
                        if (row == null) continue; // 삭제되었거나 없는 문서
                        node = new Node(type, next.getKey(), row);
                        nodes.put(type.name() + node.id, node);
                    } else {
                        node.parent.children.remove(node);
                    }
                    node.parent = next.getValue();
                    node.parent.children.add(node);
                    frontier.add(node);
                }
            }
        }
        List<RelatedItemVO> items = new ArrayList<>();
        collect(start, 0, readablePaths, items, truncated);
        return items;
    }

    private void collect(Node parent, int depth, Set<String> readablePaths, List<RelatedItemVO> items,
            boolean[] truncated) {
        parent.children.sort(SIBLING_ORDER);
        for (Node node : parent.children) {
            boolean visible = readablePaths.contains(node.type.getReadMenuPath());
            if (visible) {
                if (items.size() >= LIMIT) {
                    truncated[0] = true;
                    return;
                }
                items.add(new RelatedItemVO(BusinessSearchItems.item(node.row, node.type, null), depth + 1));
            }
            collect(node, visible ? depth + 1 : depth, readablePaths, items, truncated);
        }
    }

    private Map<Long, BusinessDocumentRowVO> headers(LoginVO user, SearchDocType type, Set<Long> ids)
            throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("type", type);
        params.put("ids", join(ids));
        return searchDAO.selectDocumentHeaders(params).stream()
                .collect(Collectors.toMap(BusinessDocumentRowVO::getDocId, row -> row, (a, b) -> a));
    }

    private static String join(Set<Long> ids) {
        return ids.stream().map(String::valueOf).collect(Collectors.joining(","));
    }

    private static final class Node {
        private final SearchDocType type;
        private final long id;
        private final BusinessDocumentRowVO row;
        private final List<Node> children = new ArrayList<>();
        private Node parent;

        private Node(SearchDocType type, long id, BusinessDocumentRowVO row) {
            this.type = type;
            this.id = id;
            this.row = row;
        }
    }
}
