package egovframework.let.co.master.customer.service;

import java.util.List;

import egovframework.let.co.master.customer.domain.model.CustomerPickerKind1VO;
import egovframework.let.co.master.customer.domain.model.CustomerPickerVO;

/** 거래처 선택 도움창 조회. 메뉴 권한 없이 로그인 사용자 누구나 쓰므로 선택에 필요한 항목만 돌려준다. */
public interface CustomerPickerService {

    /** 한 번에 돌려주는 최대 건수. */
    int MAX_ROWS = 1000;

    /**
     * 사용 중인 거래처를 통합검색어·분류1로 조회한다. 분류1은 ID가 있으면 ID, 없으면 시스템 코드로 거른다. 모두 비어 있으면 전체.
     *
     * @throws IllegalArgumentException 검색어가 너무 길거나 알 수 없는 시스템 코드일 때
     */
    List<CustomerPickerVO> listCustomers(Long tenantId, String keyword, Long businessKind1, String businessKind1SystemCode)
            throws Exception;

    /** 사용 중인 분류1(레벨 1) 선택지. */
    List<CustomerPickerKind1VO> listKind1Options(Long tenantId) throws Exception;
}
