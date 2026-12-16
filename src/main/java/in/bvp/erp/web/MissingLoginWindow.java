package in.bvp.erp.web;

import java.util.LinkedHashMap;

final class MissingLoginWindow {
    record Count(int used, long seconds) {}
    private record State(int used,long until) {}
    private final LinkedHashMap<String,State> states = new LinkedHashMap<>();
    synchronized Count record(String id,long now) {
        State s=states.get(id);
        if (s!=null && s.until>now && s.used==5)
            return new Count(5,(s.until-now+999)/1000);
        int n=s==null || s.until<=now ? 1 : s.used+1;
        states.remove(id);
        if (states.size()>=4096) states.remove(states.keySet().iterator().next());
        states.put(id,new State(n,now+900000L));
        return new Count(n,n==5 ? 900 : 0);
    }
}
