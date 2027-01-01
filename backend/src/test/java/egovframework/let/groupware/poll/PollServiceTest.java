package egovframework.let.groupware.poll;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.approval.common.service.DocumentApprovalAccessService;
import egovframework.let.groupware.poll.domain.model.PollAnswerRowVO;
import egovframework.let.groupware.poll.domain.model.PollAnswerVO;
import egovframework.let.groupware.poll.domain.model.PollOptionVO;
import egovframework.let.groupware.poll.domain.model.PollOwnerAccessVO;
import egovframework.let.groupware.poll.domain.model.PollOwnerRowVO;
import egovframework.let.groupware.poll.domain.model.PollQuestionVO;
import egovframework.let.groupware.poll.domain.model.PollResponseRowVO;
import egovframework.let.groupware.poll.domain.model.PollResponseSaveVO;
import egovframework.let.groupware.poll.domain.model.PollSaveVO;
import egovframework.let.groupware.poll.domain.model.PollSyncVO;
import egovframework.let.groupware.poll.domain.model.PollVO;
import egovframework.let.groupware.poll.domain.repository.PollDAO;
import egovframework.let.groupware.poll.service.PollOwnerPolicy;
import egovframework.let.groupware.poll.service.impl.DocumentPollOwnerPolicy;
import egovframework.let.groupware.poll.service.impl.NoticePollOwnerPolicy;
import egovframework.let.groupware.poll.service.impl.PollServiceImpl;

class PollServiceTest {
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    private static final long TENANT = 71L;
    private static final long OWNER = 10L;

    private final PollDAO dao = mock(PollDAO.class);
    private final PollOwnerPolicy policy = mock(PollOwnerPolicy.class);
    private PollServiceImpl service;
    private LoginVO user;
    private PollOwnerAccessVO access;
    private String anonymousYn = "N";
    private String pollType = "VOTE";
    private String createdBy = "9";
    private List<PollResponseRowVO> responses = new ArrayList<PollResponseRowVO>();
    private List<PollAnswerRowVO> answers = new ArrayList<PollAnswerRowVO>();

    @BeforeEach
    void setUp() throws Exception {
        Clock clock = Clock.fixed(LocalDateTime.of(2027, 1, 1, 12, 0).atZone(SEOUL).toInstant(), SEOUL);
        when(policy.ownerType()).thenReturn("DOCUMENT");
        service = new PollServiceImpl(dao, Collections.singletonList(policy), clock);
        user = new LoginVO();
        user.setTenantId(TENANT);
        user.setUniqId("9");
        user.setId("hong");
        access = new PollOwnerAccessVO(true, true, null);
        when(policy.require(any(), eq(OWNER))).thenAnswer(invocation -> access);
        when(policy.readable(any(), anyList())).thenAnswer(invocation -> Collections.singletonMap(OWNER, access));
        when(dao.selectPollsForUpdate(TENANT, "DOCUMENT", OWNER)).thenAnswer(invocation -> listOf(poll()));
        when(dao.selectPolls(eq(TENANT), eq("DOCUMENT"), anyList())).thenAnswer(invocation -> listOf(poll()));
        when(dao.selectPollForUpdate(TENANT, 1L)).thenAnswer(invocation -> poll());
        when(dao.selectQuestions(eq(TENANT), anyList())).thenAnswer(invocation -> listOf(question()));
        when(dao.selectOptions(eq(TENANT), anyList()))
                .thenAnswer(invocation -> listOf(option(1000L, "A"), option(1001L, "B")));
        when(dao.selectResponses(eq(TENANT), anyList())).thenAnswer(invocation -> responses);
        when(dao.selectAnswers(eq(TENANT), anyList())).thenAnswer(invocation -> answers);
        when(dao.selectRespondedPollIds(eq(TENANT), anyList())).thenReturn(Collections.<Long>emptyList());
        when(dao.insertPoll(eq(TENANT), any())).thenReturn(2L);
        when(dao.insertQuestion(eq(TENANT), anyLong(), any())).thenReturn(200L);
        when(dao.upsertResponse(TENANT, 1L, 9L)).thenReturn(500L);
    }

    // ---- 입력 검증 ----

    @Test
    void rejectsInvalidDefinitions() {
        PollSaveVO oneOption = vote("점심", "2027-01-05T18:00", "A");
        assertBadRequest(() -> service.sync(user, "DOCUMENT", OWNER, sync(oneOption)));
        assertBadRequest(() -> service.sync(user, "DOCUMENT", OWNER, sync(vote("점심", "2027-01-05T18:00", "A", " A "))));
        assertBadRequest(() -> service.sync(user, "DOCUMENT", OWNER, sync(vote(repeat(201), "2027-01-05T18:00", "A", "B"))));
        assertBadRequest(() -> service.sync(user, "DOCUMENT", OWNER, sync(vote("점심", "2027-01-05 18:00", "A", "B"))));
        assertBadRequest(() -> service.sync(user, "DOCUMENT", OWNER, sync(vote("점심", null, "A", "B"))));
        PollSaveVO textVote = vote("점심", "2027-01-05T18:00", "A", "B");
        textVote.getQuestions().get(0).setQuestionType("TEXT");
        assertBadRequest(() -> service.sync(user, "DOCUMENT", OWNER, sync(textVote)));
        PollSaveVO emptySurvey = vote("설문", "2027-01-05T18:00", "A", "B");
        emptySurvey.setPollType("SURVEY");
        emptySurvey.setQuestions(new ArrayList<PollQuestionVO>());
        assertBadRequest(() -> service.sync(user, "DOCUMENT", OWNER, sync(emptySurvey)));
        assertBadRequest(() -> service.list(user, "WORKS", Collections.singletonList(OWNER)));
        verify(dao, never()).insertPoll(anyLong(), any());
    }

    @Test
    void newPollMustEndInTheFutureAndAtMostTenPerOwner() {
        assertBadRequest(() -> service.sync(user, "DOCUMENT", OWNER, sync(vote("점심", "2027-01-01T12:00", "A", "B"))));
        List<PollSaveVO> eleven = new ArrayList<PollSaveVO>();
        for (int index = 0; index < 11; index++) {
            eleven.add(vote("점심" + index, "2027-01-05T18:00", "A", "B"));
        }
        PollSyncVO input = new PollSyncVO();
        input.setPolls(eleven);
        assertBadRequest(() -> service.sync(user, "DOCUMENT", OWNER, input));
        verify(dao, never()).insertPoll(anyLong(), any());
    }

    @Test
    void createsTrimmedPollAndDeletesOmittedUnansweredPoll() throws Exception {
        PollSaveVO input = vote("  점심  ", "2027-01-05T18:00", " A ", "B");
        input.getQuestions().get(0).setQuestionText("");

        service.sync(user, "DOCUMENT", OWNER, sync(input));

        ArgumentCaptor<PollVO> saved = ArgumentCaptor.forClass(PollVO.class);
        verify(dao).softDeletePoll(TENANT, 1L, "9");
        verify(dao).insertPoll(eq(TENANT), saved.capture());
        assertThat(saved.getValue().getTitle()).isEqualTo("점심");
        assertThat(saved.getValue().getOwnerId()).isEqualTo(OWNER);
        assertThat(saved.getValue().getCreatedBy()).isEqualTo("9");
        ArgumentCaptor<PollQuestionVO> question = ArgumentCaptor.forClass(PollQuestionVO.class);
        verify(dao).insertQuestion(eq(TENANT), eq(2L), question.capture());
        assertThat(question.getValue().getQuestionText()).isEqualTo("점심");
        assertThat(question.getValue().getRequiredYn()).isEqualTo("Y");
        assertThat(question.getValue().getOptions()).extracting("optionText").containsExactly("A", "B");
    }

    @Test
    void syncRequiresOwnerEditPermission() {
        access = new PollOwnerAccessVO(false, true, null);
        assertThatThrownBy(() -> service.sync(user, "DOCUMENT", OWNER, sync()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
        verify(dao, never()).selectPollsForUpdate(anyLong(), anyString(), anyLong());
    }

    // ---- 응답 있는 항목 잠금 ----

    @Test
    void respondedPollCannotChangeDefinitionOrBeDeleted() {
        when(dao.selectRespondedPollIds(eq(TENANT), anyList())).thenReturn(Collections.singletonList(1L));
        PollSaveVO changed = existingVote("2027-01-05T18:00");
        changed.setAnonymousYn("Y");
        assertConflict(() -> service.sync(user, "DOCUMENT", OWNER, sync(changed)), "종료일시만 변경");
        PollSaveVO option = existingVote("2027-01-05T18:00");
        option.getQuestions().get(0).getOptions().get(1).setOptionText("C");
        assertConflict(() -> service.sync(user, "DOCUMENT", OWNER, sync(option)), "종료일시만 변경");
        assertConflict(() -> service.sync(user, "DOCUMENT", OWNER, sync()), "삭제할 수 없습니다");
        verify(dao, never()).updatePoll(anyLong(), any(), anyString());
        verify(dao, never()).deleteQuestions(anyLong(), anyLong());
        verify(dao, never()).softDeletePoll(anyLong(), anyLong(), anyString());
    }

    @Test
    void respondedPollMayOnlyMoveItsEndTime() throws Exception {
        when(dao.selectRespondedPollIds(eq(TENANT), anyList())).thenReturn(Collections.singletonList(1L));

        service.sync(user, "DOCUMENT", OWNER, sync(existingVote("2027-01-09T09:30")));

        verify(dao).updatePollSchedule(TENANT, 1L, "2027-01-09T09:30", 0, "9");
        verify(dao, never()).updatePoll(anyLong(), any(), anyString());
        verify(dao, never()).deleteQuestions(anyLong(), anyLong());
        assertBadRequest(() -> service.sync(user, "DOCUMENT", OWNER, sync(existingVote("2026-12-31T18:00"))));
    }

    @Test
    void unansweredPollIsRewritten() throws Exception {
        PollSaveVO changed = existingVote("2027-01-05T18:00");
        changed.setTitle("저녁");

        service.sync(user, "DOCUMENT", OWNER, sync(changed));

        verify(dao).updatePoll(eq(TENANT), any(), eq("9"));
        verify(dao).deleteQuestions(TENANT, 1L);
        verify(dao).insertQuestion(eq(TENANT), eq(1L), any());
    }

    // ---- 응답 ----

    @Test
    void rejectsResponsesAfterEndOrBeforeOwnerAllows() {
        when(dao.selectPollForUpdate(TENANT, 1L)).thenAnswer(invocation -> {
            PollVO poll = poll();
            poll.setEndAt("2027-01-01T12:00");
            return poll;
        });
        assertConflict(() -> service.respond(user, 1L, respond(1000L)), "종료");

        when(dao.selectPollForUpdate(TENANT, 1L)).thenAnswer(invocation -> poll());
        access = new PollOwnerAccessVO(false, false, "결재신청 후 응답할 수 있습니다.");
        assertConflict(() -> service.respond(user, 1L, respond(1000L)), "결재신청 후");
        verify(dao, never()).upsertResponse(anyLong(), anyLong(), anyLong());
    }

    @Test
    void validatesAnswers() {
        assertBadRequest(() -> service.respond(user, 1L, respond(1000L, 1001L)));
        assertBadRequest(() -> service.respond(user, 1L, respond(9999L)));
        assertThatThrownBy(() -> service.respond(user, 1L, respond()))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("필수 문항에 응답해 주세요.");
        verify(dao, never()).upsertResponse(anyLong(), anyLong(), anyLong());
    }

    @Test
    void responseOverwritesPreviousAnswers() throws Exception {
        PollVO result = service.respond(user, 1L, respond(1001L));

        verify(dao).upsertResponse(TENANT, 1L, 9L);
        verify(dao).deleteAnswers(TENANT, 500L);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<PollAnswerRowVO>> rows = ArgumentCaptor.forClass(List.class);
        verify(dao).insertAnswers(eq(TENANT), eq(500L), rows.capture());
        assertThat(rows.getValue()).extracting("optionId").containsExactly(1001L);
        assertThat(result.getPollId()).isEqualTo(1L);
    }

    @Test
    void surveyTextAnswerIsTrimmedAndLimited() {
        pollType = "SURVEY";
        when(dao.selectQuestions(eq(TENANT), anyList())).thenAnswer(invocation -> {
            PollQuestionVO text = question();
            text.setQuestionType("TEXT");
            return listOf(text);
        });
        when(dao.selectOptions(eq(TENANT), anyList())).thenAnswer(invocation -> new ArrayList<PollOptionVO>());
        assertBadRequest(() -> service.respond(user, 1L, text(repeat(1001))));
        assertThatThrownBy(() -> service.respond(user, 1L, text("   "))).hasMessageContaining("필수 문항");
    }

    // ---- 결과 공개 ----

    @Test
    void namedVoteShowsVotersToEveryoneAndAnonymousShowsNoNames() throws Exception {
        createdBy = "77";
        responses = listOf(response(1L, 9L, "나"), response(2L, 8L, "김철수"));
        answers = listOf(answer(1L, 1000L, null), answer(2L, 1000L, null));

        PollVO named = service.list(user, "DOCUMENT", Collections.singletonList(OWNER)).get(0);
        PollOptionVO first = named.getQuestions().get(0).getOptions().get(0);
        assertThat(named.isResultVisible()).isTrue();
        assertThat(named.isLocked()).isTrue();
        assertThat(named.getRespondentCount()).isEqualTo(2);
        assertThat(first.getVoteCount()).isEqualTo(2);
        assertThat(first.getVoters()).containsExactly("나", "김철수");
        assertThat(named.getQuestions().get(0).getOptions().get(1).getVoteCount()).isZero();
        assertThat(named.getMyAnswers()).hasSize(1);
        assertThat(named.getMyAnswers().get(0).getOptionIds()).containsExactly(1000L);
        assertThat(named.getMyRespondedAt()).isEqualTo("2027-01-01T10:00:00");

        anonymousYn = "Y";
        PollVO anonymous = service.list(user, "DOCUMENT", Collections.singletonList(OWNER)).get(0);
        assertThat(anonymous.getQuestions().get(0).getOptions().get(0).getVoteCount()).isEqualTo(2);
        assertThat(anonymous.getQuestions().get(0).getOptions().get(0).getVoters()).isNull();
    }

    @Test
    void surveyResultsAndTextAnswersAreOnlyForTheCreator() throws Exception {
        pollType = "SURVEY";
        when(dao.selectQuestions(eq(TENANT), anyList())).thenAnswer(invocation -> {
            PollQuestionVO text = question();
            text.setQuestionId(101L);
            text.setQuestionOrder(2);
            text.setQuestionType("TEXT");
            return listOf(question(), text);
        });
        responses = listOf(response(1L, 8L, "김철수"));
        answers = listOf(answer(1L, 1000L, null), textAnswer(1L, 101L, "좋아요"));

        createdBy = "77";
        PollVO other = service.list(user, "DOCUMENT", Collections.singletonList(OWNER)).get(0);
        assertThat(other.isResultVisible()).isFalse();
        assertThat(other.getRespondentCount()).isEqualTo(1);
        assertThat(other.getQuestions().get(0).getOptions().get(0).getVoteCount()).isNull();
        assertThat(other.getQuestions().get(0).getOptions().get(0).getVoters()).isNull();
        assertThat(other.getQuestions().get(1).getTextAnswers()).isNull();

        createdBy = "9";
        PollVO mine = service.list(user, "DOCUMENT", Collections.singletonList(OWNER)).get(0);
        assertThat(mine.isCreator()).isTrue();
        assertThat(mine.getQuestions().get(0).getOptions().get(0).getVoters()).containsExactly("김철수");
        assertThat(mine.getQuestions().get(1).getTextAnswers()).extracting("answerText", "respondentName")
                .containsExactly(org.assertj.core.groups.Tuple.tuple("좋아요", "김철수"));

        anonymousYn = "Y";
        PollVO anonymous = service.list(user, "DOCUMENT", Collections.singletonList(OWNER)).get(0);
        assertThat(anonymous.getQuestions().get(0).getOptions().get(0).getVoters()).isNull();
        assertThat(anonymous.getQuestions().get(1).getTextAnswers()).extracting("respondentName")
                .containsExactly((Object) null);
    }

    @Test
    void canRespondReflectsOwnerStateAndEnd() throws Exception {
        access = new PollOwnerAccessVO(true, false, "결재신청 후 응답할 수 있습니다.");
        assertThat(service.list(user, "DOCUMENT", Collections.singletonList(OWNER)).get(0).isCanRespond()).isFalse();
        access = new PollOwnerAccessVO(true, true, null);
        assertThat(service.list(user, "DOCUMENT", Collections.singletonList(OWNER)).get(0).isCanRespond()).isTrue();
        assertBadRequest(() -> service.list(user, "DOCUMENT", new ArrayList<Long>()));
    }

    // ---- 대상 정책 ----

    @Test
    void documentPolicyFollowsStatusAndDrafter() throws Exception {
        DocumentApprovalAccessService accessService = mock(DocumentApprovalAccessService.class);
        DocumentPollOwnerPolicy document = new DocumentPollOwnerPolicy(dao, accessService);
        doThrow(new ResponseStatusException(HttpStatus.NOT_FOUND)).when(accessService).requireRelatedDocument(user, 4L);
        when(dao.selectDocumentOwners(eq(TENANT), anyList())).thenReturn(listOf(owner(1L, "DRAFT", "hong"),
                owner(2L, "REVISION_REQUESTED", "9"), owner(3L, "IN_PROGRESS", "hong"), owner(5L, "IN_PROGRESS", "kim")));

        Map<Long, PollOwnerAccessVO> result = document.readable(user, Arrays.asList(1L, 2L, 3L, 4L, 5L));

        assertThat(result).containsOnlyKeys(1L, 2L, 3L, 5L);
        assertThat(result.get(1L).isEditable()).isTrue();
        assertThat(result.get(1L).isRespondable()).isFalse();
        assertThat(result.get(1L).getRespondBlockedMessage()).isEqualTo("결재신청 후 응답할 수 있습니다.");
        assertThat(result.get(2L).isEditable()).isTrue();
        assertThat(result.get(3L).isEditable()).isFalse();
        assertThat(result.get(3L).isRespondable()).isTrue();
        assertThat(result.get(5L).isEditable()).isFalse();
        assertThatThrownBy(() -> document.require(user, 4L)).hasMessageContaining("404");
    }

    @Test
    void noticePolicyLetsOnlyTheWriterEdit() throws Exception {
        NoticePollOwnerPolicy notice = new NoticePollOwnerPolicy(dao);
        when(dao.selectNoticeOwners(eq(TENANT), anyList()))
                .thenReturn(listOf(owner(1L, null, "hong"), owner(2L, null, "kim")));

        Map<Long, PollOwnerAccessVO> result = notice.readable(user, Arrays.asList(1L, 2L, 3L));

        assertThat(result).containsOnlyKeys(1L, 2L);
        assertThat(result.get(1L).isEditable()).isTrue();
        assertThat(result.get(2L).isEditable()).isFalse();
        assertThat(result.get(2L).isRespondable()).isTrue();
        assertThatThrownBy(() -> notice.require(user, 3L)).hasMessageContaining("404");
    }

    // ---- 도움 함수 ----

    private PollVO poll() {
        PollVO poll = new PollVO();
        poll.setPollId(1L);
        poll.setOwnerType("DOCUMENT");
        poll.setOwnerId(OWNER);
        poll.setPollType(pollType);
        poll.setTitle("점심");
        poll.setAnonymousYn(anonymousYn);
        poll.setEndAt("2027-01-05T18:00");
        poll.setCreatedBy(createdBy);
        return poll;
    }

    private PollQuestionVO question() {
        PollQuestionVO question = new PollQuestionVO();
        question.setQuestionId(100L);
        question.setPollId(1L);
        question.setQuestionOrder(1);
        question.setQuestionType("SINGLE");
        question.setQuestionText("점심");
        question.setRequiredYn("Y");
        return question;
    }

    private PollOptionVO option(Long optionId, String text) {
        PollOptionVO option = new PollOptionVO();
        option.setOptionId(optionId);
        option.setQuestionId(100L);
        option.setOptionOrder(optionId.intValue() - 999);
        option.setOptionText(text);
        return option;
    }

    private PollSaveVO vote(String title, String endAt, String... options) {
        PollSaveVO vote = new PollSaveVO();
        vote.setPollType("VOTE");
        vote.setTitle(title);
        vote.setAnonymousYn("N");
        vote.setEndAt(endAt);
        PollQuestionVO question = new PollQuestionVO();
        question.setQuestionType("SINGLE");
        question.setQuestionText(title);
        List<PollOptionVO> list = new ArrayList<PollOptionVO>();
        for (String text : options) {
            PollOptionVO option = new PollOptionVO();
            option.setOptionText(text);
            list.add(option);
        }
        question.setOptions(list);
        vote.setQuestions(new ArrayList<PollQuestionVO>(Collections.singletonList(question)));
        return vote;
    }

    private PollSaveVO existingVote(String endAt) {
        PollSaveVO vote = vote("점심", endAt, "A", "B");
        vote.setPollId(1L);
        return vote;
    }

    private PollSyncVO sync(PollSaveVO... polls) {
        PollSyncVO sync = new PollSyncVO();
        sync.setPolls(new ArrayList<PollSaveVO>(Arrays.asList(polls)));
        return sync;
    }

    private PollResponseSaveVO respond(Long... optionIds) {
        PollAnswerVO answer = new PollAnswerVO();
        answer.setQuestionId(100L);
        answer.setOptionIds(new ArrayList<Long>(Arrays.asList(optionIds)));
        PollResponseSaveVO input = new PollResponseSaveVO();
        input.setAnswers(Collections.singletonList(answer));
        return input;
    }

    private PollResponseSaveVO text(String value) {
        PollAnswerVO answer = new PollAnswerVO();
        answer.setQuestionId(100L);
        answer.setAnswerText(value);
        PollResponseSaveVO input = new PollResponseSaveVO();
        input.setAnswers(Collections.singletonList(answer));
        return input;
    }

    private PollResponseRowVO response(Long responseId, Long userId, String name) {
        PollResponseRowVO response = new PollResponseRowVO();
        response.setResponseId(responseId);
        response.setPollId(1L);
        response.setRespondentUserId(userId);
        response.setRespondentName(name);
        response.setRespondedAt("2027-01-01T10:00:00");
        return response;
    }

    private PollAnswerRowVO answer(Long responseId, Long optionId, String text) {
        PollAnswerRowVO answer = new PollAnswerRowVO();
        answer.setResponseId(responseId);
        answer.setQuestionId(100L);
        answer.setOptionId(optionId);
        answer.setAnswerText(text);
        return answer;
    }

    private PollAnswerRowVO textAnswer(Long responseId, Long questionId, String text) {
        PollAnswerRowVO answer = answer(responseId, null, text);
        answer.setQuestionId(questionId);
        return answer;
    }

    private PollOwnerRowVO owner(Long ownerId, String status, String writerId) {
        PollOwnerRowVO owner = new PollOwnerRowVO();
        owner.setOwnerId(ownerId);
        owner.setStatus(status);
        owner.setWriterId(writerId);
        return owner;
    }

    @SafeVarargs
    private static <T> List<T> listOf(T... values) {
        return new ArrayList<T>(Arrays.asList(values));
    }

    private static String repeat(int length) {
        StringBuilder builder = new StringBuilder();
        for (int index = 0; index < length; index++) {
            builder.append('가');
        }
        return builder.toString();
    }

    private static void assertBadRequest(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    private static void assertConflict(org.assertj.core.api.ThrowableAssert.ThrowingCallable call, String message) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class, e -> {
            assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT);
            assertThat(e.getReason()).contains(message);
        });
    }
}
