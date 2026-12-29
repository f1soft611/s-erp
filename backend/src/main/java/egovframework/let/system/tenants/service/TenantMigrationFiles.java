package egovframework.let.system.tenants.service;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Component;

/** 배포본에 들어 있는 테넌트 SQL(db/tenant)의 버전 목록. 번호는 정수로 붙인다. */
@Component
public class TenantMigrationFiles {

    private static final Pattern NAME = Pattern.compile("V(\\d{1,6})__\\w+\\.sql");

    private final List<Integer> versions;

    @Autowired
    public TenantMigrationFiles() {
        this(scan());
    }

    TenantMigrationFiles(List<Integer> versions) {
        this.versions = versions;
    }

    private static List<Integer> scan() {
        List<Integer> found = new ArrayList<>();
        try {
            for (Resource resource : new PathMatchingResourcePatternResolver().getResources("classpath:db/tenant/V*.sql")) {
                Matcher matcher = NAME.matcher(String.valueOf(resource.getFilename()));
                if (matcher.matches()) {
                    found.add(Integer.valueOf(matcher.group(1)));
                }
            }
        } catch (IOException ex) {
            throw new IllegalStateException("테넌트 SQL 목록을 읽을 수 없습니다.", ex);
        }
        Collections.sort(found);
        return found;
    }

    /** 적용 버전보다 새 파일 수. 적용 버전을 모르면(중앙 DB 등) 0. */
    public int pendingCount(String appliedVersion) {
        if (appliedVersion == null || !appliedVersion.matches("\\d+")) {
            return 0;
        }
        int applied = Integer.parseInt(appliedVersion);
        int pending = 0;
        for (Integer version : versions) {
            if (version > applied) {
                pending++;
            }
        }
        return pending;
    }

    /** 다음에 적용할 버전. 없으면 null. */
    public Integer nextAfter(String appliedVersion) {
        for (Integer version : versions) {
            if (appliedVersion != null && appliedVersion.matches("\\d+") && version > Integer.parseInt(appliedVersion)) {
                return version;
            }
        }
        return null;
    }
}
