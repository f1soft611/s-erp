package egovframework.let.co.master.material.domain.model;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "품목 도움창 검색 조건. 테넌트는 인증 정보에서 결정")
public class MaterialPickerSearchCondition {
    @Schema(description = "통합검색어. 품목관리 목록의 keyword와 같은 대상(코드·품목명·영문명·모델명·통합검색명칭)")
    private String keyword;
    @Schema(description = "허용 품목계정 코드 목록(쉼표 구분, 최대 20개). 없으면 모든 계정")
    private String materialTypeCodes;
    @Schema(description = "거래처 ID. 없으면 전체 조회")
    private String customerId;
    @Schema(description = "거래구분 매입/매출. 없으면 매입·매출 모두 연결로 보고 단가 값은 주지 않는다", allowableValues = {"매입", "매출"})
    private String tradeType;
    @Schema(description = "true이면 거래처가 있어도 전체 품목을 돌려준다. 기본 false")
    private boolean includeAll;
    @Schema(description = "단가 기준일 yyyy-MM-dd. 없으면 서버 오늘")
    private String baseDate;
    @Schema(description = "true이면 품군(parent_at=Y)과 품군에 속한 품규만 돌려주고, 조건에 맞는 품규의 품군은 relatedOnly=Y로 함께 돌려준다. 기본 false")
    private boolean hierarchyOnly;
    @Schema(description = "true이면 품목계정 필터를 유지하면서 조회된 품목의 누락 부모를 relatedOnly=Y 문맥 행으로 추가한다. 기본 false")
    private boolean includeParentContext;
    @Schema(description = "true이면 각 품목의 작업표준서 등록 여부(workStandardRegistered Y/N)를 함께 돌려준다. 기본 false")
    private boolean includeWorkStandard;
}
