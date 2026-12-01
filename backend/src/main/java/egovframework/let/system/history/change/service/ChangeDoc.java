package egovframework.let.system.history.change.service;

/**
 * 업무 변경 이력을 남길 수 있는 문서 종류 등록부. 새 업무는 여기에 한 줄을 추가해야 기록할 수 있다.
 * <p>
 * 인자: 모듈 코드(module_cd), 화면 표시명, 문서별 이력 조회에 필요한 메뉴 READ 경로.
 * doc_type 에는 enum 이름이 저장된다.
 * @author S-ERP
 * @since 2026.12.01
 * @version 1.0
 */
public enum ChangeDoc {

    SALES_ORDER("SALES", "수주", "/sales/order/status");

    private final String moduleCd;
    private final String label;
    private final String readMenuPath;

    ChangeDoc(String moduleCd, String label, String readMenuPath) {
        this.moduleCd = moduleCd;
        this.label = label;
        this.readMenuPath = readMenuPath;
    }

    public String getModuleCd() {
        return moduleCd;
    }

    public String getLabel() {
        return label;
    }

    /** 문서별 이력 조회 API 가 확인하는 메뉴 READ 권한 경로 */
    public String getReadMenuPath() {
        return readMenuPath;
    }

    /** doc_type 문자열로 찾는다. 등록되지 않았거나 null 이면 null. */
    public static ChangeDoc fromName(String name) {
        if (name == null) {
            return null;
        }
        for (ChangeDoc doc : values()) {
            if (doc.name().equals(name)) {
                return doc;
            }
        }
        return null;
    }
}
