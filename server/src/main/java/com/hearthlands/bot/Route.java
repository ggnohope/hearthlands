package com.hearthlands.bot;

/** The length of a seat's longest route if it had one more road or ship. */
final class Route {
    private final Seen s;
    private final int extra;
    private final boolean extraShip;
    private final boolean[] used;

    private Route(Seen s, int extra, boolean extraShip) {
        this.s = s;
        this.extra = extra;
        this.extraShip = extraShip;
        used = new boolean[s.shape.edges];
    }

    static int with(Seen s, int edge, boolean ship) {
        Route r = new Route(s, edge, ship);
        int best = 0;
        for (int e = 0; e < s.shape.edges; e++) {
            if (!r.mine(e)) continue;
            r.used[e] = true;
            best = Math.max(best, r.weight(e) + Math.max(r.from(s.shape.a[e], r.ship(e)), r.from(s.shape.b[e], r.ship(e))));
            r.used[e] = false;
        }
        return best;
    }

    private boolean mine(int e) { return e == extra || s.eOwner[e] == s.seat; }

    private boolean ship(int e) { return e == extra ? extraShip : s.ship[e]; }

    private int weight(int e) { return s.camel[e] ? 2 : 1; }

    private int from(int v, boolean ship) {
        if ((s.vOwner[v] != -1 && s.vOwner[v] != s.seat) || (s.kOwner[v] != -1 && s.kOwner[v] != s.seat)) return 0;
        int best = 0;
        for (int e : s.shape.vEdge[v]) {
            if (used[e] || !mine(e) || (ship(e) != ship && s.vOwner[v] != s.seat)) continue;
            used[e] = true;
            best = Math.max(best, weight(e) + from(s.shape.other(e, v), ship(e)));
            used[e] = false;
        }
        return best;
    }
}
