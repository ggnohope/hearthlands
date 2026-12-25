package com.hearthlands.bot;

import com.hearthlands.game.Settings;

import java.util.*;

/** The two homes and roads placed before the first roll. */
final class Opening {
    private final Seen s;
    private final Plan plan;
    private final Settings rules;
    private final Traits t;
    private final Random rng;

    Opening(Seen s, Plan plan, Settings rules, Traits t, Random rng) {
        this.s = s;
        this.plan = plan;
        this.rules = rules;
        this.t = t;
        this.rng = rng;
    }

    Map<String, Object> place() {
        if (s.setupStep.equals("settlement")) {
            boolean city = s.setupKind.equals("city");
            Map<Integer, Double> value = new HashMap<>();
            List<Integer> spots = s.spots("setupVertices");
            for (int v : spots) value.put(v, home(v, city));
            int v = Choices.best(spots, x -> value.get(x) + 0.08 * next(x, value));
            return v < 0 ? null : Plan.build(s.setupKind, "vertex", v);
        }
        List<Integer> roads = s.spots("roads"), ships = s.spots("ships");
        List<Integer> all = new ArrayList<>(roads);
        all.addAll(ships);
        if (all.isEmpty()) return null;
        int e = Choices.best(all, x -> way(x, ships.contains(x) && !roads.contains(x)));
        return roads.contains(e) ? Plan.build("road", "edge", e) : Plan.build("ship", "edge", e);
    }

    private double home(int v, boolean city) {
        double x = plan.spot(v, plan.pips, city);
        Set<Integer> numbers = new HashSet<>();
        for (int h : s.shape.vHex[v]) if (s.number[h] > 0) numbers.add(s.number[h]);
        x += 0.4 * numbers.size();
        if (rules.seafarers) for (int e : s.shape.vEdge[v]) if (s.seaEdge(e)) { x += 1; break; }
        if (rules.tb().equals("rivers") && s.onRiver(s.shape.vHex[v])) x += 1;
        // Barbarians land on the coast: a home inland is safer.
        if (rules.tb().equals("barbarianAttack")) for (int e : s.shape.vEdge[v]) if (s.seaEdge(e)) { x -= 1.5; break; }
        if (rules.tb().equals("caravans"))
            for (int h : s.shape.vHex[v]) if (h == s.center) x += 1;
        return x * (1 + t.noise() * (rng.nextDouble() - 0.5));
    }

    /** The best other place two steps away, for the next home. */
    private double next(int v, Map<Integer, Double> value) {
        double best = 0;
        for (int e : s.shape.vEdge[v]) {
            int w = s.shape.other(e, v);
            for (int e2 : s.shape.vEdge[w]) best = Math.max(best, value.getOrDefault(s.shape.other(e2, w), 0.0));
        }
        return best;
    }

    /** What lies ahead of a first road: the best free corner one or two steps past its end. */
    private double way(int e, boolean ship) {
        int from = s.vOwner[s.shape.a[e]] == s.seat && !free(s.shape.a[e]) ? s.shape.a[e] : s.shape.b[e], end = s.shape.other(e, from);
        double best = 0;
        for (int e2 : s.shape.vEdge[end]) {
            if (e2 == e || !plan.open(e2, ship)) continue;
            int w = s.shape.other(e2, end);
            if (s.freeCorner(w)) best = Math.max(best, plan.spot(w, plan.pips, false));
            for (int e3 : s.shape.vEdge[w]) {
                if (e3 == e2 || !plan.open(e3, ship) || s.vOwner[w] != -1) continue;
                int x = s.shape.other(e3, w);
                if (s.freeCorner(x)) best = Math.max(best, 0.7 * plan.spot(x, plan.pips, false));
            }
        }
        if (ship) best *= 0.8;
        return best * (1 + t.noise() * (rng.nextDouble() - 0.5)) + 0.01 * rng.nextDouble();
    }

    private boolean free(int v) { return s.vOwner[v] == -1; }
}
