package egovframework.com.config;

import egovframework.let.system.tenants.routing.TenantRoutingDataSource;
import java.util.HashMap;
import java.util.Map;

import javax.annotation.PostConstruct;
import javax.sql.DataSource;

import org.apache.commons.dbcp2.BasicDataSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * @ClassName : EgovConfigAppDatasource.java
 * @Description : DataSource 설정
 *
 * @author : 윤주호
 * @since  : 2021. 7. 20
 * @version : 1.0
 *
 * <pre>
 * << 개정이력(Modification Information) >>
 *
 *   수정일              수정자               수정내용
 *  -------------  ------------   ---------------------
 *   2021. 7. 20    윤주호               최초 생성
 * </pre>
 *
 */
@Configuration
public class EgovConfigAppDatasource {

	/**
	 *  @Value 을 어노테이션을 이용하는 방법
	 */
	//	@Value("${Globals.DbType}")
	//	private String dbType;
	//
	//	@Value("${Globals.DriverClassName}")
	//	private String className;
	//
	//	@Value("${Globals.Url}")
	//	private String url;
	//
	//	@Value("${Globals.UserName}")
	//	private String userName;
	//
	//	@Value("${Globals.Password}")
	//	private String password;

	/**
	 *  Environment 의존성 주입하여 사용하는 방법
	 */

	static final int DEFAULT_POOL_MAX_TOTAL = 20;

	static final long DEFAULT_POOL_MAX_WAIT_MILLIS = 20000L;

	static final int DEFAULT_SEQUENCE_POOL_MAX_TOTAL = 5;

	@Autowired
	Environment env;

	private String dbType;

	private String className;

	private String url;

	private String userName;

	private String password;

	@PostConstruct
	void init() {
		dbType = env.getProperty("Globals.DbType");
		//Exception 처리 필요
		className = env.getProperty("Globals." + dbType + ".DriverClassName");
		url = env.getProperty("Globals." + dbType + ".Url");
		userName = env.getProperty("Globals." + dbType + ".UserName");
		password = env.getProperty("Globals." + dbType + ".Password");
	}

	/**
	 * @return [dataSource 설정] basicDataSource 설정
	 */
	private DataSource basicDataSource() {
		BasicDataSource basicDataSource = new BasicDataSource();
		basicDataSource.setDriverClassName(className);
		basicDataSource.setUrl(url);
		basicDataSource.setUsername(userName);
		basicDataSource.setPassword(password);
		// 풀 크기: DBCP2 기본(8)이 아니라 20개(오너 확정 2026-12-07). Globals.Pool.MaxTotal 로 바꿀 수 있다.
		// 풀이 3개(platform/central/dataSource)라 서버 1대가 최대 60개를 쓴다(DB max_connections 100).
		basicDataSource.setMaxTotal(env.getProperty("Globals.Pool.MaxTotal", Integer.class, DEFAULT_POOL_MAX_TOTAL));
		// 연결 대기 상한: 기본(무제한) 대신 20초 뒤 오류로 끝나 풀 고갈이 "멈춤"으로 보이지 않게 한다. Globals.Pool.MaxWaitMillis 로 변경.
		basicDataSource.setMaxWaitMillis(
				env.getProperty("Globals.Pool.MaxWaitMillis", Long.class, DEFAULT_POOL_MAX_WAIT_MILLIS));
		return basicDataSource;
	}

	/**
	 * @return [DataSource 설정]
	 */
	@Bean(name = "platformDataSource")
	public DataSource platformDataSource() {
		return basicDataSource();
	}

	@Bean(name = "centralDataSource")
	public DataSource centralDataSource() {
		return basicDataSource();
	}

	static final int DEFAULT_TENANT_POOL_MAX_TOTAL = 10;

	static final int TENANT_SEQUENCE_POOL_MAX_TOTAL = 1;

	@Bean(name = {"dataSource", "egov.dataSource", "egovDataSource"})
	@Primary
	public DataSource dataSource() {
		int maxTotal = env.getProperty("Globals.TenantPool.MaxTotal", Integer.class, DEFAULT_TENANT_POOL_MAX_TOTAL);
		return new TenantRoutingDataSource(basicDataSource(), dbName -> tenantPool(dbName, maxTotal),
				dbName -> backgroundPool(dbName, maxTotal));
	}

	/** 모든 테넌트를 도는 예약 작업용 풀. 연결을 남기지 않아 테넌트 수만큼 연결이 쌓이지 않는다. */
	private DataSource backgroundPool(String dbName, int maxTotal) {
		BasicDataSource pool = (BasicDataSource) tenantPool(dbName, maxTotal);
		pool.setMaxIdle(0);
		return pool;
	}

	/** 테넌트 DB 풀. 연결 한도 때문에 작게 두고, 30초 동안 쓰지 않은 연결은 닫는다. */
	private DataSource tenantPool(String dbName, int maxTotal) {
		BasicDataSource pool = (BasicDataSource) basicDataSource();
		pool.setUrl(TenantRoutingDataSource.withDatabase(url, dbName));
		pool.setMaxTotal(maxTotal);
		pool.setMaxIdle(maxTotal);
		pool.setMinIdle(0);
		pool.setTimeBetweenEvictionRunsMillis(10_000L);
		pool.setMinEvictableIdleTimeMillis(30_000L);
		return pool;
	}


	/**
	 * 채번 전용 소형 풀. 업무 트랜잭션이 업무 연결을 잡은 채 채번용 연결을 하나 더 요청하면 업무 풀이 고갈될 수 있어,
	 * 채번(자동 커밋 한 문장)은 별도 풀에서 처리한다(오너 확정 2026-12-07). Globals.SequencePool.MaxTotal 로 변경(기본 5).
	 * 서버 1대 최대 연결 = 업무 풀 3개 x 20 + 채번 5 = 65 (DB max_connections 100).
	 */
	@Bean(name = "sequenceDataSource")
	public DataSource sequenceDataSource() {
		BasicDataSource sequenceSource = (BasicDataSource) basicDataSource();
		sequenceSource.setMaxTotal(env.getProperty("Globals.SequencePool.MaxTotal", Integer.class,
				DEFAULT_SEQUENCE_POOL_MAX_TOTAL));
		return new TenantRoutingDataSource(sequenceSource,
				dbName -> tenantPool(dbName, TENANT_SEQUENCE_POOL_MAX_TOTAL),
				dbName -> backgroundPool(dbName, TENANT_SEQUENCE_POOL_MAX_TOTAL));
	}

	@Bean
	public JdbcTemplate jdbcTemplate(DataSource dataSource) {
		return new JdbcTemplate(dataSource);
	}
}
