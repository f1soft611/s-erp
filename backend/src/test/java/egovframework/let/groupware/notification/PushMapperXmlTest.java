package egovframework.let.groupware.notification;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.sql.PreparedStatement;
import java.util.Collections;
import javax.xml.parsers.DocumentBuilderFactory;
import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.executor.Executor;
import org.apache.ibatis.mapping.MappedStatement;
import org.apache.ibatis.mapping.BoundSql;
import org.apache.ibatis.scripting.defaults.DefaultParameterHandler;
import org.apache.ibatis.session.Configuration;
import org.apache.ibatis.session.RowBounds;
import org.apache.ibatis.session.defaults.DefaultSqlSession;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;
import egovframework.let.groupware.notification.domain.model.PushSubscriptionVO;
import egovframework.let.groupware.notification.domain.repository.PushSubscriptionDAO;

class PushMapperXmlTest {

    private static final String SUBSCRIPTION_RESOURCE =
            "egovframework/mapper/let/groupware/notification/PushSubscription_SQL_postgresql.xml";
    private static final String DELIVERY_RESOURCE =
            "egovframework/mapper/let/groupware/notification/PushDelivery_SQL_postgresql.xml";

    @Test
    void endpointHashLookupBindsDaoBytesThroughTheActualMyBatisSession() throws Exception {
        Configuration configuration = new Configuration();
        parseMapper(configuration, SUBSCRIPTION_RESOURCE);
        Executor executor = mock(Executor.class);
        PreparedStatement jdbc = mock(PreparedStatement.class);
        PushSubscriptionVO subscription = new PushSubscriptionVO();
        when(executor.query(any(MappedStatement.class), any(), any(RowBounds.class), any()))
                .thenAnswer(invocation -> {
                    MappedStatement statement = invocation.getArgument(0);
                    Object parameter = invocation.getArgument(1);
                    BoundSql sql = statement.getBoundSql(parameter);
                    new DefaultParameterHandler(statement, parameter, sql).setParameters(jdbc);
                    return Collections.singletonList(subscription);
                });
        DefaultSqlSession session = new DefaultSqlSession(configuration, executor);
        PushSubscriptionDAO dao = new PushSubscriptionDAO() {
            @Override
            public <T> T selectOne(String statement, Object parameter) {
                return session.selectOne(statement, parameter);
            }
        };
        byte[] hash = new byte[32];

        assertSame(subscription, dao.selectSubscriptionByEndpointHash(hash));
        verify(jdbc).setBytes(1, hash);
    }

    @Test
    void subscriptionWritesAreBoundToAuthenticatedOwnerAndEndpointConflictsTransferIdempotently()
            throws Exception {
        Document mapper = readMapper(SUBSCRIPTION_RESOURCE);
        String upsert = statement(mapper, "insert", "upsertSubscription");
        String deactivate = statement(mapper, "update", "deactivateSubscription");

        assertTrue(upsert.contains("INSERT INTO public.tb_push_subscription"));
        assertTrue(upsert.contains("( tenant_id, user_id, endpoint_hash"));
        assertTrue(upsert.contains("#{tenantId, jdbcType=BIGINT}")
                && upsert.contains("#{userId, jdbcType=BIGINT}"));
        assertTrue(upsert.contains("ON CONFLICT (endpoint_hash) DO UPDATE"));
        assertTrue(upsert.contains("tenant_id = EXCLUDED.tenant_id"));
        assertTrue(upsert.contains("user_id = EXCLUDED.user_id"));
        assertTrue(upsert.contains("endpoint_ciphertext = EXCLUDED.endpoint_ciphertext"));
        assertTrue(upsert.contains("keys_ciphertext = EXCLUDED.keys_ciphertext"));
        assertTrue(deactivate.contains("tenant_id = #{tenantId, jdbcType=BIGINT}"));
        assertTrue(deactivate.contains("user_id = #{userId, jdbcType=BIGINT}"));
        assertTrue(deactivate.contains("subscription_id = #{subscriptionId, jdbcType=BIGINT}"));
    }

    @Test
    void subscriptionOwnerLockAndStatusLookupAreTenantAndUserScoped() throws Exception {
        Document mapper = readMapper(SUBSCRIPTION_RESOURCE);
        String ownerLock = statement(mapper, "select", "lockSubscriptionOwner");
        String ownedSubscription = statement(mapper, "select", "selectSubscription");
        String endpointLookup = statement(mapper, "select", "selectSubscriptionByEndpointHash");

        assertTrue(ownerLock.contains("FROM public.tb_user"));
        assertTrue(ownerLock.contains("tenant_id = #{tenantId, jdbcType=BIGINT}"));
        assertTrue(ownerLock.contains("user_id = #{userId, jdbcType=BIGINT}"));
        assertTrue(ownerLock.contains("FOR UPDATE"));
        assertTrue(ownedSubscription.contains("tenant_id = #{tenantId, jdbcType=BIGINT}"));
        assertTrue(ownedSubscription.contains("user_id = #{userId, jdbcType=BIGINT}"));
        assertTrue(ownedSubscription.contains("subscription_id = #{subscriptionId, jdbcType=BIGINT}"));
        assertTrue(endpointLookup.contains("endpoint_hash = #{endpointHash, jdbcType=BINARY}"));
    }

    @Test
    void databaseConstraintsMakeOutboxAndDeliveryCreationIdempotent() throws Exception {
        String migration = readText("DATABASE/20261103/20261103_001_create_web_push_delivery.sql");
        String normalized = migration.replaceAll("\\s+", " ");

        assertTrue(normalized.contains("endpoint_hash BYTEA NOT NULL UNIQUE"));
        assertTrue(normalized.contains("notification_id BIGINT NOT NULL UNIQUE"));
        assertTrue(normalized.contains("UNIQUE (outbox_id, subscription_id)"));
        assertTrue(normalized.contains("FOREIGN KEY (notification_id)"));
        assertTrue(normalized.contains("FOREIGN KEY (outbox_id)"));
        assertTrue(normalized.contains("FOREIGN KEY (subscription_id)"));
    }

    @Test
    void claimsUseSingleStatementSkipLockedLeasesAndRetriesAreLeaseGuarded() throws Exception {
        Document mapper = readMapper(DELIVERY_RESOURCE);
        String outboxClaim = statement(mapper, "select", "claimOutboxes");
        String deliveryClaim = statement(mapper, "select", "claimDeliveries");
        String retry = statement(mapper, "update", "scheduleDeliveryRetry");
        String deliveryInsert = statement(mapper, "insert", "insertDelivery");

        assertClaim(outboxClaim);
        assertClaim(deliveryClaim);
        assertTrue(outboxClaim.contains("status = 'SENDING' AND lease_until <= CURRENT_TIMESTAMP"));
        assertTrue(deliveryClaim.contains("delivery.status = 'SENDING' AND delivery.lease_until <= CURRENT_TIMESTAMP"));
        assertTrue(deliveryInsert.contains("ON CONFLICT (outbox_id, subscription_id) DO NOTHING"));
        assertTrue(retry.contains("SET status = 'RETRY_QUEUED'"));
        assertTrue(retry.contains(
                "next_attempt_at = CURRENT_TIMESTAMP + (#{delaySeconds, jdbcType=BIGINT} * INTERVAL '1 second')"));
        assertTrue(deliveryClaim.contains("LOCALTIMESTAMP - delivery.created_at"));
        assertTrue(statement(mapper, "update", "markDeliveryPermanentFailure").contains("last_error_code"));
        assertTrue(statement(mapper, "update", "markDeliveryExhausted").contains("last_error_code"));
        assertTrue(retry.contains("lease_token = #{leaseToken"));
        assertTrue(retry.contains("lease_until > CURRENT_TIMESTAMP"));
    }

    @Test
    void leaseDeadlinesUseDatabaseClockInsteadOfApplicationLocalDateTime() throws Exception {
        Document mapper = readMapper(DELIVERY_RESOURCE);
        String outboxClaim = statement(mapper, "select", "claimOutboxes");
        String deliveryClaim = statement(mapper, "select", "claimDeliveries");
        String renew = statement(mapper, "update", "renewDeliveryLease");

        assertTrue(outboxClaim.contains("CURRENT_TIMESTAMP + (#{leaseSeconds, jdbcType=BIGINT} * INTERVAL '1 second')"));
        assertTrue(deliveryClaim.contains("CURRENT_TIMESTAMP + (#{leaseSeconds, jdbcType=BIGINT} * INTERVAL '1 second')"));
        assertTrue(renew.contains("CURRENT_TIMESTAMP + (#{leaseSeconds, jdbcType=BIGINT} * INTERVAL '1 second')"));
        assertTrue(!outboxClaim.contains("#{leaseUntil"));
        assertTrue(!deliveryClaim.contains("#{leaseUntil"));
        assertTrue(!renew.contains("#{leaseUntil"));
    }


    @Test
    void staleOutboxExpiryOnlyTouchesPendingRowsAndUsesTheDatabaseClock() throws Exception {
        String expire = statement(readMapper(DELIVERY_RESOURCE), "update", "expireStaleOutboxes");

        assertTrue(expire.contains("SET status = 'FAILED'"));
        assertTrue(expire.contains("WHERE status IN ('QUEUED', 'PENDING')"));
        assertTrue(expire.contains(
                "created_at < CURRENT_TIMESTAMP - (#{maxAgeSeconds, jdbcType=BIGINT} * INTERVAL '1 second')"));
    }

    // 같은 DB를 보는 옛 빌드는 PENDING·PROCESSING·RETRY_WAIT만 가져간다.
    @Test
    void newWorkUsesStatusesThatOlderBuildsNeverClaim() throws Exception {
        Document mapper = readMapper(DELIVERY_RESOURCE);

        assertTrue(statement(mapper, "insert", "insertOutbox").contains("'QUEUED'"));
        assertTrue(statement(mapper, "insert", "insertDelivery").contains("'QUEUED'"));
        assertTrue(statement(mapper, "select", "claimOutboxes").contains("SET status = 'SENDING'"));
        assertTrue(statement(mapper, "select", "claimDeliveries").contains("SET status = 'SENDING'"));
        for (String id : new String[] {"markOutboxExpanded", "markOutboxNoRecipient", "markOutboxFailed",
                "markDeliverySent", "renewDeliveryLease", "scheduleDeliveryRetry", "markDeliveryPermanentFailure",
                "markDeliveryExhausted", "markDeliverySuppressed"}) {
            assertTrue(statement(mapper, "update", id).contains("AND status = 'SENDING'"), id);
        }
        String completed = statement(mapper, "update", "markOutboxCompleted");
        assertTrue(completed.contains("'QUEUED', 'SENDING', 'RETRY_QUEUED'"));
    }

    @Test
    void deliveryClaimCanReclaimRowsForInactiveSubscriptionsSoTheyCanBeSuppressed() throws Exception {
        String claim = statement(readMapper(DELIVERY_RESOURCE), "select", "claimDeliveries");

        assertTrue(claim.contains("LEFT JOIN public.tb_push_subscription"));
        assertTrue(!claim.contains("subscription.status = 'ACTIVE'"));
    }

    @Test
    void bothMappersParseAndExposeTheirStatementsForTheExistingMapperDiscoveryPattern()
            throws Exception {
        Resource[] discovered = new PathMatchingResourcePatternResolver()
                .getResources("classpath*:/egovframework/mapper/**/*_postgresql.xml");
        assertTrue(hasResource(discovered, "PushSubscription_SQL_postgresql.xml"));
        assertTrue(hasResource(discovered, "PushDelivery_SQL_postgresql.xml"));

        Configuration configuration = new Configuration();
        parseMapper(configuration, SUBSCRIPTION_RESOURCE);
        parseMapper(configuration, DELIVERY_RESOURCE);

        assertTrue(configuration.hasStatement("PushSubscriptionDAO.lockSubscriptionOwner"));
        assertTrue(configuration.hasStatement("PushSubscriptionDAO.upsertSubscription"));
        assertTrue(configuration.hasStatement("PushSubscriptionDAO.deactivateSubscription"));
        assertTrue(configuration.hasStatement("PushSubscriptionDAO.selectSubscription"));
        assertTrue(configuration.hasStatement("PushSubscriptionDAO.selectSubscriptionByEndpointHash"));
        assertTrue(configuration.hasStatement("PushSubscriptionDAO.selectSubscriptionForDelivery"));
        assertTrue(configuration.hasStatement("PushDeliveryDAO.insertOutbox"));
        assertTrue(configuration.hasStatement("PushDeliveryDAO.selectOutbox"));
        assertTrue(configuration.hasStatement("PushDeliveryDAO.claimOutboxes"));
        assertTrue(configuration.hasStatement("PushDeliveryDAO.claimDeliveries"));
        assertTrue(configuration.hasStatement("PushDeliveryDAO.renewDeliveryLease"));
        assertTrue(configuration.hasStatement("PushDeliveryDAO.scheduleDeliveryRetry"));
    }

    private static boolean hasResource(Resource[] resources, String fileName) throws Exception {
        for (Resource resource : resources) {
            if (fileName.equals(resource.getFilename())) {
                return true;
            }
        }
        return false;
    }

    private static void assertClaim(String statement) {
        String normalized = statement.replaceAll("\\s+", " ");
        assertTrue(normalized.startsWith("WITH candidates AS"));
        assertTrue(normalized.contains("FOR UPDATE SKIP LOCKED")
                || normalized.contains("FOR UPDATE OF delivery SKIP LOCKED"));
        int limitIndex = normalized.indexOf("LIMIT #{limit");
        int lockIndex = normalized.indexOf("FOR UPDATE");
        assertTrue(limitIndex >= 0 && lockIndex > limitIndex,
                "PostgreSQL LIMIT must precede the locking clause");
        assertTrue(normalized.contains("UPDATE public.tb_push_"));
        assertTrue(normalized.contains("lease_token = #{leaseToken"));
        assertTrue(normalized.contains("lease_until = CURRENT_TIMESTAMP + (#{leaseSeconds"));
        assertTrue(normalized.contains("RETURNING"));
        assertTrue(!normalized.contains(";"));
    }

    private static void parseMapper(Configuration configuration, String resource) throws Exception {
        try (InputStream input = PushMapperXmlTest.class.getClassLoader().getResourceAsStream(resource)) {
            if (input == null) {
                throw new IllegalStateException("Push mapper XML not found: " + resource);
            }
            new XMLMapperBuilder(input, configuration, resource, configuration.getSqlFragments()).parse();
        }
    }

    private static Document readMapper(String resource) throws Exception {
        try (InputStream input = PushMapperXmlTest.class.getClassLoader().getResourceAsStream(resource)) {
            if (input == null) {
                throw new IllegalStateException("Push mapper XML not found: " + resource);
            }
            DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
            factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", false);
            factory.setFeature("http://xml.org/sax/features/external-general-entities", false);
            factory.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            factory.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
            factory.setXIncludeAware(false);
            factory.setExpandEntityReferences(false);
            return factory.newDocumentBuilder().parse(input);
        }
    }

    private static String statement(Document mapper, String tag, String id) {
        NodeList statements = mapper.getElementsByTagName(tag);
        for (int index = 0; index < statements.getLength(); index++) {
            Element element = (Element) statements.item(index);
            if (id.equals(element.getAttribute("id"))) {
                return element.getTextContent().replaceAll("\\s+", " ").trim();
            }
        }
        throw new AssertionError("mapper statement not found: " + id);
    }

    private static String readText(String resource) throws Exception {
        return new String(Files.readAllBytes(Paths.get(resource)), StandardCharsets.UTF_8);
    }
}
