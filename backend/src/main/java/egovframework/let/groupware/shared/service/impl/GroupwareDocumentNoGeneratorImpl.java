package egovframework.let.groupware.shared.service.impl;

import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.groupware.shared.service.GroupwareDocumentNoGenerator;

@Service("groupwareDocumentNoGenerator")
public class GroupwareDocumentNoGeneratorImpl implements GroupwareDocumentNoGenerator {

    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.BASIC_ISO_DATE;

    private final IdSequenceService idSequenceService;
    private final Clock clock;

    @Autowired
    public GroupwareDocumentNoGeneratorImpl(IdSequenceService idSequenceService) {
        this(idSequenceService, Clock.systemDefaultZone());
    }

    GroupwareDocumentNoGeneratorImpl(IdSequenceService idSequenceService, Clock clock) {
        this.idSequenceService = idSequenceService;
        this.clock = clock;
    }

    @Override
    public String issue(DocType type, Long tenantId) throws Exception {
        if (type == null || tenantId == null) {
            throw new IllegalArgumentException("문서번호 종류와 테넌트가 필요합니다.");
        }
        String issueDate = LocalDate.now(clock).format(DATE_FORMAT);
        Long sequence = idSequenceService.nextValue(type.getGeneratorKey(), tenantId.toString(), issueDate);
        if (sequence == null) {
            throw new IllegalStateException("문서번호 순번을 발급하지 못했습니다.");
        }
        return String.format(Locale.ROOT, "%s-%s-%04d", type.getPrefix(), issueDate, sequence);
    }
}
