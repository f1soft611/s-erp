package egovframework.let.co.master.workstandard.domain.model;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class WorkStandardKey {
    private Long tenantId;
    private Long workStandardId;
}
