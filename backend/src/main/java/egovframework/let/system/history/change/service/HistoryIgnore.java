package egovframework.let.system.history.change.service;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * 업무 변경 이력 스냅샷에서 제외할 필드 표시. 화면 표시 전용 값(프로필 이미지, 작성자 여부 등)에 붙인다.
 * 비밀번호·토큰 같은 이름의 필드는 붙이지 않아도 서비스가 전역 규칙으로 제외한다.
 * @author S-ERP
 * @since 2026.12.01
 * @version 1.0
 */
@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target({ ElementType.FIELD, ElementType.METHOD })
public @interface HistoryIgnore {
}
