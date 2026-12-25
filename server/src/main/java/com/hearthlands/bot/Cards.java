package com.hearthlands.bot;

import java.util.*;

import static com.hearthlands.bot.Plan.act;
import static com.hearthlands.bot.Seen.*;
import static com.hearthlands.game.Bag.*;

/** Whether to play a development or progress card now, and how. */
final class Cards {
    private final Seen s;
    private final Plan plan;
    private final Choices choices;
    private final Random rng;
    /** Worth of my hand as it is. */
    private final double now;

    Cards(Seen s, Plan plan, Choices choices, Random rng) {
        this.s = s;
        this.plan = plan;
        this.choices = choices;
        this.rng = rng;
        now = plan.worth(s.hand);
    }

    // ---------------------------------------------------------------- base game

    /** A development card to play now, or null. */
    Map<String, Object> dev(boolean rolled) {
        if (s.ck || s.devPlayed) return null;
        if (s.dev.contains("knight") && knight()) return card("knight");
        if (!rolled) return null;
        if (s.dev.contains("roadBuilding") && s.freeRoads == 0 && s.me.roads >= 2 && roads() != null) return card("roadBuilding");
        if (s.dev.contains("yearOfPlenty")) {
            int[] two = choices.gain(2, Arrays.copyOf(s.bank, RESOURCES));
            if (Plan.total(two) == 2 && finishes(two)) {
                Map<String, Object> a = card("yearOfPlenty");
                List<Integer> res = new ArrayList<>();
                for (int i = 0; i < RESOURCES; i++) for (int k = 0; k < two[i]; k++) res.add(i);
                a.put("res", res);
                return a;
            }
        }
        if (s.dev.contains("monopoly")) {
            int best = -1;
            double most = plan.t.simple() ? 0.3 : 0.7;
            for (int r = 0; r < RESOURCES; r++) {
                int[] more = new int[KINDS];
                more[r] = held(r);
                double x = more[r] < 2 ? 0 : plan.worth(Plan.add(s.hand, more)) - now + 0.08 * more[r];
                if (x > most) { most = x; best = r; }
            }
            if (best >= 0) {
                Map<String, Object> a = card("monopoly");
                a.put("res", best);
                return a;
            }
        }
        return null;
    }

    /** Cards of a kind the others hold: what is missing from the bank and not in my hand. Anyone can count that. */
    private int held(int r) {
        int all = r >= RESOURCES ? 12 : s.n > 4 ? 24 : 19;
        return Math.max(0, all - s.bank[r] - s.hand[r]);
    }

    /** Whether these cards pay for something worth building now. */
    private boolean finishes(int[] more) {
        int[] hand = Plan.add(s.hand, more);
        for (Plan.Goal g : plan.goals)
            if (g.value > 1.2 && plan.pay(s.hand, g.total, false) == null && plan.pay(hand, g.total, false) != null) return true;
        return false;
    }

    /** A knight is played when the robber sits on me, when it wins the largest army, or when I hold several. */
    private boolean knight() {
        if (s.robber >= 0 && choices.yield(s.robber, s.seat) >= 2) return true;
        int most = 2, held = 0;
        for (int p = 0; p < s.n; p++) if (p != s.seat) most = Math.max(most, s.players[p].knights);
        for (String c : s.dev) if (c.equals("knight")) held++;
        if (!s.me.largest && s.me.knights + 1 > most) return true;
        return held >= 2 || rng.nextDouble() < 0.12;
    }

    /** The road (or ship) goal two free pieces would help most, or null. */
    Plan.Goal roads() {
        Plan.Goal best = null;
        double most = 0;
        for (Plan.Goal g : plan.goals) {
            if (!"build".equals(g.step.get("type")) || !g.step.containsKey("edge") || "bridge".equals(g.step.get("what"))) continue;
            double x = g.value - 0.3 * g.steps;
            if (x > most) { most = x; best = g; }
        }
        return best;
    }

    private static Map<String, Object> card(String name) {
        Map<String, Object> a = act("playDev");
        a.put("card", name);
        return a;
    }

    // ---------------------------------------------------------------- Cities & Knights

    /** Before the roll: the alchemist, when one number pays me well. */
    Map<String, Object> alchemist() {
        if (!s.progress.contains("alchemist")) return null;
        int best = 0;
        double most = 2;
        for (int sum = 2; sum <= 12; sum++) {
            if (sum == 7) continue;
            double x = 0;
            for (int h = 0; h < s.number.length; h++)
                if (s.number[h] == sum && h != s.robber && Seen.resource(s.terrain[h]) >= 0) x += s.stake(s.seat, h) - 0.3 * most(h);
            if (x > most) { most = x; best = sum; }
        }
        if (best == 0) return null;
        Map<String, Object> a = progress("alchemist");
        // A low red die is the one that lets city improvements draw cards.
        int red = Math.max(1, best - 6);
        a.put("red", red);
        a.put("yellow", best - red);
        return a;
    }

    private int most(int h) {
        int x = 0;
        for (int p = 0; p < s.n; p++) if (p != s.seat) x = Math.max(x, s.stake(p, h));
        return x;
    }

    /** A progress card to play now, or null. */
    Map<String, Object> progress() {
        Map<?, ?> blocked = map(s.legal, "progressBlocked");
        for (String c : new LinkedHashSet<>(s.progress)) {
            if (blocked.containsKey(c)) continue;
            Map<String, Object> a = play(c, s.progress.size() >= 4);
            if (a != null) return a;
        }
        return null;
    }

    /** How to play this card, or null to keep it. full: my hand of cards is full, so play it for less. */
    private Map<String, Object> play(String c, boolean full) {
        Map<String, Object> a = progress(c);
        boolean near = s.barbarian >= s.barbarianSteps - 3;
        switch (c) {
            case "irrigation", "mining", "wedding", "bishop" -> { return a; }
            case "saboteur" -> { return full || strongest(p -> s.players[p].vp >= s.me.vp ? s.players[p].cards : 0) >= 0 ? a : null; }
            case "warlord" -> {
                int idle = 0;
                for (int v : s.spots("activate")) idle += s.kLevel[v];
                return idle >= 2 || (idle > 0 && near) || full ? a : null;
            }
            case "crane" -> {
                if (s.crane) return null;
                for (int t = 0; t < 3; t++) {
                    int kind = com.hearthlands.game.Game.TRACK_COMMODITY[t];
                    if (s.me.impr[t] < 5 && s.hand[kind] >= s.me.impr[t] && (s.me.impr[t] > 0 || s.hand[kind] > 0)) return a;
                }
                return null;
            }
            case "engineer" -> { return at(a, "vertex", s.spots("walls"), plan::cityGain); }
            case "medicine" -> { return at(a, "vertex", s.spots("cities"), plan::cityGain); }
            case "merchant" -> { return s.merchantOwner == s.seat && !full ? null : at(a, "hex", s.spots("merchantHexes"), h -> choices.yield(h, s.seat)); }
            case "roadBuilding" -> { return roads() != null && s.freeRoads == 0 ? a : null; }
            case "smith" -> { return smith(a); }
            case "inventor" -> { return inventor(a, full); }
            case "commercialHarbor" -> {
                int r = spare(2);
                if (r < 0) return null;
                a.put("res", r);
                return a;
            }
            case "masterMerchant" -> { return player(a, strongest(p -> s.players[p].vp > s.me.vp ? s.players[p].cards : 0)); }
            case "spy" -> { return player(a, strongest(p -> s.players[p].progress)); }
            case "deserter" -> { return player(a, strongest(p -> {
                int most = 0;
                for (int v = 0; v < s.kOwner.length; v++) if (s.kOwner[v] == p) most = Math.max(most, s.kLevel[v]);
                return most;
            })); }
            case "merchantFleet" -> {
                int r = spare(4);
                if (r < 0 || s.rates[r] <= 2) return null;
                a.put("res", r);
                return a;
            }
            case "resourceMonopoly", "tradeMonopoly" -> {
                boolean goods = c.equals("tradeMonopoly");
                int best = -1;
                double most = full ? 0.05 : 0.3;
                for (int r = goods ? RESOURCES : 0; r < (goods ? KINDS : RESOURCES); r++) {
                    int[] more = new int[KINDS];
                    more[r] = Math.min(held(r), (goods ? 1 : 2) * (s.n - 1));
                    double x = more[r] == 0 ? 0 : plan.worth(Plan.add(s.hand, more)) - now;
                    if (x > most) { most = x; best = r; }
                }
                if (best < 0) return null;
                a.put("res", best);
                return a;
            }
            case "diplomat" -> {
                int e = Choices.best(s.spots("openRoads").stream().filter(x -> s.eOwner[x] != s.seat).toList(),
                        x -> s.players[s.eOwner[x]].roadLen * choices.threat(s.eOwner[x]));
                if (e < 0 || !full && !s.players[s.eOwner[e]].longest) return null;
                a.put("edge", e);
                return a;
            }
            case "intrigue" -> { return at(a, "vertex", s.spots("intrigue"), v -> s.kLevel[v] * choices.threat(s.kOwner[v])); }
            default -> { return null; }
        }
    }

    private static Map<String, Object> progress(String card) {
        Map<String, Object> a = act("progress");
        a.put("card", card);
        return a;
    }

    private static Map<String, Object> at(Map<String, Object> a, String where, List<Integer> spots, Choices.Score score) {
        if (spots.isEmpty()) return null;
        a.put(where, Choices.best(spots, score));
        return a;
    }

    private static Map<String, Object> player(Map<String, Object> a, int p) {
        if (p < 0) return null;
        a.put("player", p);
        return a;
    }

    /** The other player with the most of something, or -1 when nobody has any. */
    private int strongest(Choices.Score score) {
        int best = -1;
        double most = 0;
        for (int p = 0; p < s.n; p++) {
            if (p == s.seat) continue;
            double x = score.of(p);
            if (x > 0 && x * choices.threat(p) > most) { most = x * choices.threat(p); best = p; }
        }
        return best;
    }

    /** A resource I hold at least this many of and can do without. */
    private int spare(int count) {
        int best = -1;
        double least = 0.25;
        for (int r = 0; r < RESOURCES; r++) {
            if (s.hand[r] < count) continue;
            int[] left = s.hand.clone();
            left[r] -= Math.min(2, count);
            double lost = now - plan.worth(left);
            if (lost < least) { least = lost; best = r; }
        }
        return best;
    }

    /** Raises up to two knights, never more of one strength than there are pieces. */
    private Map<String, Object> smith(Map<String, Object> a) {
        int[] at = new int[5];
        for (int v = 0; v < s.kOwner.length; v++) if (s.kOwner[v] == s.seat) at[s.kLevel[v]]++;
        List<Integer> chosen = new ArrayList<>(), up = new ArrayList<>(s.spots("promote"));
        up.sort(Comparator.comparingInt(v -> -s.kLevel[v]));
        for (int v : up) {
            int level = s.kLevel[v];
            if (chosen.size() == 2 || at[level + 1] >= 2) continue;
            at[level]--;
            at[level + 1]++;
            chosen.add(v);
        }
        if (chosen.isEmpty()) return null;
        a.put("vertices", chosen);
        return a;
    }

    /** Swaps two numbers when that helps me more than the others. */
    private Map<String, Object> inventor(Map<String, Object> a, boolean full) {
        List<Integer> hexes = s.spots("inventorHexes");
        double most = full ? 0.5 : 2.5;
        for (int x : hexes)
            for (int y : hexes) {
                if (y <= x) continue;
                int more = Seen.pips(s.number[y]) - Seen.pips(s.number[x]);
                double gain = more * (mineLess(x) - mineLess(y));
                if (gain <= most) continue;
                most = gain;
                a.put("hex", x);
                a.put("hex2", y);
            }
        return a.containsKey("hex") ? a : null;
    }

    private double mineLess(int h) { return s.stake(s.seat, h) - 0.4 * most(h); }
}
