package com.hearthlands.bot;

import com.hearthlands.game.Bag;
import com.hearthlands.game.MapGen;
import com.hearthlands.game.Settings;

import java.util.*;

import static com.hearthlands.game.Bag.*;

/**
 * What one seat could build next and what that is worth, and from it the worth of any hand of cards.
 * Nearly every choice of a bot (what to build, trade, discard, take) compares hands with {@link #worth}.
 */
final class Plan {
    static final int[] ROAD = cost(BRICK, 1, LUMBER, 1), SHIP = cost(LUMBER, 1, WOOL, 1),
            SETTLEMENT = cost(BRICK, 1, LUMBER, 1, WOOL, 1, GRAIN, 1), CITY = cost(GRAIN, 2, ORE, 3),
            DEV = cost(WOOL, 1, GRAIN, 1, ORE, 1), KNIGHT = cost(WOOL, 1, ORE, 1), ACTIVATE = cost(GRAIN, 1),
            WALL = cost(BRICK, 2), BRIDGE = cost(BRICK, 2, LUMBER, 1), NOTHING = new int[Seen.KINDS];

    /** Something worth saving for: its first step, that step's price, and the price of the whole of it. */
    static final class Goal {
        final String key;
        final Map<String, Object> step;
        final int[] first, total;
        /** Worth in points once done; vp is the part of it that counts towards winning at once. */
        double value;
        final int vp;
        /** Steps still to take; 1 when the first is the last. */
        final int steps;

        Goal(String key, Map<String, Object> step, int[] first, int[] total, double value, int vp, int steps) {
            this.key = key;
            this.step = step;
            this.first = first;
            this.total = total;
            this.value = value;
            this.vp = vp;
            this.steps = steps;
        }

        boolean last() { return steps <= 1; }
    }

    private static final int FAR = 99;

    final Seen s;
    final Settings rules;
    final Traits t;
    final long luck;
    final List<Goal> goals = new ArrayList<>();
    /** Pips I collect of each kind of card, and cards I can expect in a round. */
    final double[] pips = new double[Seen.KINDS], income = new double[Seen.KINDS];
    /** What a pip is worth now, less as the end comes near; and what a round of waiting costs. */
    final double pip, round;
    final Set<Integer> myIslands = new HashSet<>();

    /** luck: a seed for misjudging, the same all turn so that a plan is not dropped halfway. */
    Plan(Seen s, Settings rules, Traits t, long luck) {
        this.s = s;
        this.rules = rules;
        this.t = t;
        this.luck = luck;
        double left = Math.max(0, Math.min(1, (s.me.target - s.points) / (double) Math.max(1, s.me.target)));
        pip = t.pip() * (0.25 + 0.75 * left);
        // Barbarians and city improvements leave less room for patience.
        round = t.round() * (s.ck ? 2 : 1);
        produce();
        if (!s.phase.equals("setup")) {
            settlements();
            cities();
            longest();
            if (s.ck) knights();
            else if (s.devDeck > 0) add(new Goal("dev", act("buyDev"), DEV, DEV, devValue(), 0, 1));
            if (rules.tb().equals("rivers")) bridges();
            for (Goal g : goals) {
                if (t.noise() > 0) g.value *= 1 + t.noise() * (2 * new Random(luck * 31 + g.key.hashCode()).nextDouble() - 1);
                if (g.vp > 0 && s.points + g.vp >= s.me.target) g.value += 4;
            }
        }
    }

    private void add(Goal g) { goals.add(g); }

    // ---------------------------------------------------------------- production

    private void produce() {
        for (int v = 0; v < s.vOwner.length; v++) {
            if (s.vOwner[v] != s.seat) continue;
            for (int h : s.shape.vHex[v]) {
                if (s.land(h) && s.island[h] >= 0) myIslands.add(s.island[h]);
                double p = s.pipsAt(h) * (h == s.robber ? 0.4 : 1);
                if (p == 0) continue;
                int r = Seen.resource(s.terrain[h]), c = Seen.commodity(s.terrain[h]);
                if (r >= 0) {
                    pips[r] += s.city[v] && !(s.ck && c >= 0) ? 2 * p : p;
                    if (s.city[v] && s.ck && c >= 0) pips[c] += p;
                } else if (s.terrain[h].equals("gold")) for (int i = 0; i < RESOURCES; i++) pips[i] += p * (s.city[v] ? 0.4 : 0.2);
            }
        }
        for (int i = 0; i < Seen.KINDS; i++) income[i] = 0.03 + pips[i] / 36 * s.n;
    }

    /** How much a kind of card is worth to me: what I lack counts for more. */
    private double weight(int r) {
        return switch (r) {
            case BRICK -> 1.0;
            case LUMBER -> 1.0;
            case WOOL -> s.ck ? 0.95 : 0.8;
            case GRAIN -> 1.1;
            case ORE -> s.ck ? 1.15 : 1.1;
            default -> 1.1;
        };
    }

    private static double scarce(double have) { return 1 + 0.8 / (1 + have / 3); }

    /** The production, harbours and fish a settlement on this corner would add, in pips. */
    double spot(int v, double[] have, boolean asCity) {
        double[] p = have.clone();
        double sum = 0;
        for (int h : s.shape.vHex[v]) {
            double n = s.pipsAt(h);
            String type = s.terrain[h];
            if (type.equals("lake")) { sum += 3; continue; }
            if (type.equals("fog")) { sum += 1.5; continue; }
            if (n == 0) continue;
            if (type.equals("gold")) { sum += n * 1.5 * (asCity ? 2 : 1); continue; }
            int r = Seen.resource(type), c = Seen.commodity(type);
            if (r < 0) continue;
            sum += n * weight(r) * scarce(p[r]);
            p[r] += n;
            if (asCity) {
                int second = s.ck && c >= 0 ? c : r;
                sum += n * weight(second) * scarce(p[second]);
                p[second] += n;
            }
        }
        int harbor = s.harbor[v];
        if (harbor == -1) sum += s.rates[BRICK] > 3 && s.rates[ORE] > 3 ? 2 : 0.3;
        else if (harbor >= 0) sum += s.rates[harbor] > 2 ? 0.5 + 0.3 * Math.min(10, p[harbor]) : 0;
        if (harbor != -2 && rules.harbormaster) sum += 1.5;
        if (rules.fishermen) sum += 0.6 * s.fishing[v];
        return sum;
    }

    /** Extra points a home on this corner would bring at once. */
    private int extra(int v) {
        int more = 0;
        if (rules.seafarers) {
            MapGen.Scenario sc = MapGen.scenario(rules.scenario);
            if (sc.islandBonus())
                for (int h : s.shape.vHex[v])
                    if (s.land(h) && s.island[h] >= 0 && !myIslands.contains(s.island[h]) && (sc.setupAnywhere() || !s.home[h])) more = 2;
        }
        if (rules.tb().equals("caravans") && s.camelsAt(v) >= 2) more++;
        return more;
    }

    // ---------------------------------------------------------------- goals

    private void settlements() {
        if (s.me.settlements <= 0) return;
        List<Goal> found = new ArrayList<>();
        routes(false, found);
        if (rules.seafarers) routes(true, found);
        found.sort(Comparator.comparingDouble(g -> round * 0.8 * g.steps - g.value));
        Set<Integer> taken = new HashSet<>();
        for (Goal g : found) if (taken.size() < 7 && taken.add(g.key.hashCode())) add(g);
    }

    /** The best places to settle that roads (or ships) can reach from what I have, nearest first. */
    private void routes(boolean ships, List<Goal> found) {
        int corners = s.shape.corners;
        int[] far = new int[corners], from = new int[corners], bridges = new int[corners];
        Arrays.fill(far, FAR);
        Deque<Integer> q = new ArrayDeque<>();
        for (int v = 0; v < corners; v++) if (startsAt(v, ships)) { far[v] = 0; from[v] = -1; q.add(v); }
        int pieces = Math.min(ships ? 7 : 5, ships ? s.me.ships : s.me.roads);
        int[] piece = ships ? SHIP : ROAD;
        double fog = 0;
        Goal explore = null;
        while (!q.isEmpty()) {
            int v = q.poll();
            if (far[v] >= pieces) continue;
            for (int e : s.shape.vEdge[v]) {
                if (!open(e, ships)) continue;
                boolean bridge = s.bridgeSites.contains(e);
                if (bridge && s.me.bridges <= bridges[v]) continue;
                int w = s.shape.other(e, v);
                if (far[w] != FAR) continue;
                far[w] = far[v] + 1;
                from[w] = far[v] == 0 ? e : from[v];
                bridges[w] = bridges[v] + (bridge ? 1 : 0);
                boolean blocked = s.vOwner[w] != -1 || (s.kOwner[w] != -1 && s.kOwner[w] != s.seat);
                if (!blocked) q.add(w);
                // Land may lie under the fog: the first way to each edge of it is worth a look.
                for (int h : s.shape.vHex[w]) {
                    if (!s.terrain[h].equals("fog")) continue;
                    double worth = 1.3 - 0.15 * far[w];
                    if (worth > fog) {
                        fog = worth;
                        explore = new Goal("fog" + ships, edge(from[w], ships), piece, times(piece, far[w]), worth, 0, far[w]);
                    }
                }
            }
        }
        for (int v = 0; v < corners; v++) {
            if (far[v] == FAR || !s.freeCorner(v)) continue;
            if (far[v] == 0 && !mineTouches(v)) continue;
            int more = extra(v);
            double value = 1 + more + pip * spot(v, pips, false) - 0.12 * far[v];
            if (contested(v)) value *= far[v] == 0 ? 1.1 : 0.75;
            if (rules.tb().equals("rivers") && s.onRiver(s.shape.vHex[v])) value += gold(1);
            int[] total = add(times(piece, far[v] - bridges[v]), add(times(BRIDGE, bridges[v]), SETTLEMENT));
            int e = from[v];
            boolean overWater = e >= 0 && s.bridgeSites.contains(e);
            found.add(far[v] == 0 ? new Goal("home" + v, build("settlement", "vertex", v), SETTLEMENT, SETTLEMENT, value, 1 + more, 1)
                    : new Goal("home" + v, edge(e, ships), overWater ? BRIDGE : piece, total, value, 1 + more, far[v] + 1));
        }
        if (explore != null) found.add(explore);
    }

    private Map<String, Object> edge(int e, boolean ships) {
        return build(s.bridgeSites.contains(e) ? "bridge" : ships ? "ship" : "road", "edge", e);
    }

    /** Whether my road (or ship line) can go on from this corner. */
    private boolean startsAt(int v, boolean ships) {
        if (s.vOwner[v] == s.seat) return true;
        if (s.vOwner[v] != -1 || (s.kOwner[v] != -1 && s.kOwner[v] != s.seat)) return false;
        for (int e : s.shape.vEdge[v]) if (s.eOwner[e] == s.seat && s.ship[e] == ships) return true;
        return false;
    }

    private boolean mineTouches(int v) {
        for (int e : s.shape.vEdge[v]) if (s.eOwner[e] == s.seat) return true;
        return false;
    }

    /** Whether a road (or ship) may still go on this edge. */
    boolean open(int e, boolean ships) {
        if (s.eOwner[e] != -1) return false;
        if (ships) return s.seaEdge(e) && !(s.pirate >= 0 && s.touches(e, s.pirate));
        if (!s.landEdge(e)) return false;
        for (int h : s.shape.eHex[e]) if (s.conquered[h]) return false;
        return true;
    }

    /** Whether someone else could settle this corner soon. */
    private boolean contested(int v) {
        for (int e : s.shape.vEdge[v]) {
            if (s.eOwner[e] >= 0 && s.eOwner[e] != s.seat) return true;
            int w = s.shape.other(e, v);
            for (int x : s.shape.vEdge[w]) if (s.eOwner[x] >= 0 && s.eOwner[x] != s.seat) return true;
        }
        return false;
    }

    private void cities() {
        if (s.me.cities <= 0) return;
        List<Goal> found = new ArrayList<>();
        for (int v = 0; v < s.vOwner.length; v++) {
            if (s.vOwner[v] != s.seat || s.city[v]) continue;
            double value = 1 + pip * cityGain(v) + (s.me.settlements == 0 ? 0.5 : 0);
            // Without a city there are no improvements, and nothing for the knights to defend.
            if (s.ck && noCity()) value += 0.6;
            found.add(new Goal("city" + v, build("city", "vertex", v), CITY, CITY, value, 1, 1));
        }
        found.sort(Comparator.comparingDouble(g -> -g.value));
        for (Goal g : found.subList(0, Math.min(2, found.size()))) add(g);
    }

    boolean noCity() {
        for (int v = 0; v < s.vOwner.length; v++) if (s.vOwner[v] == s.seat && s.city[v]) return false;
        return true;
    }

    /** What turning the settlement on this corner into a city adds, in pips. */
    double cityGain(int v) {
        double sum = 0;
        for (int h : s.shape.vHex[v]) {
            double n = s.pipsAt(h);
            if (n == 0) continue;
            if (s.terrain[h].equals("gold")) { sum += n * 1.5; continue; }
            int r = Seen.resource(s.terrain[h]), c = Seen.commodity(s.terrain[h]);
            if (r < 0) continue;
            int kind = s.ck && c >= 0 ? c : r;
            sum += n * weight(kind) * scarce(pips[kind]);
        }
        if (rules.fishermen) sum += 0.6 * s.fishing[v];
        return sum;
    }

    /** The longest route, when it is within a few pieces of mine. */
    private void longest() {
        if (t.simple()) return;
        int best = 4;
        for (int p = 0; p < s.n; p++) if (p != s.seat) best = Math.max(best, s.players[p].roadLen);
        int mine = s.me.roadLen;
        if (s.me.longest && best < mine) return;
        int need = best + 1 - mine;
        if (need > 4 || need <= 0) return;
        double value = (s.me.longest ? 0.8 : 1.7) - 0.15 * need;
        Map<String, Object> step = null;
        int[] price = ROAD;
        int gain = mine;
        for (boolean ships : new boolean[]{false, true}) {
            if (ships && !rules.seafarers) break;
            for (int e : s.spots(ships ? "ships" : "roads")) {
                int len = Route.with(s, e, ships);
                if (len <= gain) continue;
                gain = len;
                step = edge(e, ships);
                price = ships ? SHIP : ROAD;
            }
        }
        int left = price == SHIP ? s.me.ships : s.me.roads;
        if (step == null || left < need) return;
        int steps = Math.max(1, (int) Math.ceil(need / (double) Math.max(1, gain - mine)));
        add(new Goal("longest", step, price, times(price, steps), value, s.me.longest ? 0 : 2, steps));
    }

    private double devValue() {
        double v = t.devCard();
        if (rules.tb().equals("barbarianAttack")) return v + 0.15;
        int most = 2, coming = s.me.knights;
        for (int p = 0; p < s.n; p++) if (p != s.seat) most = Math.max(most, s.players[p].knights);
        for (String c : s.dev) if (c.equals("knight")) coming++;
        if (!s.me.largest && most + 1 - coming <= 2) v += 0.2;
        if (s.me.target - s.points <= 2) v += 0.35;
        // Cards bought faster than they can be played are worth less.
        return v - 0.15 * Math.max(0, s.dev.size() - 1);
    }

    /** Cities &amp; Knights: city improvements, knights and walls. */
    private void knights() {
        int cities = 0, plain = 0, strength = 0, mine = 0, idle = 0;
        for (int v = 0; v < s.vOwner.length; v++) {
            if (s.city[v]) { cities++; if (s.vOwner[v] == s.seat && !s.metro[v]) plain++; }
            if (s.kOwner[v] < 0) continue;
            if (s.kActive[v]) strength += s.kLevel[v];
            if (s.kOwner[v] == s.seat) { mine += s.kLevel[v]; if (!s.kActive[v]) idle += s.kLevel[v]; }
        }
        boolean city = !noCity();
        if (city) {
            for (int track = 0; track < 3; track++) {
                int level = s.me.impr[track];
                if (level >= 5) continue;
                int kind = com.hearthlands.game.Game.TRACK_COMMODITY[track];
                int owner = s.metroOwner[track];
                boolean metro = plain > 0 && owner != s.seat
                        && (owner < 0 ? level >= 3 : level == 4 && s.players[owner].impr[track] < 5);
                double value = new double[]{0.75, 0.6, 1.0, 0.5, 0.4}[level];
                if (track == 1 && level < 3) value += 0.1;
                if (metro) value = 2.4;
                else if (owner < 0 && level >= 1) value += 0.25 * level;
                // The crane works in my own turn, not in the special building phase.
                int price = level + 1 - (s.crane && s.phase.equals("main") ? 1 : 0);
                int[] c = new int[Seen.KINDS];
                c[kind] = Math.max(0, price);
                Map<String, Object> step = act("improve");
                step.put("track", track);
                add(new Goal("track" + track, step, c, c, value, metro ? 2 : 0, 1));
            }
        }
        // The nearer the barbarians, the more a knight is worth: enough to match my share of the cities.
        double near = s.barbarian / (double) Math.max(1, s.barbarianSteps);
        int share = Math.max(1, (int) Math.ceil(cities / (double) s.n)) + (near > 0.4 ? 1 : 0);
        boolean danger = strength < cities;
        List<Integer> places = s.spots("knights");
        int basic = 0;
        for (int v = 0; v < s.kOwner.length; v++) if (s.kOwner[v] == s.seat && s.kLevel[v] == 1) basic++;
        if (!places.isEmpty() && basic < 2) {
            double value = mine < share ? 0.75 + 0.5 * near : 0.3;
            add(new Goal("knight", build("knight", "vertex", post(places)), KNIGHT, KNIGHT, value, 0, 1));
        }
        for (int v : s.spots("activate")) {
            double value = (danger ? 0.3 + 0.9 * near : 0.1 + 0.4 * near) * (0.8 + 0.2 * s.kLevel[v]) + (plain > 0 ? 0.1 : 0);
            Map<String, Object> step = act("knight");
            step.put("op", "activate");
            step.put("vertex", v);
            add(new Goal("activate" + v, step, ACTIVATE, ACTIVATE, value, 0, 1));
            break;
        }
        List<Integer> up = s.spots("promote");
        if (!up.isEmpty()) {
            int v = up.stream().max(Comparator.comparingInt(x -> s.kActive[x] ? 1 : 0)).orElseThrow();
            Map<String, Object> step = act("knight");
            step.put("op", "promote");
            step.put("vertex", v);
            add(new Goal("promote", step, KNIGHT, KNIGHT, mine < share ? 0.6 + 0.4 * near : 0.35, 0, 1));
        }
        List<Integer> walls = s.spots("walls");
        if (!walls.isEmpty() && s.me.walls < 3)
            add(new Goal("wall", build("wall", "vertex", walls.get(0)), WALL, WALL, 0.3 + 0.05 * Math.max(0, s.me.cards - 5), 0, 1));
    }

    /** A place for a new knight: next to the robber if it can be chased away, else where a road ends. */
    int post(List<Integer> places) {
        int best = places.get(0);
        double most = -1;
        for (int v : places) {
            double x = 0;
            for (int h : s.shape.vHex[v]) if (h == s.robber) x += 2;
            // Keep good corners free for a home of my own.
            if (!s.freeCorner(v)) x += 1.5;
            for (int e : s.shape.vEdge[v]) if (s.eOwner[e] >= 0 && s.eOwner[e] != s.seat) x += 0.4;
            if (x > most) { most = x; best = v; }
        }
        return best;
    }

    private void bridges() {
        if (s.me.bridges <= 0) return;
        for (int e : s.spots("bridges")) {
            add(new Goal("bridge", build("bridge", "edge", e), BRIDGE, BRIDGE, 0.35 + gold(3), 0, 1));
            return;
        }
    }

    /** Rivers: what so many more coins are worth, with the title for the richest and the penalty for the poorest. */
    double gold(int more) {
        if (!rules.tb().equals("rivers")) return 0.16 * more;
        return standing(s.me.gold + more) - standing(s.me.gold) + 0.13 * more;
    }

    /** Points a purse of this size brings while the others keep theirs. */
    private double standing(int coins) {
        int most = 0, least = Integer.MAX_VALUE;
        for (int p = 0; p < s.n; p++) if (p != s.seat) { most = Math.max(most, s.players[p].gold); least = Math.min(least, s.players[p].gold); }
        return (coins > most ? 1 : 0) - (coins <= least ? 1.4 : 0);
    }

    // ---------------------------------------------------------------- hands

    /** Rounds until the cards for this price are there, trading spare ones with the bank. */
    double wait(int[] have, int[] price) {
        double before = 0, short0 = -1;
        for (int step = 0; step < STEPS.length; step++) {
            double time = STEPS[step], lack = 0, spare = 0;
            for (int i = 0; i < have.length; i++) {
                double c = have[i] + income[i] * time - price[i];
                if (c < 0) lack -= c;
                else if (c > 0) spare += step == 0 ? (int) c / s.rates[i] : c / s.rates[i];
            }
            if (lack <= 0) return time;
            double open = lack - spare;
            if (open <= 0) return step == 0 ? 0.1 * lack : before + (time - before) * (short0 <= 0 ? 1 : short0 / (short0 - open));
            before = time;
            short0 = open;
        }
        return 20;
    }

    private static final double[] STEPS = {0, 0.5, 1, 1.5, 2, 3, 4, 5, 6.5, 8, 10, 13, 17};

    /** What a hand is worth: the best plans it brings closer, the cards themselves, and the risk of a 7. */
    double worth(int[] hand) { return worth(hand, null, null); }

    /** The same after one goal is done (then it no longer counts) or part paid (then only the rest does). */
    double worth(int[] hand, Goal done, int[] rest) {
        double best = 0, second = 0;
        for (Goal g : goals) {
            int[] price = g.total;
            if (g == done) {
                if (rest == null) continue;
                price = rest;
            }
            double x = g.value - round * wait(hand, price);
            if (x > best) { second = best; best = x; } else if (x > second) second = x;
        }
        int total = 0;
        double loose = 0;
        for (int i = 0; i < hand.length; i++) { total += hand[i]; loose += 0.03 * weight(i) * hand[i]; }
        double risk = total > s.me.limit ? 0.09 * (total / 2) * (1 - Math.pow(5 / 6.0, s.n)) : 0;
        return best + 0.35 * second + loose - risk;
    }

    /** A way to pay a price, trading with the bank where needed: the cards left, and the first trade. */
    record Payment(int[] left, int trades, int give, int get) {}

    Payment pay(int[] have, int[] price, boolean trade) {
        int[] left = have.clone();
        int trades = 0, give = -1, get = -1;
        for (int i = 0; i < left.length; i++) {
            while (left[i] < price[i]) {
                if (!trade) return null;
                int from = -1;
                double most = 0;
                for (int j = 0; j < left.length; j++) {
                    int over = left[j] - price[j];
                    if (j == i || over < s.rates[j]) continue;
                    double x = (over + 2 * income[j]) / s.rates[j];
                    if (x > most) { most = x; from = j; }
                }
                if (from < 0 || s.bank[i] <= price[i] - left[i] - 1) return null;
                left[from] -= s.rates[from];
                left[i]++;
                if (trades++ == 0) { give = from; get = i; }
            }
        }
        for (int i = 0; i < left.length; i++) left[i] -= price[i];
        return new Payment(left, trades, give, get);
    }

    // ---------------------------------------------------------------- small helpers

    static Map<String, Object> act(String type) {
        Map<String, Object> a = new LinkedHashMap<>();
        a.put("type", type);
        return a;
    }

    static Map<String, Object> build(String what, String where, int id) {
        Map<String, Object> a = act("build");
        a.put("what", what);
        a.put(where, id);
        return a;
    }

    private static int[] cost(int... pairs) {
        int[] c = new int[Seen.KINDS];
        for (int i = 0; i < pairs.length; i += 2) c[pairs[i]] = pairs[i + 1];
        return c;
    }

    static int[] times(int[] c, int k) {
        int[] out = new int[c.length];
        for (int i = 0; i < c.length; i++) out[i] = c[i] * Math.max(0, k);
        return out;
    }

    static int[] add(int[] x, int[] y) {
        int[] out = x.clone();
        for (int i = 0; i < y.length; i++) out[i] += y[i];
        return out;
    }

    static int[] less(int[] x, int[] y) {
        int[] out = x.clone();
        for (int i = 0; i < y.length; i++) out[i] = Math.max(0, out[i] - y[i]);
        return out;
    }

    static int total(int[] c) { return Arrays.stream(c).sum(); }

    static Map<String, Object> names(int[] c) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i < c.length; i++) if (c[i] > 0) m.put(Bag.NAMES[i], c[i]);
        return m;
    }
}
