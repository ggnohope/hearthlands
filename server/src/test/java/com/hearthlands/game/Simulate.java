package com.hearthlands.game;

import com.hearthlands.lobby.Json;

import java.util.*;

/**
 * Plays many random games through the public action API for every expansion combination.
 * Illegal random attempts (GameException) are expected; any other exception is a bug.
 * Driven by {@link GameSimulationTest}.
 */
final class Simulate {
    private static final String[] PROGRESS_PARAMLESS = {"crane", "irrigation", "mining", "roadBuilding", "warlord", "saboteur", "wedding", "bishop"};

    private final Random rng;
    private final Game g;
    private int illegal;
    /** Every accepted action, as it would be stored on disk, for the replay check. */
    final List<Object[]> accepted = new ArrayList<>();

    Simulate(Game g, long seed) {
        this.g = g;
        this.rng = new Random(seed);
    }

    /** Rebuilds the game from its seed and the JSON-encoded action list; every seat's view must match. */
    void checkReplay(Settings s, int players, long seed) {
        Game copy = new Game(Settings.fromJson(Json.parseObject(Json.write(s.toJson()))), players, seed);
        for (Object[] step : accepted) copy.act((Integer) step[0], Json.parseObject((String) step[1]));
        for (int p = 0; p < players; p++) {
            String a = Json.write(GameView.view(g, p)), b = Json.write(GameView.view(copy, p));
            if (!a.equals(b)) throw new IllegalStateException("replay diverged for seat " + p + " after " + accepted.size() + " actions");
        }
    }

    /** Card conservation: every card is in the bank or a hand. */
    static void sanity(Game g) {
        for (int r = 0; r < Bag.SIZE; r++) {
            int sum = g.bank.get(r);
            for (Player p : g.players) {
                if (p.hand.get(r) < 0) throw new IllegalStateException("negative hand " + Bag.NAMES[r]);
                sum += p.hand.get(r);
            }
            int expected = r < Bag.RESOURCES ? (g.n > 4 ? 24 : 19) : (g.ck ? 12 : 0);
            if (sum != expected) throw new IllegalStateException("card leak " + Bag.NAMES[r] + " " + sum + " != " + expected);
        }
    }

    void play(int maxSteps) {
        for (int step = 0; step < maxSteps && g.winner < 0; step++) {
            sanity(g);
            if (!g.pending.isEmpty()) {
                resolveTask();
                continue;
            }
            switch (g.phase) {
                case "setup" -> setup();
                case "roll" -> rollPhase();
                case "main" -> mainPhase(g.current);
                case "specialBuild" -> {
                    int p = g.sbQueue.get(0);
                    if (rng.nextBoolean()) tryBuild(p);
                    act(p, "type", "sbPass");
                }
                default -> throw new IllegalStateException("phase " + g.phase);
            }
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> legal(int seat) { return (Map<String, Object>) GameView.view(g, seat).get("legal"); }

    @SuppressWarnings("unchecked")
    private List<Integer> list(Map<String, Object> legal, String k) {
        Object o = legal.get(k);
        return o == null ? List.of() : (List<Integer>) o;
    }

    private <T> T pickOne(List<T> l) { return l.get(rng.nextInt(l.size())); }

    private boolean act(int seat, Object... kv) {
        Map<String, Object> a = new LinkedHashMap<>();
        for (int i = 0; i < kv.length; i += 2) a.put((String) kv[i], kv[i + 1]);
        try {
            g.act(seat, a);
            accepted.add(new Object[]{seat, Json.write(a)});
            return true;
        } catch (GameException e) {
            illegal++;
            return false;
        }
    }

    /** Pending choices are resolved with the same automatic choice the server uses for absent players. */
    private void resolveTask() {
        int group = g.activeGroup();
        Game.Task t = g.pending.stream().filter(x -> x.group == group).findFirst().orElseThrow();
        Map<String, Object> a = g.autoAction(t, rng);
        if (!act(t.player, a.entrySet().stream().flatMap(e -> java.util.stream.Stream.of(e.getKey(), e.getValue())).toArray()))
            throw new IllegalStateException("automatic choice rejected: " + a);
    }

    private void must(boolean ok) { if (!ok) throw new IllegalStateException("required action rejected"); }

    private void setup() {
        int p = g.current;
        Map<String, Object> legal = legal(p);
        if (g.setupStep.equals("settlement")) {
            String kind = g.setupCity() && g.setupIdx >= g.n ? "city" : "settlement";
            must(act(p, "type", "build", "what", kind, "vertex", pickOne(list(legal, "setupVertices"))));
        } else {
            List<Integer> roads = list(legal, "roads"), ships = list(legal, "ships");
            if (!ships.isEmpty() && (roads.isEmpty() || rng.nextInt(3) == 0))
                must(act(p, "type", "build", "what", "ship", "edge", pickOne(ships)));
            else must(act(p, "type", "build", "what", "road", "edge", pickOne(roads)));
        }
    }

    private void rollPhase() {
        int p = g.current;
        Player pl = g.players[p];
        if (!g.ck && pl.dev.contains("knight") && rng.nextInt(3) == 0) {
            act(p, "type", "playDev", "card", "knight");
            return;
        }
        if (g.ck && pl.progress.contains("alchemist") && rng.nextBoolean()) {
            act(p, "type", "progress", "card", "alchemist", "red", 1 + rng.nextInt(6), "yellow", 1 + rng.nextInt(6));
            return;
        }
        must(act(p, "type", "roll"));
    }

    private void mainPhase(int p) {
        Player pl = g.players[p];
        for (int i = 0; i < 6 && g.winner < 0 && g.pending.isEmpty(); i++) {
            switch (rng.nextInt(10)) {
                case 0, 1, 2 -> tryBuild(p);
                case 3 -> bankTrade(p);
                case 4 -> playCard(p);
                case 5 -> knights(p);
                case 6 -> {
                    Map<String, Object> legal = legal(p);
                    @SuppressWarnings("unchecked")
                    Map<String, Object> ships = (Map<String, Object>) legal.get("shipMoves");
                    if (ships != null && !ships.isEmpty()) {
                        String from = pickOne(new ArrayList<>(ships.keySet()));
                        @SuppressWarnings("unchecked")
                        List<Integer> to = (List<Integer>) ships.get(from);
                        if (!to.isEmpty()) must(act(p, "type", "moveShip", "from", Integer.parseInt(from), "to", pickOne(to)));
                    }
                }
                case 7 -> trade(p);
                case 8 -> {
                    if (g.s.fishermen && pl.fishTotal() >= 2) {
                        int cost = pickOne(List.of(2, 3, 4, 5, 7));
                        act(p, "type", "fish", "cost", cost, "player", rng.nextInt(g.n), "res", rng.nextInt(5), "track", rng.nextInt(3));
                    }
                    if (g.oldBoot == p) act(p, "type", "giveBoot", "to", rng.nextInt(g.n));
                }
                default -> { }
            }
        }
        if (g.winner < 0 && g.pending.isEmpty() && g.phase.equals("main")) must(act(p, "type", "endTurn"));
    }

    private void tryBuild(int p) {
        Map<String, Object> legal = legal(p);
        List<String> options = new ArrayList<>(List.of("road", "settlement", "city", "settlement", "city"));
        if (g.sea) options.add("ship");
        if (g.rivers) options.addAll(List.of("bridge", "goldBuy"));
        if (g.ba) options.addAll(List.of("goldBuy", "pathKnight", "dev", "dev"));
        if (g.ck) options.addAll(List.of("wall", "knight", "improve", "activate", "promote"));
        else options.add("dev");
        String what = pickOne(options);
        switch (what) {
            case "road" -> tryEdge(p, "road", list(legal, "roads"));
            case "ship" -> tryEdge(p, "ship", list(legal, "ships"));
            case "settlement", "city", "wall", "knight" -> {
                List<Integer> spots = list(legal, what.equals("city") ? "cities" : what + "s");
                if (!spots.isEmpty()) act(p, "type", "build", "what", what, "vertex", pickOne(spots));
            }
            case "improve" -> act(p, "type", "improve", "track", rng.nextInt(3));
            case "activate", "promote" -> {
                List<Integer> spots = list(legal, what);
                if (!spots.isEmpty()) act(p, "type", "knight", "op", what, "vertex", pickOne(spots));
            }
            case "dev" -> act(p, "type", "buyDev");
            case "bridge" -> tryEdge(p, "bridge", list(legal, "bridges"));
            case "goldBuy" -> act(p, "type", "goldBuy", "res", rng.nextInt(5));
            case "pathKnight" -> {
                @SuppressWarnings("unchecked")
                Map<String, Map<String, Object>> moves = (Map<String, Map<String, Object>>) legal.get("pathKnightMoves");
                if (moves != null && !moves.isEmpty()) {
                    String from = pickOne(new ArrayList<>(moves.keySet()));
                    List<String> to = new ArrayList<>(moves.get(from).keySet());
                    if (!to.isEmpty()) act(p, "type", "pathKnight", "from", Integer.parseInt(from), "to", Integer.parseInt(pickOne(to)));
                }
            }
            default -> { }
        }
    }

    private void tryEdge(int p, String what, List<Integer> spots) {
        if (!spots.isEmpty()) act(p, "type", "build", "what", what, "edge", pickOne(spots));
    }

    private void bankTrade(int p) {
        Player pl = g.players[p];
        int limit = g.ck ? Bag.SIZE : Bag.RESOURCES;
        for (int give = 0; give < limit; give++) {
            if (pl.hand.get(give) >= g.rate(p, give)) {
                act(p, "type", "bankTrade", "give", give, "get", rng.nextInt(Bag.RESOURCES));
                return;
            }
        }
    }

    private void trade(int p) {
        Player pl = g.players[p];
        int give = pl.hand.random(rng, 0, Bag.RESOURCES);
        if (give < 0) return;
        int get = rng.nextInt(Bag.RESOURCES);
        Integer to = rng.nextBoolean() ? null : g.others(p).get(0).seat;
        if (!act(p, "type", "offer", "give", Bag.of(give, 1).toJson(), "get", Bag.of(get, 1).toJson(), "to", to)) return;
        Game.Offer offer = g.offers.get(g.offers.size() - 1);
        // someone counters with the mirrored offer, which the active player may accept straight away
        Player other = g.others(p).get(rng.nextInt(g.n - 1));
        int cg = other.hand.random(rng, 0, Bag.RESOURCES);
        if (cg >= 0 && rng.nextBoolean()
                && act(other.seat, "type", "offer", "give", Bag.of(cg, 1).toJson(), "get", Bag.of(give, 1).toJson(), "replyTo", offer.id)) {
            Game.Offer counter = g.offers.get(g.offers.size() - 1);
            act(p, "type", "respond", "id", counter.id, "accept", rng.nextBoolean());
        }
        if (!g.offers.contains(offer)) return;
        for (Player o : g.others(p)) act(o.seat, "type", "respond", "id", offer.id, "accept", rng.nextBoolean());
        if (!g.offers.contains(offer)) return;
        List<Integer> yes = new ArrayList<>();
        offer.responses.forEach((k, v) -> { if (v) yes.add(k); });
        if (!yes.isEmpty() && rng.nextBoolean()) act(p, "type", "confirm", "id", offer.id, "with", pickOne(yes));
        else act(p, "type", "cancelOffer", "id", offer.id);
    }

    private void playCard(int p) {
        Player pl = g.players[p];
        Map<String, Object> legal = legal(p);
        if (!g.ck) {
            if (pl.dev.isEmpty()) return;
            String card = pickOne(pl.dev);
            act(p, "type", "playDev", "card", card, "res", card.equals("yearOfPlenty") ? List.of(rng.nextInt(5), rng.nextInt(5)) : rng.nextInt(5));
            return;
        }
        if (pl.progress.isEmpty()) return;
        String card = pickOne(pl.progress);
        int other = rng.nextInt(g.n);
        switch (card) {
            case "inventor" -> {
                List<Integer> h = list(legal, "inventorHexes");
                if (h.size() >= 2) act(p, "type", "progress", "card", card, "hex", h.get(0), "hex2", h.get(1));
            }
            case "engineer" -> spot(p, card, list(legal, "walls"));
            case "medicine" -> spot(p, card, list(legal, "cities"));
            case "smith" -> {
                List<Integer> pr = list(legal, "promote");
                if (!pr.isEmpty()) act(p, "type", "progress", "card", card, "vertices", List.of(pickOne(pr)));
            }
            case "merchant" -> {
                List<Integer> h = list(legal, "merchantHexes");
                if (!h.isEmpty()) act(p, "type", "progress", "card", card, "hex", pickOne(h));
            }
            case "diplomat" -> {
                List<Integer> e = list(legal, "openRoads");
                if (!e.isEmpty()) act(p, "type", "progress", "card", card, "edge", pickOne(e));
            }
            case "intrigue" -> spot(p, card, list(legal, "intrigue"));
            case "deserter" -> act(p, "type", "progress", "card", card, "player", other);
            case "commercialHarbor", "resourceMonopoly" -> act(p, "type", "progress", "card", card, "res", rng.nextInt(5));
            case "tradeMonopoly" -> act(p, "type", "progress", "card", card, "res", 5 + rng.nextInt(3));
            case "merchantFleet" -> act(p, "type", "progress", "card", card, "res", rng.nextInt(8));
            case "masterMerchant", "spy" -> act(p, "type", "progress", "card", card, "player", other);
            default -> {
                if (Arrays.asList(PROGRESS_PARAMLESS).contains(card)) act(p, "type", "progress", "card", card);
            }
        }
    }

    private void spot(int p, String card, List<Integer> spots) {
        if (!spots.isEmpty()) act(p, "type", "progress", "card", card, "vertex", pickOne(spots));
    }

    @SuppressWarnings("unchecked")
    private void knights(int p) {
        if (!g.ck) return;
        Map<String, Object> legal = legal(p);
        List<Integer> chase = list(legal, "chase");
        if (!chase.isEmpty() && rng.nextBoolean()) {
            act(p, "type", "knight", "op", "chase", "vertex", pickOne(chase));
            return;
        }
        Map<String, Object> km = (Map<String, Object>) legal.get("knightMoves");
        if (km == null || km.isEmpty()) return;
        String from = pickOne(new ArrayList<>(km.keySet()));
        Map<String, Object> mv = (Map<String, Object>) km.get(from);
        List<Integer> targets = new ArrayList<>((List<Integer>) mv.get("move"));
        targets.addAll((List<Integer>) mv.get("displace"));
        if (!targets.isEmpty()) must(act(p, "type", "knight", "op", "move", "vertex", Integer.parseInt(from), "to", pickOne(targets)));
    }
}
