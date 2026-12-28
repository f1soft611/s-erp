package egovframework.let.groupware.schedule.service.impl;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.notification.service.NotificationService;
import egovframework.let.groupware.schedule.domain.model.ScheduleListVO;
import egovframework.let.groupware.schedule.domain.model.ScheduleSaveVO;
import egovframework.let.groupware.schedule.domain.model.ScheduleShareVO;
import egovframework.let.groupware.schedule.domain.model.ScheduleVO;
import egovframework.let.groupware.schedule.domain.repository.ScheduleDAO;
import egovframework.let.groupware.schedule.service.ScheduleService;

/** 개인·전사·공유 일정. 전사일정 쓰기는 역할에 부여한 권한만 인정하고 역할코드는 보지 않는다. */
@Service("scheduleService")
public class ScheduleServiceImpl implements ScheduleService {
    private static final String PERSONAL = "PERSONAL";
    private static final String COMPANY = "COMPANY";
    private static final String SHARED = "SHARED";
    private static final List<String> SCOPES = Arrays.asList(PERSONAL, COMPANY, SHARED);
    private static final Pattern TIME = Pattern.compile("([01]\\d|2[0-3]):[0-5]\\d");
    private static final int MAX_DAYS = 62;
    private static final int MAX_SHARES = 100;

    private final ScheduleDAO dao;
    private final NotificationService notificationService;

    public ScheduleServiceImpl(ScheduleDAO dao, NotificationService notificationService) {
        this.dao = dao;
        this.notificationService = notificationService;
    }

    @Override
    @Transactional(readOnly = true)
    public ScheduleListVO list(LoginVO user, String startDate, String endDate) throws Exception {
        long userId = userId(user);
        LocalDate start = date(startDate);
        LocalDate end = date(endDate);
        if (end.isBefore(start) || ChronoUnit.DAYS.between(start, end) >= MAX_DAYS) {
            throw invalid("조회 기간이 올바르지 않습니다.");
        }
        boolean canManageCompany = canManageCompany(user);
        List<ScheduleVO> schedules = dao.selectSchedules(user.getTenantId(), userId, startDate, endDate);
        complete(user.getTenantId(), userId, canManageCompany, schedules);
        return new ScheduleListVO(userId, canManageCompany, schedules);
    }

    @Override
    @Transactional
    public ScheduleVO create(LoginVO user, ScheduleSaveVO input) throws Exception {
        long userId = userId(user);
        validate(input);
        if (COMPANY.equals(input.getScopeCode())) {
            requireCompanyPermission(user);
        }
        List<Long> shares = shareTargets(user.getTenantId(), userId, input, Collections.<Long>emptySet());
        Long scheduleId = dao.insertSchedule(user.getTenantId(), userId, input);
        insertShares(user.getTenantId(), scheduleId, shares);
        notifyShared(user, scheduleId, input, shares);
        return find(user, userId, scheduleId);
    }

    @Override
    @Transactional
    public ScheduleVO update(LoginVO user, long scheduleId, ScheduleSaveVO input) throws Exception {
        long userId = userId(user);
        ScheduleVO current = editable(user, userId, scheduleId);
        validate(input);
        if (!current.getScopeCode().equals(input.getScopeCode())) {
            if (current.getCreatedBy() != userId) {
                throw forbidden("일정 구분은 작성자만 바꿀 수 있습니다.");
            }
            if (COMPANY.equals(input.getScopeCode())) {
                requireCompanyPermission(user);
            }
        }
        Set<Long> existing = new LinkedHashSet<>();
        for (ScheduleShareVO share : dao.selectShares(user.getTenantId(), Collections.singletonList(scheduleId))) {
            existing.add(share.getUserId());
        }
        List<Long> shares = shareTargets(user.getTenantId(), userId, input, existing);
        // 확인한 뒤 다른 사람이 삭제했으면 공유 대상을 다시 넣지 않는다.
        if (dao.updateSchedule(user.getTenantId(), userId, scheduleId, input) == 0) {
            throw notFound();
        }
        dao.deleteShares(user.getTenantId(), scheduleId);
        insertShares(user.getTenantId(), scheduleId, shares);
        List<Long> added = new ArrayList<>(shares);
        added.removeAll(existing);
        notifyShared(user, scheduleId, input, added);
        return find(user, userId, scheduleId);
    }

    @Override
    @Transactional
    public void delete(LoginVO user, long scheduleId) throws Exception {
        editable(user, userId(user), scheduleId);
        dao.deleteShares(user.getTenantId(), scheduleId);
        dao.deleteSchedule(user.getTenantId(), scheduleId);
    }

    private ScheduleVO find(LoginVO user, long userId, long scheduleId) {
        ScheduleVO schedule = dao.selectSchedule(user.getTenantId(), userId, scheduleId);
        if (schedule != null) {
            complete(user.getTenantId(), userId, canManageCompany(user), Collections.singletonList(schedule));
        }
        return schedule;
    }

    /** 볼 수 없는 일정은 404, 볼 수는 있지만 바꿀 수 없으면 403. */
    private ScheduleVO editable(LoginVO user, long userId, long scheduleId) {
        ScheduleVO schedule = dao.selectSchedule(user.getTenantId(), userId, scheduleId);
        if (schedule == null) {
            throw notFound();
        }
        if (COMPANY.equals(schedule.getScopeCode())) {
            requireCompanyPermission(user);
        } else if (schedule.getCreatedBy() != userId) {
            throw forbidden("작성자만 변경할 수 있습니다.");
        }
        return schedule;
    }

    private void complete(Long tenantId, long userId, boolean canManageCompany, List<ScheduleVO> schedules) {
        Map<Long, ScheduleVO> shared = new HashMap<>();
        for (ScheduleVO schedule : schedules) {
            schedule.setEditable(COMPANY.equals(schedule.getScopeCode())
                    ? canManageCompany : schedule.getCreatedBy() == userId);
            if (SHARED.equals(schedule.getScopeCode())) {
                shared.put(schedule.getScheduleId(), schedule);
            }
        }
        if (shared.isEmpty()) {
            return;
        }
        for (ScheduleShareVO share : dao.selectShares(tenantId, new ArrayList<>(shared.keySet()))) {
            ScheduleVO schedule = shared.get(share.getScheduleId());
            if (schedule != null) {
                schedule.getShares().add(share);
            }
        }
    }

    /** 본인·중복을 뺀 공유 대상. 이미 공유한 사람은 퇴직해도 그대로 둘 수 있다. */
    private List<Long> shareTargets(Long tenantId, long userId, ScheduleSaveVO input, Set<Long> existing) {
        if (!SHARED.equals(input.getScopeCode())) {
            return Collections.emptyList();
        }
        Set<Long> targets = new LinkedHashSet<>();
        if (input.getShareUserIds() != null) {
            targets.addAll(input.getShareUserIds());
        }
        targets.remove(null);
        targets.remove(userId);
        if (targets.isEmpty() || targets.size() > MAX_SHARES) {
            throw invalid("공유 대상은 1명 이상 100명 이하로 선택하세요.");
        }
        List<Long> added = new ArrayList<>(targets);
        added.removeAll(existing);
        if (!added.isEmpty() && dao.countActiveUsers(tenantId, added) != added.size()) {
            throw invalid("공유할 수 없는 사용자가 있습니다.");
        }
        return new ArrayList<>(targets);
    }

    private void insertShares(Long tenantId, Long scheduleId, List<Long> userIds) {
        for (Long target : userIds) {
            dao.insertShare(tenantId, scheduleId, target);
        }
    }

    /** 공유 대상에게 알린다. 일정 저장과 같은 트랜잭션이다. */
    private void notifyShared(LoginVO user, Long scheduleId, ScheduleSaveVO input, List<Long> recipients)
            throws Exception {
        if (recipients.isEmpty()) {
            return;
        }
        String when = input.getScheduleDate() + " " + (input.getStartTime() == null ? "종일" : input.getStartTime());
        String author = StringUtils.hasText(user.getName()) ? user.getName() + "님 · " : "";
        String summary = author + when + " · " + input.getTitle();
        for (Long recipient : recipients) {
            notificationService.createEvent(user.getTenantId(), recipient, "SCHEDULE_SHARED", "SCHEDULE",
                    scheduleId, "일정이 공유되었습니다.", summary);
        }
    }

    private void validate(ScheduleSaveVO input) {
        if (input == null || !SCOPES.contains(input.getScopeCode())) {
            throw invalid("일정 구분이 올바르지 않습니다.");
        }
        if (!StringUtils.hasText(input.getTitle()) || input.getTitle().length() > 200) {
            throw invalid("제목은 1~200자로 입력하세요.");
        }
        date(input.getScheduleDate());
        input.setStartTime(blankToNull(input.getStartTime()));
        input.setEndTime(blankToNull(input.getEndTime()));
        String start = input.getStartTime();
        String end = input.getEndTime();
        if ((start == null) != (end == null) || (start != null
                && (!TIME.matcher(start).matches() || !TIME.matcher(end).matches() || end.compareTo(start) <= 0))) {
            throw invalid("시작·종료 시각을 확인하세요.");
        }
        if (input.getPlace() != null && input.getPlace().length() > 200) {
            throw invalid("장소는 200자 이하로 입력하세요.");
        }
        if (input.getContent() != null && input.getContent().length() > 2000) {
            throw invalid("내용은 2000자 이하로 입력하세요.");
        }
    }

    private String blankToNull(String value) {
        return StringUtils.hasText(value) ? value : null;
    }

    private LocalDate date(String value) {
        if (value == null) {
            throw invalid("날짜를 확인하세요.");
        }
        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException exception) {
            throw invalid("날짜를 확인하세요.");
        }
    }

    private boolean canManageCompany(LoginVO user) {
        return dao.countCompanyPermission(user.getTenantId(), user.getId()) > 0;
    }

    private void requireCompanyPermission(LoginVO user) {
        if (!canManageCompany(user)) {
            throw forbidden("전사일정 등록 권한이 없습니다.");
        }
    }

    private ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "일정을 찾을 수 없습니다.");
    }

    private ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private ResponseStatusException forbidden(String message) {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, message);
    }

    private long userId(LoginVO user) {
        if (user != null && user.getTenantId() != null && user.getTenantId() > 0
                && StringUtils.hasText(user.getUniqId()) && user.getUniqId().trim().matches("[1-9][0-9]{0,17}")) {
            return Long.parseLong(user.getUniqId().trim());
        }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.");
    }
}
