package egovframework.com.common.service.impl;

import egovframework.let.system.tenants.routing.TenantFeatureGuard;
import java.util.HashMap;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.domain.model.CommonShortLinkVO;
import egovframework.com.common.domain.repository.CommonShortLinkDAO;
import egovframework.com.common.service.ShareCredentialGenerator;
import egovframework.com.common.service.ShortLinkContentAccess;
import egovframework.com.common.service.CommonShortLinkService;

@Service
public class CommonShortLinkServiceImpl implements CommonShortLinkService {
    private static final long MAX_SAFE_ID = 9_007_199_254_740_991L;
    private final CommonShortLinkDAO dao;
    private final ShareCredentialGenerator generator;
    private final ShortLinkContentAccess access;

    public CommonShortLinkServiceImpl(CommonShortLinkDAO dao, ShareCredentialGenerator generator,
            ShortLinkContentAccess access) {
        this.dao = dao;
        this.generator = generator;
        this.access = access;
    }

    public String issueInternal(LoginVO user, String contentType, Long contentId) throws Exception {
        TenantFeatureGuard.requireCentralDb();
        requireUser(user);
        if (contentId == null || contentId <= 0 || contentId > MAX_SAFE_ID) {
            throw unavailable();
        }
        requireReadable(user, contentType, contentId);
        for (int attempt = 0; attempt < 5; attempt++) {
            String code = generator.newShortToken();
            if (dao.insertInternal(code, user.getTenantId(), contentType, contentId, user.getId()) == 1) {
                return code;
            }
        }
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "공유 링크를 생성하지 못했습니다.");
    }

    public CommonShortLinkVO resolveInternal(LoginVO user, String code) throws Exception {
        requireUser(user);
        if (code == null || !code.matches("[A-Za-z0-9_-]{21}[AQgw]")) {
            throw unavailable();
        }
        CommonShortLinkVO row = dao.findByCode(code);
        if (row == null || !"INTERNAL".equals(row.getLinkScope()) || !user.getTenantId().equals(row.getTenantId())) {
            throw unavailable();
        }
        requireReadable(user, row.getContentType(), row.getContentId());
        return row;
    }

    public String scopeOf(String code) {
        if (code == null || !code.matches("[A-Za-z0-9_-]{21}[AQgw]")) {
            return null;
        }
        CommonShortLinkVO row = dao.findByCode(code);
        if (row == null || !("INTERNAL".equals(row.getLinkScope()) || "EXTERNAL".equals(row.getLinkScope()))) {
            return null;
        }
        return row.getLinkScope();
    }

    public Map<String, Object> resolveInternalDetails(LoginVO user, String code) throws Exception {
        CommonShortLinkVO row = resolveInternal(user, code);
        String destination;
        switch (row.getContentType()) {
            case "DOCUMENT": destination = "/groupware/doc/write?documentId="; break;
            case "NOTICE": destination = "/groupware/community/notice?dashboardPostId="; break;
            case "WORKSPACE_POST": destination = "/groupware/community/workspace?workspacePostId="; break;
            case "SALES_QUOTATION": destination = "/sales/quotation/quotation-status?quotationId="; break;
            case "SALES_ORDER": destination = "/sales/order/status?salesOrderId="; break;
            case "SALES_DELIVERY_PLAN": destination = "/sales/delivery-plan/delivery-plan-status?deliveryPlanId="; break;
            case "SALES_DELIVERY": destination = "/sales/delivery/delivery-status?deliveryId="; break;
            case "SALES_STATEMENT": destination = "/sales/delivery/statement-status?statementId="; break;
            case "PURCHASE_REQUEST": destination = "/materials/request/request-status?purchaseRequestId="; break;
            case "PURCHASE_ORDER": destination = "/materials/order/order-status?purchaseOrderId="; break;
            case "PURCHASE_ARRIVAL": destination = "/materials/arrival/arrival-status?purchaseArrivalId="; break;
            case "PURCHASE_RECEIPT": destination = "/materials/receipt/receipt-status?purchaseReceiptId="; break;
            case "PURCHASE_OUTBOUND_REQUEST": destination = "/materials/outbound/outbound-request-status?purchaseOutboundRequestId="; break;
            case "QUALITY_INSPECTION": destination = "/quality/inspect/inspect-status?qualityInspectionId="; break;
            case "WORK_STANDARD": destination = "/co/work-standard/work-standard-status?workStandardId="; break;
            case "STOCK_OPENING": destination = "/stock/opening-status?openingId="; break;
            case "PRODUCTION_PACKAGE": destination = "/pr/order/status?productionPackageId="; break;
            case "PRODUCTION_BATCH": destination = "/pr/order/status?productionBatchId="; break;
            default: throw unavailable();
        }
        Map<String, Object> item = new HashMap<String, Object>();
        item.put("contentType", row.getContentType());
        item.put("contentId", row.getContentId());
        item.put("destination", destination + row.getContentId());
        if ("NOTICE".equals(row.getContentType())) {
            item.put("preview", access.noticePreview(user, row.getContentId()));
        } else if ("WORKSPACE_POST".equals(row.getContentType())) {
            item.put("preview", access.workspacePostPreview(user, row.getContentId()));
        }
        return item;
    }

    private static void requireUser(LoginVO user) {
        if (user == null || user.getId() == null || user.getId().trim().isEmpty()
                || user.getTenantId() == null || user.getTenantId() <= 0) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.");
        }
    }

    private void requireReadable(LoginVO user, String contentType, Long contentId) throws Exception {
        try {
            access.requireReadable(user, contentType, contentId);
        } catch (AccessDeniedException e) {
            throw unavailable();
        } catch (ResponseStatusException e) {
            if (e.getStatus() == HttpStatus.FORBIDDEN) throw unavailable();
            throw e;
        }
    }

    private static ResponseStatusException unavailable() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "접근할 수 없는 링크입니다.");
    }
}
