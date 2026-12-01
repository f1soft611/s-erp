package egovframework.com.common.service;

import java.time.Clock;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** 공개 공유 API의 키(IP)별 분당 요청 제한. 서버 한 대 기준 메모리 제한이다. */
@Component
public class ShareRateLimiter {

    private static final long WINDOW_MS = 60_000L;
    private static final int MAX_KEYS = 10_000;

    private final int maxPerMinute;
    private final Clock clock;
    private final Map<String, Deque<Long>> hits = new ConcurrentHashMap<String, Deque<Long>>();

    @Autowired
    public ShareRateLimiter(@Value("${common.share.rate-limit-per-minute:30}") int maxPerMinute) {
        this(maxPerMinute, Clock.systemDefaultZone());
    }

    public ShareRateLimiter(int maxPerMinute, Clock clock) {
        this.maxPerMinute = maxPerMinute;
        this.clock = clock;
    }

    public boolean tryAcquire(String key) {
        long now = clock.millis();
        if (hits.size() > MAX_KEYS) {
            prune(now);
        }
        Deque<Long> deque = hits.computeIfAbsent(key == null ? "" : key, k -> new ArrayDeque<Long>());
        synchronized (deque) {
            while (!deque.isEmpty() && now - deque.peekFirst() >= WINDOW_MS) {
                deque.pollFirst();
            }
            if (deque.size() >= maxPerMinute) {
                return false;
            }
            deque.addLast(now);
            return true;
        }
    }

    private void prune(long now) {
        Iterator<Map.Entry<String, Deque<Long>>> it = hits.entrySet().iterator();
        while (it.hasNext()) {
            Deque<Long> deque = it.next().getValue();
            synchronized (deque) {
                if (deque.isEmpty() || now - deque.peekLast() >= WINDOW_MS) {
                    it.remove();
                }
            }
        }
    }
}
