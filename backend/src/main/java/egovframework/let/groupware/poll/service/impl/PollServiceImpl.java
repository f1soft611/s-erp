package egovframework.let.groupware.poll.service.impl;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.poll.domain.model.PollAnswerRowVO;
import egovframework.let.groupware.poll.domain.model.PollAnswerVO;
import egovframework.let.groupware.poll.domain.model.PollOptionVO;
import egovframework.let.groupware.poll.domain.model.PollOwnerAccessVO;
import egovframework.let.groupware.poll.domain.model.PollQuestionVO;
import egovframework.let.groupware.poll.domain.model.PollResponseRowVO;
import egovframework.let.groupware.poll.domain.model.PollResponseSaveVO;
import egovframework.let.groupware.poll.domain.model.PollSaveVO;
import egovframework.let.groupware.poll.domain.model.PollSyncVO;
import egovframework.let.groupware.poll.domain.model.PollTextAnswerVO;
import egovframework.let.groupware.poll.domain.model.PollVO;
import egovframework.let.groupware.poll.domain.repository.PollDAO;
import egovframework.let.groupware.poll.service.PollOwnerPolicy;
import egovframework.let.groupware.poll.service.PollService;

@Service("pollService")
public class PollServiceImpl extends EgovAbstractServiceImpl implements PollService {
    static final String VOTE = "VOTE";
    static final String SURVEY = "SURVEY";
    static final String SINGLE = "SINGLE";
    static final String MULTIPLE = "MULTIPLE";
    static final String TEXT = "TEXT";
    static final String LOCKED_CHANGE = "응답이 있는 투표·설문은 종료일시만 변경할 수 있습니다.";
    static final String LOCKED_DELETE = "응답이 있는 투표·설문은 삭제할 수 없습니다.";
    static final String REQUIRED_ANSWER = "필수 문항에 응답해 주세요.";

    private static final int MAX_OWNER_IDS = 50;
    private static final int MAX_POLLS = 10;
    private static final int MAX_TITLE = 200;
    private static final int MAX_QUESTION_TEXT = 300;
    private static final int MAX_QUESTIONS = 30;
    private static final int MIN_OPTIONS = 2;
    private static final int MAX_OPTIONS = 20;
    private static final int MAX_OPTION_TEXT = 100;
    private static final int MAX_TEXT_ANSWER = 1000;
    private static final List<String> YN = Arrays.asList("Y", "N");
    private static final List<String> QUESTION_TYPES = Arrays.asList(SINGLE, MULTIPLE, TEXT);
    private static final DateTimeFormatter END_AT = DateTimeFormatter.ofPattern("uuuu-MM-dd'T'HH:mm")
            .withResolverStyle(ResolverStyle.STRICT);

    private final PollDAO dao;
    private final Map<String, PollOwnerPolicy> policies = new HashMap<String, PollOwnerPolicy>();
    private final Clock clock;

    @Autowired
    public PollServiceImpl(PollDAO dao, List<PollOwnerPolicy> policies) {
        this(dao, policies, Clock.system(ZoneId.of("Asia/Seoul")));
    }

    public PollServiceImpl(PollDAO dao, List<PollOwnerPolicy> policies, Clock clock) {
        this.dao = dao;
        for (PollOwnerPolicy policy : policies) {
            this.policies.put(policy.ownerType(), policy);
        }
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public List<PollVO> list(LoginVO user, String ownerType, List<Long> ownerIds) throws Exception {
        long userId = userId(user);
        PollOwnerPolicy policy = policy(ownerType);
        Map<Long, PollOwnerAccessVO> access = policy.readable(user, ownerIds(ownerIds));
        if (access.isEmpty()) {
            return new ArrayList<PollVO>();
        }
        List<PollVO> polls = dao.selectPolls(user.getTenantId(), ownerType, new ArrayList<Long>(access.keySet()));
        return assemble(user.getTenantId(), userId, polls, access);
    }

    @Override
    @Transactional
    public List<PollVO> sync(LoginVO user, String ownerType, Long ownerId, PollSyncVO input) throws Exception {
        long userId = userId(user);
        PollOwnerPolicy policy = policy(ownerType);
        if (ownerId == null || ownerId <= 0) {
            throw badRequest("대상 ID가 올바르지 않습니다.");
        }
        PollOwnerAccessVO access = policy.require(user, ownerId);
        if (!access.isEditable()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "투표·설문을 편집할 권한이 없습니다.");
        }
        List<PollSaveVO> inputs = input == null || input.getPolls() == null ? Collections.<PollSaveVO>emptyList()
                : input.getPolls();
        if (inputs.size() > MAX_POLLS) {
            throw badRequest("투표·설문은 한 글에 최대 " + MAX_POLLS + "개까지 추가할 수 있습니다.");
        }
        List<PollVO> polls = new ArrayList<PollVO>();
        for (PollSaveVO each : inputs) {
            polls.add(normalize(each));
        }

        Long tenantId = user.getTenantId();
        String actor = String.valueOf(userId);
        LocalDateTime now = now();
        Map<Long, PollVO> existing = new LinkedHashMap<Long, PollVO>();
        for (PollVO poll : dao.selectPollsForUpdate(tenantId, ownerType, ownerId)) {
            existing.put(poll.getPollId(), poll);
        }
        Set<Long> kept = new HashSet<Long>();
        for (PollVO poll : polls) {
            if (poll.getPollId() == null) {
                continue;
            }
            if (!existing.containsKey(poll.getPollId())) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "투표·설문을 찾을 수 없습니다.");
            }
            if (!kept.add(poll.getPollId())) {
                throw badRequest("같은 투표·설문이 두 번 들어 있습니다.");
            }
        }
        Set<Long> responded = existing.isEmpty() ? Collections.<Long>emptySet()
                : new HashSet<Long>(dao.selectRespondedPollIds(tenantId, new ArrayList<Long>(existing.keySet())));
        for (Long pollId : existing.keySet()) {
            if (!kept.contains(pollId) && responded.contains(pollId)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, LOCKED_DELETE);
            }
        }
        List<Long> lockedKept = new ArrayList<Long>();
        for (Long pollId : kept) {
            if (responded.contains(pollId)) {
                lockedKept.add(pollId);
            }
        }
        Map<Long, List<PollQuestionVO>> lockedDefinitions = lockedKept.isEmpty()
                ? Collections.<Long, List<PollQuestionVO>>emptyMap() : definitions(tenantId, lockedKept);

        for (Long pollId : existing.keySet()) {
            if (!kept.contains(pollId)) {
                dao.softDeletePoll(tenantId, pollId, actor);
            }
        }
        for (int index = 0; index < polls.size(); index++) {
            PollVO poll = polls.get(index);
            poll.setOwnerType(ownerType);
            poll.setOwnerId(ownerId);
            poll.setSortNo(index);
            if (poll.getPollId() == null) {
                requireFuture(poll.getEndAt(), now);
                poll.setCreatedBy(actor);
                Long pollId = dao.insertPoll(tenantId, poll);
                insertDefinition(tenantId, pollId, poll.getQuestions());
                continue;
            }
            PollVO before = existing.get(poll.getPollId());
            if (!before.getEndAt().equals(poll.getEndAt())) {
                requireFuture(poll.getEndAt(), now);
            }
            if (responded.contains(poll.getPollId())) {
                if (!sameDefinition(before, lockedDefinitions.get(poll.getPollId()), poll)) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, LOCKED_CHANGE);
                }
                dao.updatePollSchedule(tenantId, poll.getPollId(), poll.getEndAt(), index, actor);
            } else {
                dao.updatePoll(tenantId, poll, actor);
                dao.deleteQuestions(tenantId, poll.getPollId());
                insertDefinition(tenantId, poll.getPollId(), poll.getQuestions());
            }
        }
        Map<Long, PollOwnerAccessVO> accessMap = Collections.singletonMap(ownerId, access);
        return assemble(tenantId, userId, dao.selectPolls(tenantId, ownerType, Collections.singletonList(ownerId)),
                accessMap);
    }

    @Override
    @Transactional
    public PollVO respond(LoginVO user, Long pollId, PollResponseSaveVO input) throws Exception {
        long userId = userId(user);
        if (pollId == null || pollId <= 0) {
            throw badRequest("투표·설문 ID가 올바르지 않습니다.");
        }
        Long tenantId = user.getTenantId();
        PollVO poll = dao.selectPollForUpdate(tenantId, pollId);
        PollOwnerPolicy policy = poll == null ? null : policies.get(poll.getOwnerType());
        if (policy == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "투표·설문을 찾을 수 없습니다.");
        }
        PollOwnerAccessVO access = policy.require(user, poll.getOwnerId());
        if (!access.isRespondable()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, StringUtils.hasText(access.getRespondBlockedMessage())
                    ? access.getRespondBlockedMessage() : "지금은 응답할 수 없습니다.");
        }
        if (ended(poll.getEndAt(), now())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "종료된 투표·설문입니다.");
        }
        List<PollQuestionVO> questions = definitions(tenantId, Collections.singletonList(pollId)).get(pollId);
        List<PollAnswerRowVO> rows = answerRows(questions == null ? Collections.<PollQuestionVO>emptyList() : questions,
                input);
        Long responseId = dao.upsertResponse(tenantId, pollId, userId);
        dao.deleteAnswers(tenantId, responseId);
        dao.insertAnswers(tenantId, responseId, rows);
        Map<Long, PollOwnerAccessVO> accessMap = Collections.singletonMap(poll.getOwnerId(), access);
        return assemble(tenantId, userId, Collections.singletonList(poll), accessMap).get(0);
    }

    /** 공개 규칙을 적용해 화면용 필드를 채운다. 익명이면 이름을 넣지 않는다. */
    private List<PollVO> assemble(Long tenantId, long userId, List<PollVO> polls,
            Map<Long, PollOwnerAccessVO> accessMap) {
        if (polls.isEmpty()) {
            return new ArrayList<PollVO>();
        }
        List<Long> pollIds = new ArrayList<Long>();
        for (PollVO poll : polls) {
            pollIds.add(poll.getPollId());
        }
        Map<Long, List<PollQuestionVO>> definitions = definitions(tenantId, pollIds);
        Map<Long, List<PollResponseRowVO>> responsesByPoll = new HashMap<Long, List<PollResponseRowVO>>();
        for (PollResponseRowVO response : dao.selectResponses(tenantId, pollIds)) {
            group(responsesByPoll, response.getPollId()).add(response);
        }
        Map<Long, List<PollAnswerRowVO>> answersByResponse = new HashMap<Long, List<PollAnswerRowVO>>();
        for (PollAnswerRowVO answer : dao.selectAnswers(tenantId, pollIds)) {
            group(answersByResponse, answer.getResponseId()).add(answer);
        }
        LocalDateTime now = now();
        for (PollVO poll : polls) {
            PollOwnerAccessVO access = accessMap.get(poll.getOwnerId());
            List<PollResponseRowVO> responses = responsesByPoll.containsKey(poll.getPollId())
                    ? responsesByPoll.get(poll.getPollId()) : Collections.<PollResponseRowVO>emptyList();
            List<PollQuestionVO> questions = definitions.containsKey(poll.getPollId())
                    ? definitions.get(poll.getPollId()) : new ArrayList<PollQuestionVO>();
            boolean anonymous = "Y".equals(poll.getAnonymousYn());
            boolean creator = String.valueOf(userId).equals(poll.getCreatedBy());
            boolean ended = ended(poll.getEndAt(), now);
            boolean resultVisible = VOTE.equals(poll.getPollType()) || creator;
            poll.setEnded(ended);
            poll.setCreator(creator);
            poll.setLocked(!responses.isEmpty());
            poll.setRespondentCount(responses.size());
            poll.setCanRespond(access != null && access.isRespondable() && !ended);
            poll.setResultVisible(resultVisible);

            Map<Long, Integer> counts = new HashMap<Long, Integer>();
            Map<Long, List<String>> voters = new HashMap<Long, List<String>>();
            Map<Long, List<PollTextAnswerVO>> texts = new HashMap<Long, List<PollTextAnswerVO>>();
            PollResponseRowVO mine = null;
            for (PollResponseRowVO response : responses) {
                if (response.getRespondentUserId() != null && response.getRespondentUserId() == userId) {
                    mine = response;
                }
                String name = anonymous ? null : response.getRespondentName();
                List<PollAnswerRowVO> answers = answersByResponse.get(response.getResponseId());
                if (answers == null) {
                    continue;
                }
                for (PollAnswerRowVO answer : answers) {
                    if (answer.getOptionId() != null) {
                        Integer count = counts.get(answer.getOptionId());
                        counts.put(answer.getOptionId(), count == null ? 1 : count + 1);
                        if (name != null) {
                            group(voters, answer.getOptionId()).add(name);
                        }
                    } else {
                        PollTextAnswerVO text = new PollTextAnswerVO();
                        text.setAnswerText(answer.getAnswerText());
                        text.setRespondentName(name);
                        group(texts, answer.getQuestionId()).add(text);
                    }
                }
            }
            for (PollQuestionVO question : questions) {
                for (PollOptionVO option : question.getOptions()) {
                    if (resultVisible) {
                        Integer count = counts.get(option.getOptionId());
                        option.setVoteCount(count == null ? 0 : count);
                        List<String> names = voters.get(option.getOptionId());
                        option.setVoters(anonymous ? null : names == null ? new ArrayList<String>() : names);
                    } else {
                        option.setVoteCount(null);
                        option.setVoters(null);
                    }
                }
                if (SURVEY.equals(poll.getPollType()) && creator && TEXT.equals(question.getQuestionType())) {
                    List<PollTextAnswerVO> list = texts.get(question.getQuestionId());
                    question.setTextAnswers(list == null ? new ArrayList<PollTextAnswerVO>() : list);
                } else {
                    question.setTextAnswers(null);
                }
            }
            poll.setQuestions(questions);
            poll.setMyAnswers(mine == null ? new ArrayList<PollAnswerVO>()
                    : myAnswers(questions, answersByResponse.get(mine.getResponseId())));
            poll.setMyRespondedAt(mine == null ? null : mine.getRespondedAt());
        }
        return polls;
    }

    private List<PollAnswerVO> myAnswers(List<PollQuestionVO> questions, List<PollAnswerRowVO> rows) {
        Map<Long, PollAnswerVO> byQuestion = new LinkedHashMap<Long, PollAnswerVO>();
        for (PollQuestionVO question : questions) {
            PollAnswerVO answer = new PollAnswerVO();
            answer.setQuestionId(question.getQuestionId());
            answer.setOptionIds(new ArrayList<Long>());
            byQuestion.put(question.getQuestionId(), answer);
        }
        Set<Long> answered = new HashSet<Long>();
        if (rows != null) {
            for (PollAnswerRowVO row : rows) {
                PollAnswerVO answer = byQuestion.get(row.getQuestionId());
                if (answer == null) {
                    continue;
                }
                answered.add(row.getQuestionId());
                if (row.getOptionId() != null) {
                    answer.getOptionIds().add(row.getOptionId());
                } else {
                    answer.setAnswerText(row.getAnswerText());
                }
            }
        }
        List<PollAnswerVO> result = new ArrayList<PollAnswerVO>();
        for (PollAnswerVO answer : byQuestion.values()) {
            if (answered.contains(answer.getQuestionId())) {
                result.add(answer);
            }
        }
        return result;
    }

    /** 투표·설문별 문항(선택지 포함), 문항 순서대로. */
    private Map<Long, List<PollQuestionVO>> definitions(Long tenantId, List<Long> pollIds) {
        Map<Long, List<PollOptionVO>> optionsByQuestion = new HashMap<Long, List<PollOptionVO>>();
        for (PollOptionVO option : dao.selectOptions(tenantId, pollIds)) {
            group(optionsByQuestion, option.getQuestionId()).add(option);
        }
        Map<Long, List<PollQuestionVO>> result = new HashMap<Long, List<PollQuestionVO>>();
        for (PollQuestionVO question : dao.selectQuestions(tenantId, pollIds)) {
            List<PollOptionVO> options = optionsByQuestion.get(question.getQuestionId());
            question.setOptions(options == null ? new ArrayList<PollOptionVO>() : options);
            group(result, question.getPollId()).add(question);
        }
        return result;
    }

    private List<PollAnswerRowVO> answerRows(List<PollQuestionVO> questions, PollResponseSaveVO input) {
        Map<Long, PollQuestionVO> questionsById = new HashMap<Long, PollQuestionVO>();
        for (PollQuestionVO question : questions) {
            questionsById.put(question.getQuestionId(), question);
        }
        Map<Long, PollAnswerVO> given = new HashMap<Long, PollAnswerVO>();
        if (input != null && input.getAnswers() != null) {
            for (PollAnswerVO answer : input.getAnswers()) {
                if (answer == null || answer.getQuestionId() == null
                        || !questionsById.containsKey(answer.getQuestionId())) {
                    throw badRequest("문항이 올바르지 않습니다.");
                }
                if (given.put(answer.getQuestionId(), answer) != null) {
                    throw badRequest("같은 문항의 답이 두 번 들어 있습니다.");
                }
            }
        }
        List<PollAnswerRowVO> rows = new ArrayList<PollAnswerRowVO>();
        for (PollQuestionVO question : questions) {
            PollAnswerVO answer = given.get(question.getQuestionId());
            List<Long> optionIds = answer == null || answer.getOptionIds() == null ? Collections.<Long>emptyList()
                    : answer.getOptionIds();
            boolean answered;
            if (TEXT.equals(question.getQuestionType())) {
                if (!optionIds.isEmpty()) {
                    throw badRequest("주관식 문항에는 선택지를 고를 수 없습니다.");
                }
                String text = answer == null || answer.getAnswerText() == null ? "" : answer.getAnswerText().trim();
                if (text.length() > MAX_TEXT_ANSWER) {
                    throw badRequest("주관식 답변은 1,000자 이하로 입력해 주세요.");
                }
                answered = !text.isEmpty();
                if (answered) {
                    rows.add(row(question.getQuestionId(), null, text));
                }
            } else {
                Set<Long> validIds = new HashSet<Long>();
                for (PollOptionVO option : question.getOptions()) {
                    validIds.add(option.getOptionId());
                }
                Set<Long> chosen = new LinkedHashSet<Long>(optionIds);
                for (Long optionId : chosen) {
                    if (optionId == null || !validIds.contains(optionId)) {
                        throw badRequest("선택지가 올바르지 않습니다.");
                    }
                }
                if (SINGLE.equals(question.getQuestionType()) && chosen.size() > 1) {
                    throw badRequest("하나만 선택할 수 있습니다.");
                }
                answered = !chosen.isEmpty();
                for (Long optionId : chosen) {
                    rows.add(row(question.getQuestionId(), optionId, null));
                }
            }
            if (!answered && "Y".equals(question.getRequiredYn())) {
                throw badRequest(REQUIRED_ANSWER);
            }
        }
        if (rows.isEmpty()) {
            throw badRequest("응답할 문항을 선택해 주세요.");
        }
        return rows;
    }

    private PollAnswerRowVO row(Long questionId, Long optionId, String answerText) {
        PollAnswerRowVO row = new PollAnswerRowVO();
        row.setQuestionId(questionId);
        row.setOptionId(optionId);
        row.setAnswerText(answerText);
        return row;
    }

    /** 입력을 검증하고 앞뒤 공백을 없앤 저장용 값으로 바꾼다. 종료일시의 미래 여부는 변경 시에만 따로 본다. */
    private PollVO normalize(PollSaveVO input) {
        if (input == null) {
            throw badRequest("투표·설문 내용이 없습니다.");
        }
        String pollType = input.getPollType();
        if (!VOTE.equals(pollType) && !SURVEY.equals(pollType)) {
            throw badRequest("투표·설문 종류가 올바르지 않습니다.");
        }
        boolean vote = VOTE.equals(pollType);
        String title = trim(input.getTitle());
        if (title.isEmpty() || title.length() > MAX_TITLE) {
            throw badRequest(vote ? "투표 질문은 1~200자로 입력해 주세요." : "설문 제목은 1~200자로 입력해 주세요.");
        }
        String anonymousYn = input.getAnonymousYn() == null ? "N" : input.getAnonymousYn();
        if (!YN.contains(anonymousYn)) {
            throw badRequest("공개 방식이 올바르지 않습니다.");
        }
        List<PollQuestionVO> inputs = input.getQuestions() == null ? Collections.<PollQuestionVO>emptyList()
                : input.getQuestions();
        if (vote && inputs.size() != 1) {
            throw badRequest("투표는 질문 1개로 만들어야 합니다.");
        }
        if (!vote && (inputs.isEmpty() || inputs.size() > MAX_QUESTIONS)) {
            throw badRequest("설문 문항은 1~" + MAX_QUESTIONS + "개로 만들어 주세요.");
        }
        List<PollQuestionVO> questions = new ArrayList<PollQuestionVO>();
        for (int index = 0; index < inputs.size(); index++) {
            questions.add(normalizeQuestion(inputs.get(index), index + 1, vote ? title : null));
        }
        PollVO poll = new PollVO();
        poll.setPollId(input.getPollId());
        poll.setPollType(pollType);
        poll.setTitle(title);
        poll.setAnonymousYn(anonymousYn);
        poll.setEndAt(endAt(input.getEndAt()));
        poll.setQuestions(questions);
        return poll;
    }

    /** 투표(voteTitle 있음)는 선택 문항·필수이고, 문항 내용이 비면 질문을 쓴다. */
    private PollQuestionVO normalizeQuestion(PollQuestionVO input, int order, String voteTitle) {
        if (input == null) {
            throw badRequest("문항 내용이 없습니다.");
        }
        String type = input.getQuestionType();
        if (!QUESTION_TYPES.contains(type) || (voteTitle != null && TEXT.equals(type))) {
            throw badRequest(voteTitle != null ? "투표는 단일 선택 또는 복수 선택이어야 합니다." : "문항 종류가 올바르지 않습니다.");
        }
        String text = trim(input.getQuestionText());
        if (text.isEmpty() && voteTitle != null) {
            text = voteTitle;
        }
        if (text.isEmpty() || text.length() > MAX_QUESTION_TEXT) {
            throw badRequest("문항 내용은 1~300자로 입력해 주세요.");
        }
        String requiredYn = voteTitle != null ? "Y" : input.getRequiredYn() == null ? "Y" : input.getRequiredYn();
        if (!YN.contains(requiredYn)) {
            throw badRequest("필수 여부가 올바르지 않습니다.");
        }
        List<PollOptionVO> options = new ArrayList<PollOptionVO>();
        if (!TEXT.equals(type)) {
            List<PollOptionVO> inputs = input.getOptions() == null ? Collections.<PollOptionVO>emptyList()
                    : input.getOptions();
            if (inputs.size() < MIN_OPTIONS || inputs.size() > MAX_OPTIONS) {
                throw badRequest("선택지는 " + MIN_OPTIONS + "~" + MAX_OPTIONS + "개로 만들어 주세요.");
            }
            Set<String> seen = new HashSet<String>();
            for (int index = 0; index < inputs.size(); index++) {
                String optionText = inputs.get(index) == null ? "" : trim(inputs.get(index).getOptionText());
                if (optionText.isEmpty() || optionText.length() > MAX_OPTION_TEXT) {
                    throw badRequest("선택지는 1~100자로 입력해 주세요.");
                }
                if (!seen.add(optionText)) {
                    throw badRequest("같은 문항에 중복된 선택지가 있습니다.");
                }
                PollOptionVO option = new PollOptionVO();
                option.setOptionOrder(index + 1);
                option.setOptionText(optionText);
                options.add(option);
            }
        }
        PollQuestionVO question = new PollQuestionVO();
        question.setQuestionOrder(order);
        question.setQuestionType(type);
        question.setQuestionText(text);
        question.setRequiredYn(requiredYn);
        question.setOptions(options);
        return question;
    }

    private boolean sameDefinition(PollVO before, List<PollQuestionVO> beforeQuestions, PollVO after) {
        if (!before.getPollType().equals(after.getPollType()) || !before.getTitle().equals(after.getTitle())
                || !before.getAnonymousYn().equals(after.getAnonymousYn())) {
            return false;
        }
        List<PollQuestionVO> olds = beforeQuestions == null ? Collections.<PollQuestionVO>emptyList()
                : beforeQuestions;
        List<PollQuestionVO> news = after.getQuestions();
        if (olds.size() != news.size()) {
            return false;
        }
        for (int index = 0; index < olds.size(); index++) {
            PollQuestionVO old = olds.get(index);
            PollQuestionVO changed = news.get(index);
            if (!old.getQuestionType().equals(changed.getQuestionType())
                    || !old.getQuestionText().equals(changed.getQuestionText())
                    || !old.getRequiredYn().equals(changed.getRequiredYn())
                    || old.getOptions().size() != changed.getOptions().size()) {
                return false;
            }
            for (int option = 0; option < old.getOptions().size(); option++) {
                if (!old.getOptions().get(option).getOptionText()
                        .equals(changed.getOptions().get(option).getOptionText())) {
                    return false;
                }
            }
        }
        return true;
    }

    private void insertDefinition(Long tenantId, Long pollId, List<PollQuestionVO> questions) {
        for (PollQuestionVO question : questions) {
            Long questionId = dao.insertQuestion(tenantId, pollId, question);
            if (!question.getOptions().isEmpty()) {
                dao.insertOptions(tenantId, questionId, question.getOptions());
            }
        }
    }

    private String endAt(String value) {
        if (!StringUtils.hasText(value)) {
            throw badRequest("종료일시를 입력해 주세요.");
        }
        try {
            return LocalDateTime.parse(value.trim(), END_AT).format(END_AT);
        } catch (DateTimeParseException exception) {
            throw badRequest("종료일시 형식이 올바르지 않습니다.");
        }
    }

    private void requireFuture(String endAt, LocalDateTime now) {
        if (!LocalDateTime.parse(endAt, END_AT).isAfter(now.truncatedTo(ChronoUnit.MINUTES))) {
            throw badRequest("종료일시는 현재 이후로 지정해 주세요.");
        }
    }

    private boolean ended(String endAt, LocalDateTime now) {
        return !LocalDateTime.parse(endAt, END_AT).isAfter(now);
    }

    private LocalDateTime now() {
        return LocalDateTime.now(clock);
    }

    private List<Long> ownerIds(List<Long> ownerIds) {
        if (ownerIds == null || ownerIds.isEmpty()) {
            throw badRequest("대상 ID를 지정해 주세요.");
        }
        Set<Long> unique = new LinkedHashSet<Long>();
        for (Long ownerId : ownerIds) {
            if (ownerId == null || ownerId <= 0) {
                throw badRequest("대상 ID가 올바르지 않습니다.");
            }
            unique.add(ownerId);
        }
        if (unique.size() > MAX_OWNER_IDS) {
            throw badRequest("대상 ID는 최대 " + MAX_OWNER_IDS + "개까지 조회할 수 있습니다.");
        }
        return new ArrayList<Long>(unique);
    }

    private PollOwnerPolicy policy(String ownerType) {
        PollOwnerPolicy policy = ownerType == null ? null : policies.get(ownerType);
        if (policy == null) {
            throw badRequest("지원하지 않는 대상 종류입니다.");
        }
        return policy;
    }

    private long userId(LoginVO user) {
        if (user != null && user.getTenantId() != null && user.getTenantId() > 0
                && StringUtils.hasText(user.getUniqId()) && user.getUniqId().trim().matches("[1-9][0-9]{0,17}")) {
            return Long.parseLong(user.getUniqId().trim());
        }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.");
    }

    private static String trim(String value) {
        return value == null ? "" : value.trim();
    }

    private static <K, V> List<V> group(Map<K, List<V>> map, K key) {
        List<V> list = map.get(key);
        if (list == null) {
            list = new ArrayList<V>();
            map.put(key, list);
        }
        return list;
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
