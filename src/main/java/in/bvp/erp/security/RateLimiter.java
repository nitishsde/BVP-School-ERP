package in.bvp.erp.security;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/** Sliding window limiter kept in memory. Every call that is allowed counts as one hit. */
@Component
public final class RateLimiter {
    private final Map<String, Deque<Long>> hits = new ConcurrentHashMap<>();
    private volatile long lastClean = 0;

    /** Returns true and records a hit when the key is under the limit, false when it is over. */
    public boolean allow(String key, int max, long windowMs) {
        long now = System.currentTimeMillis();
        cleanup(now);
        Deque<Long> q = hits.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (q) {
            while (!q.isEmpty() && now - q.peekFirst() > windowMs) q.pollFirst();
            if (q.size() >= max) return false;
            q.addLast(now);
            return true;
        }
    }

    private void cleanup(long now) {
        if (now - lastClean < 60_000) return;
        lastClean = now;
        hits.entrySet().removeIf(e -> {
            synchronized (e.getValue()) {
                Long last = e.getValue().peekLast();
                return last == null || now - last > 3_600_000;
            }
        });
    }
}
