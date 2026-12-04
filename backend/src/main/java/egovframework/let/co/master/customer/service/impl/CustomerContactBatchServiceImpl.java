package egovframework.let.co.master.customer.service.impl;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Stream;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import egovframework.let.co.master.customer.domain.model.CustomerContactBatchChangeSetVO;
import egovframework.let.co.master.customer.domain.model.CustomerContactBatchSaveRequestVO;
import egovframework.let.co.master.customer.domain.model.CustomerContactBatchSaveResultVO;
import egovframework.let.co.master.customer.domain.model.CustomerContactChangeVO;
import egovframework.let.co.master.customer.domain.model.CustomerContactVO;
import egovframework.let.co.master.customer.service.CustomerContactBatchService;
import egovframework.let.co.master.customer.service.CustomerContactService;

@Service("customerContactBatchService")
public class CustomerContactBatchServiceImpl extends EgovAbstractServiceImpl implements CustomerContactBatchService {

    private final CustomerContactService customerContactService;

    public CustomerContactBatchServiceImpl(CustomerContactService customerContactService) {
        this.customerContactService = customerContactService;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public CustomerContactBatchSaveResultVO saveBatch(
            Long tenantId, Long currentUserId, Long customerId,
            CustomerContactBatchSaveRequestVO payload) throws Exception {
        if (payload == null) {
            throw new IllegalArgumentException("저장 요청이 비어 있습니다.");
        }
        CustomerContactBatchChangeSetVO changes = payload.getContacts() == null
                ? new CustomerContactBatchChangeSetVO() : payload.getContacts();

        for (CustomerContactChangeVO row : changes.getInsertedRows()) {
            validateContactRow(row);
        }
        for (CustomerContactChangeVO row : changes.getUpdatedRows()) {
            validateContactRow(row);
            requireContactId(row.getContactId());
        }
        for (CustomerContactChangeVO row : changes.getDeletedRows()) {
            if (row == null) {
                throw new IllegalArgumentException("거래처담당자 변경 행이 비어 있습니다.");
            }
            requireContactId(row.getContactId());
        }

        Set<String> requestIds = new HashSet<>();
        Stream.concat(
                Stream.concat(changes.getInsertedRows().stream(), changes.getUpdatedRows().stream()),
                changes.getDeletedRows().stream()
        ).forEach(row -> {
            if (StringUtils.hasText(row.getContactId()) && !requestIds.add(row.getContactId())) {
                throw new IllegalArgumentException("거래처담당자 요청 행 ID가 중복되었습니다.");
            }
        });

        CustomerContactBatchSaveResultVO result = new CustomerContactBatchSaveResultVO();
        List<CustomerContactVO> savedContacts = new ArrayList<>();
        for (CustomerContactChangeVO row : changes.getInsertedRows()) {
            CustomerContactVO saved = customerContactService.createContact(tenantId, currentUserId, customerId, row);
            savedContacts.add(saved);
            if (StringUtils.hasText(row.getContactId())) {
                result.getRowIdMappings().put(row.getContactId(), saved.getContactId());
            }
        }
        for (CustomerContactChangeVO row : changes.getUpdatedRows()) {
            Long contactId = requireContactId(row.getContactId());
            CustomerContactVO saved = customerContactService.updateContact(
                    tenantId, currentUserId, customerId, contactId, row);
            savedContacts.add(saved);
            result.getRowIdMappings().put(row.getContactId(), saved.getContactId());
        }
        for (CustomerContactChangeVO row : changes.getDeletedRows()) {
            Long contactId = requireContactId(row.getContactId());
            customerContactService.deleteContact(tenantId, customerId, contactId);
        }

        result.setContacts(savedContacts);
        return result;
    }

    private void validateContactRow(CustomerContactChangeVO row) {
        if (row == null) {
            throw new IllegalArgumentException("거래처담당자 변경 행이 비어 있습니다.");
        }
        if (!StringUtils.hasText(row.getContactName())) {
            throw new IllegalArgumentException("거래처담당자명은 필수입니다.");
        }
        if (!StringUtils.hasText(row.getGender())) {
            throw new IllegalArgumentException("성별은 M 또는 F여야 합니다.");
        }
        if (!StringUtils.hasText(row.getMobilePhone())) {
            throw new IllegalArgumentException("핸드폰은 필수입니다.");
        }
    }

    private Long requireContactId(String value) {
        if (value != null && value.trim().matches("[0-9]+")) {
            try {
                Long id = Long.valueOf(value.trim());
                if (id > 0) {
                    return id;
                }
            } catch (NumberFormatException ex) {
                throw new IllegalArgumentException("거래처담당자 ID가 올바르지 않습니다.", ex);
            }
        }
        throw new IllegalArgumentException("거래처담당자 ID가 올바르지 않습니다.");
    }
}
