package com.hearthlands.tutorial;

import com.hearthlands.game.Bag;
import com.hearthlands.game.Board;
import com.hearthlands.game.Stage;

import java.util.*;

/** Small helpers shared by the lesson definitions. */
final class K {
    private K() {}

    static final int LEARNER = TutorialSession.LEARNER;

    /** An action map: a("type", "build", "what", "road", "edge", 12). */
    static Map<String, Object> a(Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        return m;
    }

    static Map<String, Object> cards(int... pairs) {
        return Bag.of(pairs).toJson();
    }

    static int num(Map<String, Object> a, String k) { return ((Number) a.get(k)).intValue(); }

    /** One hex of each producing terrain, for "this is what each tile gives" highlights. */
    static List<Integer> oneOfEachTerrain(Stage st) {
        List<Integer> out = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (Board.Hex h : st.b.hexes)
            if (Board.resource(h.terrain) >= 0 && seen.add(h.terrain)) out.add(h.id);
        return out;
    }

    static List<Integer> hexesWithNumber(Stage st, int... numbers) {
        List<Integer> out = new ArrayList<>();
        for (Board.Hex h : st.b.hexes) for (int n : numbers) if (h.number == n && st.b.land(h.id)) out.add(h.id);
        return out;
    }

    static List<Integer> hexesOf(Stage st, String terrain) {
        List<Integer> out = new ArrayList<>();
        for (Board.Hex h : st.b.hexes) if (h.terrain.equals(terrain)) out.add(h.id);
        return out;
    }

    /** Edges of the remembered path that seat has not built yet. */
    @SuppressWarnings("unchecked")
    static List<Integer> unbuilt(Stage st, String key, int seat) {
        List<Integer> out = new ArrayList<>();
        Object o = st.mem.get(key);
        if (o == null) return out;
        for (int e : (List<Integer>) o) if (st.g.eOwner[e] != seat) out.add(e);
        return out;
    }

    @SuppressWarnings("unchecked")
    static List<Integer> list(Stage st, String key) {
        Object o = st.mem.get(key);
        return o == null ? List.of() : (List<Integer>) o;
    }

    static int intMem(Stage st, String key) { return (Integer) st.mem.get(key); }

    /** The first free vertex satisfying the distance rule that touches a hex with the terrain. */
    static int freeSpotNear(Stage st, String terrain) { return freeSpotNear(st, terrain, false); }

    /** As above; with coast, the spot must also touch the sea. */
    static int freeSpotNear(Stage st, String terrain, boolean coast) {
        int best = -1, score = -1;
        for (Board.Vertex v : st.b.vertices) {
            if (!st.freeSpot(v.id)) continue;
            boolean touches = false, sea = false;
            for (int h : v.hexes) {
                touches |= st.b.hex(h).terrain.equals(terrain);
                sea |= Board.isSea(st.b.hex(h).terrain);
            }
            if (!touches || (coast && !sea)) continue;
            int s = st.vertexValue(LEARNER, v.id);
            if (s > score) { score = s; best = v.id; }
        }
        return best;
    }
}
