package com.hearthlands.bot;

import com.hearthlands.game.Board;

import java.util.*;

import static com.hearthlands.bot.Plan.act;
import static com.hearthlands.bot.Seen.*;
import static com.hearthlands.game.Bag.*;

/** Answers to the choices a game puts to a seat: discards, the robber, gifts, spots on the board. */
final class Choices {
    /** Progress cards from the most to the least useful to hold. */
    private static final List<String> LIKED = List.of("merchant", "medicine", "roadBuilding", "crane", "irrigation", "mining",
            "warlord", "resourceMonopoly", "engineer", "smith", "wedding", "masterMerchant", "tradeMonopoly", "spy", "saboteur", "alchemist",
            "commercialHarbor", "deserter", "bishop", "inventor", "merchantFleet", "diplomat", "intrigue");

    private final Seen s;
    private final Plan plan;
    private final Random rng;

    Choices(Seen s, Plan plan, Random rng) {
        this.s = s;
        this.plan = plan;
        this.rng = rng;
    }

    /** The action that answers my open choice, or null when I have no opinion. */
    Map<String, Object> answer() {
        Map<?, ?> t = s.task;
        String type = (String) t.get("type");
        Map<String, Object> a = act(type);
        switch (type) {
            case "discard" -> a.put("cards", Plan.names(part(num(t, "count"), 0, KINDS)));
            case "give" -> a.put("cards", Plan.names(part(num(t, "count"), yes(t, "commodities") ? RESOURCES : 0, KINDS)));
            case "pick" -> a.put("cards", Plan.names(gain(num(t, "count"), Arrays.copyOf(s.bank, RESOURCES))));
            case "take" -> a.put("cards", Plan.names(gain(num(t, "count"), cards(t.get("hand")))));
            case "takeProgress" -> a.put("card", liked(list(t, "cards")).get(0));
            case "progressDiscard" -> a.put("card", worst());
            case "progressPick" -> a.put("track", track());
            case "robber" -> robber(a, "bishop".equals(t.get("source")));
            case "steal" -> a.put("victim", victim(s.spots("stealTargets")));
            case "caravanBid" -> a.put("cards", Plan.names(bid()));
            case "caravanPlace" -> a.put("edge", best(s.spots("taskEdges"), this::camel));
            case "placePathKnight" -> a.put("edge", best(s.spots("taskEdges"), this::guard));
            case "moveBarbarian" -> barbarian(a);
            case "captureBarbarian" -> a.put("hex", best(s.spots("taskHexes"), h -> (s.conquered[h] ? 2 : 1) * (s.stake(s.seat, h) + 0.2) - 0.3 * others(h)));
            case "removeKnight" -> spot(a, v -> -s.kLevel[v] - (s.kActive[v] ? 0.5 : 0));
            case "placeKnight", "retreat" -> spot(a, v -> s.freeCorner(v) ? 0 : 1);
            case "pillage" -> spot(a, v -> -plan.cityGain(v) - (s.wall[v] ? 1 : 0));
            case "metropolis" -> spot(a, plan::cityGain);
            default -> { return null; }
        }
        return a;
    }

    // ---------------------------------------------------------------- cards

    /** The cards I miss least, out of the kinds from lo to hi. */
    int[] part(int count, int lo, int hi) {
        int[] left = s.hand.clone(), out = new int[KINDS];
        for (int i = 0; i < count; i++) {
            int pick = -1;
            double most = -1e9;
            for (int c = lo; c < hi; c++) {
                if (left[c] == 0) continue;
                left[c]--;
                double w = plan.worth(left) - 0.01 * plan.income[c];
                left[c]++;
                if (w > most) { most = w; pick = c; }
            }
            if (pick < 0) break;
            left[pick]--;
            out[pick]++;
        }
        return out;
    }

    /** The cards I want most, out of what there is. */
    int[] gain(int count, int[] from) {
        int[] hand = s.hand.clone(), left = from.clone(), out = new int[KINDS];
        for (int i = 0; i < count; i++) {
            int pick = -1;
            double most = -1e9;
            for (int c = 0; c < left.length; c++) {
                if (left[c] == 0) continue;
                hand[c]++;
                double w = plan.worth(hand) - 0.02 * plan.income[c];
                hand[c]--;
                if (w > most) { most = w; pick = c; }
            }
            if (pick < 0) break;
            hand[pick]++;
            left[pick]--;
            out[pick]++;
        }
        return out;
    }

    private static List<String> liked(List<?> cards) {
        List<String> out = new ArrayList<>();
        for (Object c : cards) out.add((String) c);
        out.sort(Comparator.comparingInt(LIKED::indexOf));
        return out;
    }

    private String worst() {
        List<String> all = liked(s.progress);
        Map<?, ?> blocked = map(s.legal, "progressBlocked");
        for (int i = all.size() - 1; i >= 0; i--) if (blocked.containsKey(all.get(i)) && i > 1) return all.get(i);
        return all.get(all.size() - 1);
    }

    /** The deck to draw from: the one my improvements already favour, politics when the barbarians are near. */
    private int track() {
        int best = 0;
        double most = -1;
        for (int i = 0; i < 3; i++) {
            if (s.decks[i] == 0) continue;
            double x = 1 + (i == 1 ? 1 : 0.3 * s.me.impr[i]) + 0.2 * rng.nextDouble();
            if (x > most) { most = x; best = i; }
        }
        return best;
    }

    // ---------------------------------------------------------------- robber

    /** How much a player is to be feared, around 1. */
    double threat(int p) {
        int most = 1;
        for (int i = 0; i < s.n; i++) if (i != s.seat) most = Math.max(most, s.players[i].vp);
        double x = 0.5 + 0.7 * Math.max(0, s.players[p].vp) / most;
        return s.players[p].vp >= s.players[p].target - 2 ? x + 0.6 : x;
    }

    private void robber(Map<String, Object> a, boolean all) {
        Map<?, ?> victims = map(s.legal, "victims");
        int hex = best(s.spots("robberHexes"), h -> {
            double x = 0;
            List<Integer> from = ids(victims.get(String.valueOf(h)));
            if (s.land(h)) {
                for (int p = 0; p < s.n; p++) x += s.pipsAt(h) * s.stake(p, h) * (p == s.seat ? -1.6 : threat(p));
            } else {
                for (int e : s.shape.hexE[h]) if (s.ship[e] && s.eOwner[e] >= 0) x += s.eOwner[e] == s.seat ? -2 : 0.7 * threat(s.eOwner[e]);
                x += from.isEmpty() ? 0 : 1;
            }
            if (all) for (int p : from) x += 2 * threat(p);
            else if (!from.isEmpty()) x += prize(victim(from));
            if (plan.t.simple()) x = (s.stake(s.seat, h) > 0 ? -3 : from.isEmpty() ? 0 : 3) + 4 * rng.nextDouble();
            return x;
        });
        a.put("hex", hex);
        List<Integer> from = ids(victims.get(String.valueOf(hex)));
        if (!from.isEmpty()) a.put("victim", victim(from));
    }

    /** What a card stolen from a player is worth: more from a full hand, and from whoever leads. */
    private double prize(int p) { return (2 + 0.3 * Math.min(8, s.players[p].cards)) * threat(p); }

    int victim(List<Integer> from) {
        if (plan.t.simple()) return from.isEmpty() ? -1 : from.get(rng.nextInt(from.size()));
        return best(from, this::prize);
    }

    // ---------------------------------------------------------------- Caravans

    /** Wool and grain for the next camel: something when a good path is open, a spare card otherwise. */
    private int[] bid() {
        double most = 0;
        for (int[] c : s.caravans)
            if (c[1] == 0) for (int e : s.shape.vEdge[c[0]]) if (!s.camel[e] && s.landEdge(e) && !s.touches(e, s.center)) most = Math.max(most, camel(e));
        int[] out = new int[KINDS], left = s.hand.clone();
        double had = plan.worth(left);
        int most1 = most >= 0.9 ? 3 : most >= 0.3 ? 1 : 0;
        for (int i = 0; i < most1; i++) {
            int pick = -1;
            double cost = 1e9;
            for (int c : new int[]{WOOL, GRAIN}) {
                if (left[c] == 0) continue;
                left[c]--;
                double lost = had - plan.worth(left);
                left[c]++;
                if (lost < cost) { cost = lost; pick = c; }
            }
            if (pick < 0 || cost > 0.45 * most) break;
            left[pick]--;
            out[pick]++;
        }
        return out;
    }

    /** What a camel on this path does for me, less what it does for the others. */
    private double camel(int e) {
        double[] gain = new double[s.n];
        for (int v : new int[]{s.shape.a[e], s.shape.b[e]}) {
            int o = s.vOwner[v], camels = s.camelsAt(v);
            if (o >= 0) gain[o] += camels == 1 ? 1 : camels == 0 ? 0.35 : 0;
            else if (camels == 1 && s.freeCorner(v)) for (int x : s.shape.vEdge[v]) if (s.eOwner[x] >= 0) gain[s.eOwner[x]] += 0.2;
        }
        if (s.eOwner[e] >= 0) gain[s.eOwner[e]] += 0.35;
        double worst = 0;
        for (int p = 0; p < s.n; p++) if (p != s.seat) worst = Math.max(worst, gain[p] * threat(p));
        return gain[s.seat] - 0.6 * worst + 0.01 * rng.nextDouble();
    }

    // ---------------------------------------------------------------- Barbarian Attack

    /** How useful one of my knights is on this path. */
    double guard(int e) {
        double x = 0;
        for (int h : s.shape.eHex[e]) {
            if (s.barb[h] == 0) continue;
            int there = 0;
            for (int o : s.shape.hexE[h]) if (o != e && s.pathKnight[o] >= 0) there++;
            int lack = s.barb[h] + 1 - there;
            x += (lack == 1 ? 3 : lack <= 0 ? 1 : 1.6 / lack) + 0.5 * s.stake(s.seat, h) + (s.conquered[h] ? 0.5 : 0);
        }
        if (x > 0) return x;
        double near = 1e9;
        for (int h = 0; h < s.barb.length; h++) if (s.barb[h] > 0) near = Math.min(near, distance(e, h));
        return near > 1e8 ? 0 : 1 / (2 + near);
    }

    /** Steps from an edge to a hex, along the paths. */
    private int distance(int e, int hex) {
        int[] far = new int[s.shape.corners];
        Arrays.fill(far, 99);
        Deque<Integer> q = new ArrayDeque<>(List.of(s.shape.a[e], s.shape.b[e]));
        far[s.shape.a[e]] = far[s.shape.b[e]] = 0;
        while (!q.isEmpty()) {
            int v = q.poll();
            for (int h : s.shape.vHex[v]) if (h == hex) return far[v];
            for (int x : s.shape.vEdge[v]) {
                int w = s.shape.other(x, v);
                if (far[w] == 99 && s.landEdge(x)) { far[w] = far[v] + 1; q.add(w); }
            }
        }
        return 99;
    }

    private void barbarian(Map<String, Object> a) {
        List<Integer> from = s.spots("barbFrom"), to = s.spots("barbTo");
        double most = -1e9;
        for (int f : from)
            for (int t : to) {
                if (f == t) continue;
                double x = (f < 0 ? 0 : harm(f)) - harm(t) * (s.barb[t] == 2 ? 2 : 1) * 1.01 + 0.01 * rng.nextDouble();
                if (x <= most) continue;
                most = x;
                a.put("from", f);
                a.put("to", t);
            }
    }

    /** How much barbarians on this hex hurt me more than they hurt the others. */
    private double harm(int h) { return s.stake(s.seat, h) * 1.5 - others(h) * 0.7; }

    private double others(int h) {
        double x = 0;
        for (int p = 0; p < s.n; p++) if (p != s.seat) x += s.stake(p, h) * threat(p);
        return x;
    }

    // ---------------------------------------------------------------- picking

    interface Score { double of(int id); }

    /** The option with the highest score, or -1 with none to choose from. */
    static int best(List<Integer> options, Score score) {
        int best = -1;
        double most = -Double.MAX_VALUE;
        for (int o : options) {
            double x = score.of(o);
            if (best < 0 || x > most) { most = x; best = o; }
        }
        return best;
    }

    private void spot(Map<String, Object> a, Score score) {
        List<Integer> spots = s.spots("taskSpots");
        if (!spots.isEmpty()) a.put("vertex", best(spots, score));
    }

    static List<Integer> ids(Object o) {
        List<Integer> out = new ArrayList<>();
        if (o instanceof List<?> l) for (Object x : l) out.add(((Number) x).intValue());
        return out;
    }

    /** A hex's pips for whoever has a home there. */
    double yield(int hex, int player) { return Board.producing(s.terrain[hex]) ? s.pipsAt(hex) * s.stake(player, hex) : 0; }
}
