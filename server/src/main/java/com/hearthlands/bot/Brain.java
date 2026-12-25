package com.hearthlands.bot;

import com.hearthlands.game.Settings;

import java.util.*;

import static com.hearthlands.bot.Plan.act;
import static com.hearthlands.game.Bag.*;

/**
 * Plays one seat of one game. It is given what that seat's page would be sent and answers with an action
 * a page could send, so it knows no more and can do no more than a player: the game checks every move.
 * What it remembers (offers it made, what was turned down) is only a convenience: after a restart it
 * starts afresh and plays on.
 */
public final class Brain {
    /** How long a bot waits for answers to its own offer, and for the last ones once somebody said yes. */
    static final long PATIENCE_MS = 20_000, LAST_CALL_MS = 7_000;
    /** More steps than any sensible turn has. */
    private static final int MOST_STEPS = 60;

    private final Settings rules;
    private final Traits traits;
    private final Random rng;
    private final long seed;
    private Shape shape;

    // This turn.
    private String turn = "";
    private int steps;
    private boolean careless, talks;
    // Trading.
    private int[] askedGive, askedGet;
    private int asked = -1;
    private long askedAt;
    private boolean settled;
    /** Offers turned down, by what they were, and the turn that happened. */
    private final Map<String, Integer> refused = new HashMap<>();
    private int silence;

    public Brain(Level level, Settings rules, long seed) { this(Traits.of(level), rules, seed); }

    Brain(Traits traits, Settings rules, long seed) {
        this.traits = traits;
        this.rules = rules;
        this.seed = seed;
        rng = new Random(seed);
    }

    /**
     * The next action for this seat, or null while there is nothing to do but wait.
     *
     * @param view what the seat is sent (GameView.view)
     * @param now  the time in milliseconds, for how long an offer has been open
     */
    public Map<String, Object> decide(Map<String, Object> view, long now) {
        Seen s = new Seen(view, shape);
        shape = s.shape;
        Plan plan = new Plan(s, rules, traits, seed ^ (s.turnNo * 7919L));
        Choices choices = new Choices(s, plan, rng);
        if (s.task != null) return choices.answer();
        if (s.waiting) return null;
        String t = s.phase + s.turnNo + "/" + s.sbCurrent;
        if (!t.equals(turn)) {
            turn = t;
            steps = 0;
            careless = rng.nextDouble() < traits.careless();
            talks = rng.nextDouble() < traits.talkative() * Math.pow(0.6, silence);
            if (rng.nextInt(4) == 0 && silence > 0) silence--;
        }
        if (s.phase.equals("main") && s.current != s.seat) return reply(s, plan);
        if (!s.myTurn()) return null;
        return switch (s.phase) {
            case "setup" -> new Opening(s, plan, rules, traits, rng).place();
            case "roll" -> {
                Cards cards = new Cards(s, plan, choices, rng);
                Map<String, Object> a = cards.dev(false);
                if (a == null && s.ck) a = cards.alchemist();
                yield a != null ? a : act("roll");
            }
            case "main" -> main(s, plan, choices, now);
            case "specialBuild" -> {
                Map<String, Object> a = steps++ > MOST_STEPS || careless ? null : build(s, plan, false);
                yield a != null ? a : act("sbPass");
            }
            default -> null;
        };
    }

    private Map<String, Object> main(Seen s, Plan plan, Choices choices, long now) {
        if (steps++ > MOST_STEPS) return act("endTurn");
        Map<String, Object> a = reply(s, plan);
        if (a != null) return a;
        for (Seen.Deal o : s.offers) if (o.from == s.seat) return mine(s, plan, choices, o, now);
        if (asked >= 0) {
            if (!settled) turnedDown(s);
            asked = -1;
        }
        a = win(s, plan);
        if (a != null) return a;
        Cards cards = new Cards(s, plan, choices, rng);
        if (s.freeRoads > 0 && (a = freeRoad(s, plan, cards)) != null) return a;
        if (s.me.boot && (a = boot(s, choices)) != null) return a;
        if (careless) return act("endTurn");
        if ((a = cards.dev(true)) != null) return a;
        if (s.ck) {
            if ((a = cards.progress()) != null) return a;
            if ((a = chase(s, choices)) != null) return a;
        }
        if (rules.fishermen && (a = fish(s, plan, choices, cards)) != null) return a;
        if (s.me.gold >= 2 && s.goldBuys < 2 && (a = gold(s, plan)) != null) return a;
        if (s.legal.get("pathKnightMoves") instanceof Map<?, ?> m && (a = march(s, choices, m)) != null) return a;
        if ((a = build(s, plan, true)) != null) return a;
        if (talks && (a = offer(s, plan, now)) != null) return a;
        return act("endTurn");
    }

    // ---------------------------------------------------------------- building

    /** The move that wins the game, or the trade that leads to it. */
    private Map<String, Object> win(Seen s, Plan plan) {
        for (Plan.Goal g : plan.goals) {
            if (!g.last() || g.vp == 0 || s.points + g.vp < s.me.target) continue;
            Plan.Payment p = plan.pay(s.hand, g.total, true);
            if (p != null) return p.trades() > 0 ? bankTrade(p.give(), p.get()) : g.step;
        }
        return null;
    }

    /** The step that leaves me best off, if any is better than keeping my cards. */
    private Map<String, Object> build(Seen s, Plan plan, boolean trade) {
        double now = plan.worth(s.hand), most = 0;
        Map<String, Object> best = null;
        for (Plan.Goal g : plan.goals) {
            // The first piece of a longer plan is not worth a bank trade unless all of it can be paid.
            boolean trading = trade && (g.last() || plan.pay(s.hand, g.total, true) != null);
            Plan.Payment p = plan.pay(s.hand, g.first, trading);
            if (p == null) continue;
            int[] rest = g.last() ? g.key.equals("dev") ? g.total : null : Plan.less(g.total, g.first);
            double x = (g.last() ? g.value : 0.05) + plan.worth(p.left(), g, rest) - now;
            if (x <= most) continue;
            most = x;
            best = p.trades() > 0 ? bankTrade(p.give(), p.get()) : g.step;
        }
        if (best != null || !trade || Plan.total(s.hand) <= s.me.limit) return best;
        // Too many cards to be safe: turn spare ones into something useful.
        most = 0.05;
        for (int r = 0; r < Seen.KINDS; r++) {
            if (s.hand[r] < s.rates[r]) continue;
            for (int w = 0; w < (s.ck ? Seen.KINDS : RESOURCES); w++) {
                if (w == r || s.bank[w] == 0) continue;
                int[] hand = s.hand.clone();
                hand[r] -= s.rates[r];
                hand[w]++;
                double x = plan.worth(hand) - now;
                if (x > most) { most = x; best = bankTrade(r, w); }
            }
        }
        return best;
    }

    private static Map<String, Object> bankTrade(int give, int get) {
        Map<String, Object> a = act("bankTrade");
        a.put("give", give);
        a.put("get", get);
        return a;
    }

    /** Places a road (or ship) that costs nothing: towards the best plan, else anywhere it fits. */
    private Map<String, Object> freeRoad(Seen s, Plan plan, Cards cards) {
        Plan.Goal g = cards.roads();
        if (g != null) return g.step;
        List<Integer> roads = s.me.roads > 0 ? s.spots("roads") : List.of(), ships = s.me.ships > 0 ? s.spots("ships") : List.of();
        if (!roads.isEmpty()) return Plan.build("road", "edge", roads.get(rng.nextInt(roads.size())));
        if (!ships.isEmpty()) return Plan.build("ship", "edge", ships.get(rng.nextInt(ships.size())));
        return null;
    }

    // ---------------------------------------------------------------- expansions

    /** Passes the old boot to the strongest player it may go to. */
    private Map<String, Object> boot(Seen s, Choices choices) {
        List<Integer> to = new ArrayList<>();
        for (int p = 0; p < s.n; p++) if (p != s.seat && s.players[p].vp >= s.me.vp) to.add(p);
        if (to.isEmpty()) return null;
        Map<String, Object> a = act("giveBoot");
        a.put("to", Choices.best(to, choices::threat));
        return a;
    }

    /** A knight sends the robber away from my land, unless the barbarians are about to land. */
    private Map<String, Object> chase(Seen s, Choices choices) {
        if (s.robber < 0 || choices.yield(s.robber, s.seat) < 2 || s.barbarian >= s.barbarianSteps - 2) return null;
        List<Integer> able = s.spots("chase");
        if (able.isEmpty()) return null;
        Map<String, Object> a = act("knight");
        a.put("op", "chase");
        a.put("vertex", Choices.best(able, v -> -s.kLevel[v]));
        return a;
    }

    private Map<String, Object> fish(Seen s, Plan plan, Choices choices, Cards cards) {
        int total = s.fish.stream().mapToInt(Integer::intValue).sum();
        if (total < 2) return null;
        Map<String, Object> a = act("fish");
        if (s.robber >= 0 && choices.yield(s.robber, s.seat) >= 3) {
            a.put("cost", 2);
            return a;
        }
        if (total >= 7) {
            if (s.ck) {
                int deck = Choices.best(List.of(0, 1, 2), i -> s.decks[i] == 0 ? -1 : i == 1 ? 1 : 2);
                if (s.decks[deck] > 0) {
                    a.put("cost", 7);
                    a.put("track", deck);
                    return a;
                }
            } else if (s.devDeck > 0) {
                a.put("cost", 7);
                return a;
            }
        }
        if (total >= 4) {
            int r = wanted(s, plan, 0.45);
            if (r >= 0) {
                a.put("cost", 4);
                a.put("res", r);
                return a;
            }
        }
        Plan.Goal road = cards.roads();
        if (total >= 5 && s.freeRoads == 0 && s.me.roads > 0 && road != null && road.value > 1.2 && "road".equals(road.step.get("what"))) {
            a.put("cost", 5);
            return a;
        }
        return null;
    }

    /** The resource one more card of which helps me at least this much, or -1. */
    private int wanted(Seen s, Plan plan, double least) {
        double now = plan.worth(s.hand);
        int best = -1;
        for (int r = 0; r < RESOURCES; r++) {
            if (s.bank[r] == 0) continue;
            int[] hand = s.hand.clone();
            hand[r]++;
            double x = plan.worth(hand) - now;
            if (x > least) { least = x; best = r; }
        }
        return best;
    }

    private Map<String, Object> gold(Seen s, Plan plan) {
        int r = wanted(s, plan, 0.15 - plan.gold(-2));
        if (r < 0) return null;
        Map<String, Object> a = act("goldBuy");
        a.put("res", r);
        return a;
    }

    /** Barbarian Attack: moves one knight to where it does more good. */
    private Map<String, Object> march(Seen s, Choices choices, Map<?, ?> moves) {
        Map<String, Object> best = null;
        double most = traits.simple() ? 1.5 : 0.5;
        for (Map.Entry<?, ?> m : moves.entrySet()) {
            int from = Integer.parseInt((String) m.getKey());
            double here = choices.guard(from);
            s.pathKnight[from] = -1;
            for (Map.Entry<?, ?> to : ((Map<?, ?>) m.getValue()).entrySet()) {
                boolean far = ((Number) to.getValue()).intValue() > 3;
                if (far && s.hand[GRAIN] == 0) continue;
                int e = Integer.parseInt((String) to.getKey());
                double x = choices.guard(e) - here - (far ? 0.7 : 0);
                if (x <= most) continue;
                most = x;
                best = act("pathKnight");
                best.put("from", from);
                best.put("to", e);
            }
            s.pathKnight[from] = s.seat;
        }
        return best;
    }

    // ---------------------------------------------------------------- trading with players

    /** Answers an offer that is waiting for me, or null when there is none. */
    private Map<String, Object> reply(Seen s, Plan plan) {
        for (Seen.Deal o : s.offers) {
            if (o.from == s.seat || o.expired || (o.to != -1 && o.to != s.seat) || o.answers.containsKey(s.seat)) continue;
            boolean yes = helps(s, plan, o);
            if (yes && o.from != s.current) settled = true;
            Map<String, Object> a = act("respond");
            a.put("id", o.id);
            a.put("accept", yes);
            return a;
        }
        return null;
    }

    /** Whether an offer leaves me better off, by more when it comes from whoever is close to winning. */
    private boolean helps(Seen s, Plan plan, Seen.Deal o) {
        if (!o.ok) return false;
        int[] hand = s.hand.clone();
        for (int i = 0; i < hand.length; i++) {
            if (hand[i] < o.get[i]) return false;
            hand[i] += o.give[i] - o.get[i];
        }
        Seen.Who who = s.players[o.from];
        double gain = plan.worth(hand) - plan.worth(s.hand);
        if (traits.simple()) return gain + 0.25 * (rng.nextDouble() - 0.7) > 0;
        if (who.vp >= who.target - 2) return false;
        return gain > traits.margin() + (who.vp >= who.target - 4 ? 0.2 : 0);
    }

    /** An offer of my own that is open: take a yes, give it time, or withdraw it. */
    private Map<String, Object> mine(Seen s, Plan plan, Choices choices, Seen.Deal o, long now) {
        if (o.id != asked) {
            asked = o.id;
            askedAt = now;
            settled = false;
        }
        long waited = now - askedAt;
        List<Integer> yes = new ArrayList<>();
        o.answers.forEach((p, a) -> { if (a) yes.add(p); });
        boolean all = o.answers.size() >= (o.to == -1 ? s.n - 1 : 1);
        if (!yes.isEmpty() && o.ok && (all || o.expired || waited > LAST_CALL_MS)) {
            int with = Choices.best(yes, p -> -choices.threat(p));
            if (s.players[with].vp < s.players[with].target - 2) {
                settled = true;
                Map<String, Object> a = act("confirm");
                a.put("id", o.id);
                a.put("with", with);
                return a;
            }
        }
        if (!all && !o.expired && waited < PATIENCE_MS) return null;
        Map<String, Object> a = act("cancelOffer");
        a.put("id", o.id);
        return a;
    }

    /** A fair offer to everyone for a card that brings a plan closer, not one that was just turned down. */
    private Map<String, Object> offer(Seen s, Plan plan, long now) {
        talks = false;
        double have = plan.worth(s.hand), most = 0.3;
        int[] give = null, get = null;
        int kinds = s.ck ? Seen.KINDS : RESOURCES;
        for (int w = 0; w < kinds; w++) {
            int held = (w >= RESOURCES ? 12 : s.n > 4 ? 24 : 19) - s.bank[w] - s.hand[w];
            if (held <= 0) continue;
            for (int r = 0; r < kinds; r++)
                for (int count = 1; count <= 2 && r != w && s.hand[r] >= count; count++) {
                    // Two for one only for what the bank would take three or four of.
                    if (count == 2 && s.rates[r] <= 2) continue;
                    Integer no = refused.get(r + ">" + w + "x" + count);
                    if (no != null && s.turnNo - no < 4 * s.n) continue;
                    int[] hand = s.hand.clone();
                    hand[r] -= count;
                    hand[w]++;
                    double x = (plan.worth(hand) - have) * (count == 2 ? 1.25 : 1);
                    if (x <= most) continue;
                    most = x;
                    give = new int[Seen.KINDS];
                    get = new int[Seen.KINDS];
                    give[r] = count;
                    get[w] = 1;
                }
        }
        if (give == null) return null;
        askedGive = give;
        askedGet = get;
        Map<String, Object> a = act("offer");
        a.put("give", Plan.names(give));
        a.put("get", Plan.names(get));
        return a;
    }

    private void turnedDown(Seen s) {
        silence = Math.min(4, silence + 1);
        if (askedGive == null) return;
        for (int r = 0; r < Seen.KINDS; r++)
            for (int w = 0; w < Seen.KINDS; w++)
                if (askedGive[r] > 0 && askedGet[w] > 0) refused.put(r + ">" + w + "x" + askedGive[r], s.turnNo);
    }
}
