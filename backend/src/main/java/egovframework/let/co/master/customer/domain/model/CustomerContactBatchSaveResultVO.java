package egovframework.let.co.master.customer.domain.model;

import java.io.Serializable;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "거래처담당자 일괄 저장 결과")
@Getter
@Setter
public class CustomerContactBatchSaveResultVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "등록 또는 수정된 거래처담당자 목록. 추가 행 다음에 수정 행 순서로 반환(삭제 행은 포함하지 않음)")
    private List<CustomerContactVO> contacts = new ArrayList<>();
    @Schema(description = "요청 행 ID와 저장된 실제 ID 매핑")
    private Map<String, Long> rowIdMappings = new LinkedHashMap<>();
}
