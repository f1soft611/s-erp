package egovframework.com.config;

import static org.junit.jupiter.api.Assertions.assertFalse;

import java.lang.reflect.Method;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.aop.PointcutAdvisor;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.service.impl.CommonShareServiceImpl;
import egovframework.let.uat.uia.service.impl.EgovLoginServiceImpl;

class EgovConfigAppTransactionTest {

	@DisplayName("로그인 액션은 전역 트랜잭션 포인트컷에서 제외된다")
	@Test
	void txAdvisor_doesNotWrapLoginActionLogin() throws Exception {
		EgovConfigAppTransaction config = new EgovConfigAppTransaction();
		PointcutAdvisor advisor = (PointcutAdvisor) config.txAdvisor(new DataSourceTransactionManager());

		Method actionLogin = EgovLoginServiceImpl.class.getMethod("actionLogin", LoginVO.class);

		assertFalse(advisor.getPointcut().getMethodMatcher().matches(actionLogin, EgovLoginServiceImpl.class));
	}

	@DisplayName("공유 코드 확인은 실패 기록이 롤백되지 않도록 전역 트랜잭션 포인트컷에서 제외된다")
	@Test
	void txAdvisor_doesNotWrapShareVerify() throws Exception {
		EgovConfigAppTransaction config = new EgovConfigAppTransaction();
		PointcutAdvisor advisor = (PointcutAdvisor) config.txAdvisor(new DataSourceTransactionManager());

		Method verify = CommonShareServiceImpl.class.getMethod("verify", String.class, String.class, String.class, String.class);
		Method cancel = CommonShareServiceImpl.class.getMethod("cancel", Long.class, String.class, Long.class);

		assertFalse(advisor.getPointcut().getMethodMatcher().matches(verify, CommonShareServiceImpl.class));
		// 다른 공유 메서드는 계속 트랜잭션 대상이다.
		org.junit.jupiter.api.Assertions.assertTrue(
				advisor.getPointcut().getMethodMatcher().matches(cancel, CommonShareServiceImpl.class));
	}

	@DisplayName("메일 발송은 SMTP 호출 동안 DB 연결을 잡지 않고 이력이 단계마다 저장되도록 트랜잭션에서 제외된다")
	@Test
	void txAdvisor_doesNotWrapShareMailSending() throws Exception {
		EgovConfigAppTransaction config = new EgovConfigAppTransaction();
		PointcutAdvisor advisor = (PointcutAdvisor) config.txAdvisor(new DataSourceTransactionManager());

		Method send = egovframework.com.common.service.impl.CommonMailSendServiceImpl.class.getMethod("sendShareMail",
				Long.class, String.class, Long.class, String.class, String.class, String.class);

		assertFalse(advisor.getPointcut().getMethodMatcher().matches(send,
				egovframework.com.common.service.impl.CommonMailSendServiceImpl.class));
	}

	@DisplayName("파일을 내려보내는 동안 DB 연결을 잡지 않도록 응답에 쓰는 메서드는 트랜잭션에서 제외된다")
	@Test
	void txAdvisor_doesNotWrapStreamingToTheResponse() throws Exception {
		PointcutAdvisor advisor = (PointcutAdvisor) new EgovConfigAppTransaction()
				.txAdvisor(new DataSourceTransactionManager());
		Class<?> files = egovframework.com.common.service.impl.CommonFileServiceImpl.class;

		Method download = files.getMethod("downloadFile", Long.class, Long.class,
				javax.servlet.http.HttpServletResponse.class);

		assertFalse(advisor.getPointcut().getMethodMatcher().matches(download, files));
	}
}
