package egovframework.let.materials.lot.service.impl;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.materials.lot.domain.model.MaterialLotSourceVO;
import egovframework.let.materials.lot.domain.model.MaterialLotVO;
import egovframework.let.materials.lot.domain.repository.MaterialLotDAO;
import egovframework.let.materials.lot.service.MaterialLotService;

/**
 * 품목 LOT 채번 서비스 구현. 사양서 docs/spec/20261202/20261202_014_품목LOT채번_상세사양서.md
 * <p>
 * 잠금 최소화: 품목·약어 조회는 잠금 없는 SELECT, 관리품목 순번은 {@link MaterialLotSequenceIssuer}가
 * 별도 짧은 트랜잭션에서 발급, 미관리 품목 고정 LOT는 ON CONFLICT DO NOTHING으로 최초 1회만 INSERT한다.
 * </p>
 * @author S-ERP
 * @since 2026.12.02
 * @version 1.0
 */
@Service("materialLotService")
public class MaterialLotServiceImpl extends EgovAbstractServiceImpl implements MaterialLotService {

    private static final int MAX_ACTOR_LENGTH = 100;

    private final MaterialLotDAO materialLotDAO;
    private final MaterialLotSequenceIssuer sequenceIssuer;

    public MaterialLotServiceImpl(MaterialLotDAO materialLotDAO, MaterialLotSequenceIssuer sequenceIssuer) {
        this.materialLotDAO = materialLotDAO;
        this.sequenceIssuer = sequenceIssuer;
    }

    @Override
    public MaterialLotVO issueLot(Long tenantId, Long materialId, LocalDate manufactureDt, LocalDate expireDt,
            LocalDate receiptDt, String receiverId) throws Exception {
        String actorId = validate(tenantId, materialId, manufactureDt, receiptDt, receiverId);

        Map<String, Object> sourceParams = new HashMap<String, Object>();
        sourceParams.put("tenantId", tenantId);
        sourceParams.put("materialId", materialId);
        MaterialLotSourceVO source = materialLotDAO.selectLotSource(sourceParams);
        if (source == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "품목을 찾을 수 없습니다.");
        }
        if ("Y".equals(trim(source.getLotManagementAt()))) {
            return issueManagedLot(tenantId, source, manufactureDt, expireDt, receiptDt, actorId);
        }
        return issueFixedLot(tenantId, source, receiptDt, actorId);
    }

    /** 관리품목: 호출마다 새 LOT. */
    private MaterialLotVO issueManagedLot(Long tenantId, MaterialLotSourceVO source, LocalDate manufactureDt,
            LocalDate expireDt, LocalDate receiptDt, String actorId) throws Exception {
        String abbr = trim(source.getItemAbbr());
        if (abbr.isEmpty()) {
            throw conflict("품목계정의 약어(공통코드 ITEM_TYPE item_nm_abbr)가 없어 LOT 번호를 만들 수 없습니다.");
        }
        if (abbr.length() > MaterialLotNoRule.MAX_LOT_NO_LENGTH - MaterialLotNoRule.MANAGED_SUFFIX_LENGTH) {
            throw conflict("품목계정 약어가 너무 길어 LOT 번호를 만들 수 없습니다.");
        }
        Long sequence = sequenceIssuer.next(tenantId, abbr, receiptDt);
        if (sequence == null || sequence < 1 || sequence > MaterialLotNoRule.MAX_SEQUENCE) {
            throw conflict("오늘 발급할 수 있는 LOT 순번(ZZZZ)을 모두 사용했습니다.");
        }
        MaterialLotVO lot = new MaterialLotVO();
        lot.setMaterialId(source.getMaterialId());
        lot.setLotNo(MaterialLotNoRule.managedLotNo(abbr, receiptDt, sequence));
        lot.setManufactureDt(manufactureDt);
        // 사용자가 입력한 소비기한이 우선이고, 없으면 품목 소비기한 기준으로 제조일에서 계산한다.
        lot.setExpireDt(expireDt != null ? expireDt
                : MaterialLotNoRule.expireDate(manufactureDt, source.getExpiryedStatus(), source.getExpiryedCount()));
        lot.setReceiptDt(receiptDt);
        try {
            lot.setLotId(materialLotDAO.insertLot(lotParams(tenantId, lot, actorId)));
        } catch (DuplicateKeyException ex) {
            throw conflict("이미 사용 중인 LOT 번호입니다: " + lot.getLotNo());
        }
        lot.setCreated(true);
        return lot;
    }

    /** 미관리 품목: X+품목코드 고정 LOT. 최초 1회만 만들고 이후에는 기존 LOT를 잠그지 않고 돌려준다. */
    private MaterialLotVO issueFixedLot(Long tenantId, MaterialLotSourceVO source, LocalDate receiptDt, String actorId)
            throws Exception {
        MaterialLotVO lot = new MaterialLotVO();
        lot.setMaterialId(source.getMaterialId());
        lot.setLotNo(MaterialLotNoRule.fixedLotNo(trim(source.getMaterialCode())));
        lot.setReceiptDt(receiptDt);
        Long createdId = materialLotDAO.insertFixedLotIfAbsent(lotParams(tenantId, lot, actorId));
        if (createdId != null) {
            lot.setLotId(createdId);
            lot.setCreated(true);
            return lot;
        }

        Map<String, Object> byNo = new HashMap<String, Object>();
        byNo.put("tenantId", tenantId);
        byNo.put("lotNo", lot.getLotNo());
        MaterialLotVO existing = materialLotDAO.selectLotByNo(byNo);
        if (existing == null) {
            // 동시에 만들던 트랜잭션이 롤백된 드문 경우다. 다시 시도하도록 안내한다.
            throw conflict("LOT를 만드는 중 충돌이 발생했습니다. 다시 시도해 주세요.");
        }
        if (!source.getMaterialId().equals(existing.getMaterialId())) {
            throw conflict("같은 번호의 LOT가 다른 품목에 이미 있습니다: " + lot.getLotNo());
        }
        if (existing.getReceiptDt() == null) {
            Map<String, Object> first = new HashMap<String, Object>();
            first.put("tenantId", tenantId);
            first.put("lotId", existing.getLotId());
            first.put("receiptDt", receiptDt);
            first.put("actorId", actorId);
            materialLotDAO.markFirstReceipt(first);
            existing.setReceiptDt(receiptDt);
        }
        existing.setCreated(false);
        return existing;
    }

    @Override
    public void syncManagedLotDates(Long tenantId, String lotNo, LocalDate manufactureDt, LocalDate expireDt,
            String actorId) throws Exception {
        if (tenantId == null || trim(lotNo).isEmpty()) {
            return;
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("lotNo", trim(lotNo));
        params.put("manufactureDt", manufactureDt);
        params.put("expireDt", expireDt);
        params.put("actorId", actorId);
        materialLotDAO.updateManagedLotDates(params);
    }

    private static Map<String, Object> lotParams(Long tenantId, MaterialLotVO lot, String actorId) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("materialId", lot.getMaterialId());
        params.put("lotNo", lot.getLotNo());
        params.put("manufactureDt", lot.getManufactureDt());
        params.put("expireDt", lot.getExpireDt());
        params.put("receiptDt", lot.getReceiptDt());
        params.put("actorId", actorId);
        return params;
    }

    private static String validate(Long tenantId, Long materialId, LocalDate manufactureDt, LocalDate receiptDt,
            String receiverId) {
        if (tenantId == null || tenantId <= 0) {
            throw badRequest("테넌트 ID가 필요합니다.");
        }
        if (materialId == null || materialId <= 0) {
            throw badRequest("품목 ID가 필요합니다.");
        }
        if (receiptDt == null) {
            throw badRequest("입고일자가 필요합니다.");
        }
        if (manufactureDt != null && manufactureDt.isAfter(receiptDt)) {
            throw badRequest("제조일자는 입고일자보다 늦을 수 없습니다.");
        }
        String actorId = trim(receiverId);
        if (actorId.isEmpty() || actorId.length() > MAX_ACTOR_LENGTH) {
            throw badRequest("입고자 ID는 1~100자여야 합니다.");
        }
        return actorId;
    }

    private static String trim(String value) {
        return value == null ? "" : value.trim();
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }
}
