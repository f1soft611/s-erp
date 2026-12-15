package egovframework.let.groupware.activity.service.impl;

import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.activity.domain.model.MyActivityItemVO;
import egovframework.let.groupware.activity.domain.model.MyActivityPageVO;
import egovframework.let.groupware.activity.domain.repository.MyActivityDAO;
import egovframework.let.groupware.activity.service.MyActivityService;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.service.SystemHistoryAccessGuard;

@Service
public class MyActivityServiceImpl implements MyActivityService {
    static final int MAX_LIMIT = 50;
    static final int MAX_RANGE_DAYS = 365;
    static final int EXCERPT_LENGTH = 80;
    private static final List<String> KINDS = Arrays.asList("CHANGE", "COMMENT", "APPROVAL", "REACTION");
    private static final Pattern CURSOR = Pattern.compile("^(\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{1,6})\\|([1-4])\\|(\\d{1,18})$");

    private final MyActivityDAO activityDAO;
    private final SystemHistoryAccessGuard accessGuard;

    public MyActivityServiceImpl(MyActivityDAO activityDAO, SystemHistoryAccessGuard accessGuard) {
        this.activityDAO = activityDAO;
        this.accessGuard = accessGuard;
    }

    @Override
    public MyActivityPageVO list(LoginVO user, String kind, String moduleCd, String from, String to, int limit,
            String before) throws Exception {
        if (limit < 1 || limit > MAX_LIMIT) {
            throw badRequest("조회 건수가 올바르지 않습니다.");
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", user.getTenantId());
        List<String> userIds = new ArrayList<String>();
        userIds.add(user.getId());
        if (StringUtils.hasText(user.getUniqId()) && !user.getUniqId().equals(user.getId())) {
            userIds.add(user.getUniqId());
        }
        params.put("userIds", userIds);
        params.put("limit", limit + 1);
        if (StringUtils.hasText(kind)) {
            if (!KINDS.contains(kind)) {
                throw badRequest("알 수 없는 활동 종류입니다.");
            }
            params.put("kind", kind);
        }
        if (StringUtils.hasText(moduleCd)) {
            if (!knownModules().contains(moduleCd)) {
                throw badRequest("알 수 없는 모듈입니다.");
            }
            params.put("moduleCd", moduleCd);
        }
        applyPeriod(params, from, to);
        applyCursor(params, before);

        List<MyActivityItemVO> rows = activityDAO.selectActivities(params);
        boolean hasNext = rows.size() > limit;
        List<MyActivityItemVO> items = new ArrayList<MyActivityItemVO>(hasNext ? rows.subList(0, limit) : rows);
        Map<String, Boolean> readable = new HashMap<String, Boolean>();
        for (MyActivityItemVO item : items) {
            decorate(user, item, readable);
        }
        MyActivityPageVO page = new MyActivityPageVO();
        page.setItems(items);
        page.setHasNext(hasNext);
        if (hasNext) {
            MyActivityItemVO last = items.get(items.size() - 1);
            page.setNextBefore(last.getOccurredKey() + "|" + last.getSourceOrder() + "|" + last.getSourceId());
        }
        return page;
    }

    private void decorate(LoginVO user, MyActivityItemVO item, Map<String, Boolean> readable) {
        ChangeDoc doc = ChangeDoc.fromName(item.getDocType());
        item.setDocTypeLabel(doc == null ? item.getDocType() : doc.getLabel());
        if (item.getExcerpt() != null) {
            item.setExcerpt(toExcerpt(item.getExcerpt()));
        }
        boolean canOpen = false;
        if (doc != null && !"DELETE".equals(item.getActionCd())) {
            Boolean cached = readable.get(doc.name());
            if (cached == null) {
                cached = isReadable(user, doc);
                readable.put(doc.name(), cached);
            }
            canOpen = cached;
        }
        item.setCanOpen(canOpen);
    }

    private boolean isReadable(LoginVO user, ChangeDoc doc) {
        try {
            accessGuard.requireRead(user, doc.getReadMenuPath());
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private void applyPeriod(Map<String, Object> params, String from, String to) {
        if (!StringUtils.hasText(from) && !StringUtils.hasText(to)) {
            return;
        }
        if (!StringUtils.hasText(from) || !StringUtils.hasText(to)) {
            throw badRequest("시작일과 종료일을 함께 지정해야 합니다.");
        }
        LocalDate fromDate = parseDate(from);
        LocalDate toDate = parseDate(to);
        if (toDate.isBefore(fromDate)) {
            throw badRequest("종료일은 시작일보다 빠를 수 없습니다.");
        }
        if (ChronoUnit.DAYS.between(fromDate, toDate) > MAX_RANGE_DAYS) {
            throw badRequest("조회 기간은 최대 1년까지 가능합니다.");
        }
        params.put("fromAt", Timestamp.valueOf(fromDate.atStartOfDay()));
        params.put("toBefore", Timestamp.valueOf(toDate.plusDays(1).atStartOfDay()));
    }

    private void applyCursor(Map<String, Object> params, String before) {
        if (!StringUtils.hasText(before)) {
            return;
        }
        Matcher matcher = CURSOR.matcher(before);
        if (!matcher.matches()) {
            throw badRequest("이어 보기 위치가 올바르지 않습니다.");
        }
        params.put("cursorAt", matcher.group(1));
        params.put("cursorSource", Integer.valueOf(matcher.group(2)));
        params.put("cursorId", Long.valueOf(matcher.group(3)));
    }

    private static LocalDate parseDate(String value) {
        try {
            return LocalDate.parse(value.trim());
        } catch (DateTimeParseException e) {
            throw badRequest("날짜 형식이 올바르지 않습니다.");
        }
    }

    private static Set<String> knownModules() {
        Set<String> modules = new HashSet<String>();
        for (ChangeDoc doc : ChangeDoc.values()) {
            modules.add(doc.getModuleCd());
        }
        return modules;
    }

    /** 댓글 본문(HTML)을 80자 이내 평문으로 만든다. */
    static String toExcerpt(String html) {
        String text = html.replaceAll("(?is)<(script|style)[^>]*>.*?</\\1>", " ")
                .replaceAll("(?s)<[^>]*>", "")
                .replace("&nbsp;", " ").replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&")
                .replaceAll("\\s+", " ").trim();
        return text.length() > EXCERPT_LENGTH ? text.substring(0, EXCERPT_LENGTH) : text;
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
