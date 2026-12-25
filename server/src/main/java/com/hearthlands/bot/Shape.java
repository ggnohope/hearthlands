package com.hearthlands.bot;

import java.util.*;

/** How a board's hexes, corners and edges touch. It never changes during a game, so a bot works it out once. */
final class Shape {
    final int hexes, corners, edges;
    /** Corners and edges of a hex; hexes and edges of a corner; hexes and the two ends of an edge. */
    final int[][] hexV, hexE, vHex, vEdge, eHex;
    final int[] a, b;

    Shape(List<?> hx, List<?> vs, List<?> es) {
        hexes = hx.size();
        corners = vs.size();
        edges = es.size();
        a = new int[edges];
        b = new int[edges];
        List<List<Integer>> ve = lists(corners), vh = lists(corners), eh = lists(edges), hv = lists(hexes), he = lists(hexes);
        for (int e = 0; e < edges; e++) {
            Map<?, ?> m = (Map<?, ?>) es.get(e);
            a[e] = Seen.num(m, "a");
            b[e] = Seen.num(m, "b");
            ve.get(a[e]).add(e);
            ve.get(b[e]).add(e);
        }
        // The corners of a hex are the ones a hex radius (1) from its middle.
        for (int h = 0; h < hexes; h++) {
            double x = Seen.real(hx.get(h), "x"), y = Seen.real(hx.get(h), "y");
            for (int v = 0; v < corners; v++) {
                double dx = Seen.real(vs.get(v), "x") - x, dy = Seen.real(vs.get(v), "y") - y;
                if (dx * dx + dy * dy > 1.1) continue;
                hv.get(h).add(v);
                vh.get(v).add(h);
            }
            for (int v : hv.get(h))
                for (int e : ve.get(v))
                    if (a[e] == v && hv.get(h).contains(b[e])) { he.get(h).add(e); eh.get(e).add(h); }
        }
        hexV = arrays(hv);
        hexE = arrays(he);
        vHex = arrays(vh);
        vEdge = arrays(ve);
        eHex = arrays(eh);
    }

    int other(int e, int v) { return a[e] == v ? b[e] : a[e]; }

    private static List<List<Integer>> lists(int n) {
        List<List<Integer>> out = new ArrayList<>();
        for (int i = 0; i < n; i++) out.add(new ArrayList<>());
        return out;
    }

    private static int[][] arrays(List<List<Integer>> l) {
        return l.stream().map(x -> x.stream().mapToInt(Integer::intValue).toArray()).toArray(int[][]::new);
    }
}
