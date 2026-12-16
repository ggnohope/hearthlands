package com.hearthlands.game;

import java.util.*;

/**
 * Puts a game into a hand-made position for a tutorial lesson and answers the questions lessons
 * ask about it ("which edges reach a free settlement spot?"). Real games never use this class.
 */
public final class Stage {
    public static final int ROAD = Game.ROAD, SHIP = Game.SHIP, BRIDGE = Game.BRIDGE;

    public final Game g;
    public final Board b;
    /** Scratch space a lesson can use to remember the plan it made during setup. */
    public final Map<String, Object> mem = new HashMap<>();
    private final Random rng;

    public Stage(Game g, long seed) {
        this.g = g;
        this.b = g.b;
        this.rng = new Random(seed);
    }

    public Random rng() { return rng; }

    public static int pips(int number) { return number <= 0 ? 0 : 6 - Math.abs(7 - number); }

    // =====================================================================================
    // Opening placement
    // =====================================================================================

    /** Plays the whole opening placement with reasonable spots for every seat. */
    public void autoSetup() {
        while (g.phase.equals("setup")) setupStep();
        resolveAll();
    }

    /** Places the next settlement (or city) or road of the opening for whoever is placing. */
    public void setupStep() {
        int p = g.current;
        if (g.setupStep.equals("settlement")) {
            String what = g.setupCity() && g.setupIdx >= g.n ? "city" : "settlement";
            g.act(p, Map.of("type", "build", "what", what, "vertex", bestSetupSpot(p)));
        } else {
            int e = bestSetupEdge(p);
            g.act(p, Map.of("type", "build", "what", b.edgeLand(e) ? "road" : "ship", "edge", e));
        }
        resolveAll();
    }

    /** Resolves every pending choice with the game's own automatic choice. */
    public void resolveAll() {
        for (int guard = 0; guard < 50 && !g.pending.isEmpty(); guard++) {
            Game.Task t = g.activeTask(firstActivePlayer(), null);
            g.act(t.player, g.autoAction(t, rng));
        }
    }

    private int firstActivePlayer() {
        int grp = g.activeGroup();
        for (Game.Task t : g.pending) if (t.group == grp) return t.player;
        return -1;
    }

    public int vertexValue(int p, int v) {
        int score = 0;
        Set<Integer> have = resourcesOf(p);
        Set<Integer> kinds = new HashSet<>();
        for (int h : b.vertex(v).hexes) {
            Board.Hex x = b.hex(h);
            if (!b.land(h) || g.conquered[h]) continue;
            int r = Board.resource(x.terrain);
            score += pips(x.number) * 2;
            if (r >= 0 && !have.contains(r) && kinds.add(r)) score += 3;
            if (x.terrain.equals("gold")) score += 2;
        }
        if (b.vertex(v).harbor >= 0) score += 1;
        return score;
    }

    public Set<Integer> resourcesOf(int p) {
        Set<Integer> out = new HashSet<>();
        for (int v = 0; v < g.vOwner.length; v++) {
            if (g.vOwner[v] != p) continue;
            for (int h : b.vertex(v).hexes) {
                int r = Board.resource(b.hex(h).terrain);
                if (r >= 0) out.add(r);
            }
        }
        return out;
    }

    public int bestSetupSpot(int p) {
        int best = -1, score = -1;
        for (Board.Vertex v : b.vertices) {
            if (!g.setupSpot(v.id)) continue;
            int s = vertexValue(p, v.id);
            if (s > score) { score = s; best = v.id; }
        }
        return best;
    }

    public int bestSetupEdge(int p) {
        int best = -1, score = Integer.MIN_VALUE;
        for (int e : b.vertex(g.setupVertex).edges) {
            if (g.eOwner[e] != -1) continue;
            boolean land = b.edgeLand(e);
            if (!land && !(g.sea && b.edgeSea(e))) continue;
            int far = b.edge(e).other(g.setupVertex);
            int s = (land ? 100 : 0);
            for (int w : b.vertex(far).adj) if (g.freeSpot(w)) s = Math.max(s, (land ? 100 : 0) + vertexValue(p, w));
            if (s > score) { score = s; best = e; }
        }
        return best;
    }

    // =====================================================================================
    // Turn, hands and decks
    // =====================================================================================

    /** Makes it seat's turn in the given phase ("roll" or "main"), with a clean slate. */
    public void turn(int seat, String phase) {
        g.current = seat;
        g.phase = phase;
        g.pending.clear();
        g.offers.clear();
        g.sbQueue.clear();
        g.devPlayed = g.shipMoved = g.crane = false;
        g.freeRoads = 0;
        g.fleetRes = -1;
        g.goldBuys = 0;
        g.dice = phase.equals("main") ? new int[]{3, 2} : null;
        g.eventDie = null;
        g.turnNo++;
        Arrays.fill(g.pkMoved, false);
    }

    /** Puts seat's hand back in the bank and hands out the listed cards: give(0, BRICK, 2, LUMBER, 1). */
    public void hand(int seat, int... pairs) {
        clearHand(seat);
        give(seat, pairs);
    }

    public void give(int seat, int... pairs) {
        Bag add = Bag.of(pairs);
        for (int r = 0; r < Bag.SIZE; r++) {
            int c = Math.min(add.get(r), g.bank.get(r));
            g.bank.add(r, -c);
            g.players[seat].hand.add(r, c);
        }
    }

    public void clearHand(int seat) {
        Bag h = g.players[seat].hand;
        g.bank.add(h);
        h.sub(h.copy());
    }

    /** A development card the player may play right away. */
    public void devCard(int seat, String card) {
        g.devDeck.remove(card);
        g.players[seat].dev.add(card);
    }

    /** The next development card bought will be this one. */
    public void topDev(String card) {
        g.devDeck.remove(card);
        g.devDeck.add(card);
    }

    public void progressCard(int seat, String card) {
        g.progressDecks.get(Game.PROGRESS_TRACK.get(card)).remove(card);
        g.players[seat].progress.add(card);
    }

    /** The next progress card drawn from that card's track will be this one. */
    public void topProgress(String card) {
        List<String> deck = g.progressDecks.get(Game.PROGRESS_TRACK.get(card));
        deck.remove(card);
        deck.add(0, card);
    }

    /** The next fish token drawn (0 is the old boot). */
    public void topFish(int value) {
        g.fishDeck.remove(Integer.valueOf(value));
        g.fishDeck.add(value);
    }

    public void fish(int seat, int... values) { for (int v : values) { g.fishDeck.remove(Integer.valueOf(v)); g.players[seat].fish.add(v); } }

    /** The next event card (Traders &amp; Barbarians event deck); event may be null. */
    public void topEvent(int red, int yellow, String event) {
        int idx = event == null ? -1 : List.of(Game.EVENTS).indexOf(event);
        g.eventDeck.add(new int[]{red, yellow, idx});
    }

    public void dice(int red, int yellow) { g.rigDice.add(new int[]{red, yellow}); }

    public void eventDie(String face) { g.rigEvent.add(face); }

    public void landing(int... rolls) { for (int r : rolls) g.rigLanding.add(r); }

    // =====================================================================================
    // Pieces
    // =====================================================================================

    public void settlement(int seat, int v) {
        g.vOwner[v] = seat;
        g.vType[v] = Game.SETTLEMENT;
        g.claimIsland(g.players[seat], v, false);
        refresh();
    }

    public void city(int seat, int v) {
        g.vOwner[v] = seat;
        g.vType[v] = Game.CITY;
        g.claimIsland(g.players[seat], v, false);
        refresh();
    }

    /** Removes whatever building stands on v. */
    public void clearVertex(int v) {
        g.vOwner[v] = -1;
        g.vType[v] = 0;
        g.vWall[v] = false;
        g.vMetro[v] = -1;
        refresh();
    }

    public void road(int seat, int e) { edge(seat, e, Game.ROAD); }

    public void ship(int seat, int e) { edge(seat, e, Game.SHIP); }

    private void edge(int seat, int e, int type) {
        g.eOwner[e] = seat;
        g.eType[e] = type;
        g.eBuilt[e] = g.turnNo - 1;
        refresh();
    }

    public void wall(int v) { g.vWall[v] = true; }

    public void knight(int seat, int v, int level, boolean active) {
        g.kOwner[v] = seat;
        g.kLevel[v] = level;
        g.kActive[v] = active;
        g.kActivated[v] = active ? g.turnNo - 1 : -1;
        g.kPromoted[v] = -1;
        refresh();
    }

    public void robber(int hex) { g.robber = hex; }

    public void refresh() {
        g.updateLongest();
        g.updateHarbormaster();
    }

    // =====================================================================================
    // Questions lessons ask
    // =====================================================================================

    public List<Integer> buildings(int seat) {
        List<Integer> out = new ArrayList<>();
        for (int v = 0; v < g.vOwner.length; v++) if (g.vOwner[v] == seat) out.add(v);
        return out;
    }

    public List<Integer> settlements(int seat) {
        List<Integer> out = new ArrayList<>();
        for (int v : buildings(seat)) if (g.vType[v] == Game.SETTLEMENT) out.add(v);
        return out;
    }

    public List<Integer> cities(int seat) {
        List<Integer> out = new ArrayList<>();
        for (int v : buildings(seat)) if (g.vType[v] == Game.CITY) out.add(v);
        return out;
    }

    public List<Integer> edges(int seat, int type) {
        List<Integer> out = new ArrayList<>();
        for (int e = 0; e < g.eOwner.length; e++) if (g.eOwner[e] == seat && g.eType[e] == type) out.add(e);
        return out;
    }

    public List<Integer> legalRoads(int seat) {
        List<Integer> out = new ArrayList<>();
        for (int e = 0; e < g.eOwner.length; e++) if (g.roadOk(seat, e)) out.add(e);
        return out;
    }

    public List<Integer> legalShips(int seat) {
        List<Integer> out = new ArrayList<>();
        for (int e = 0; e < g.eOwner.length; e++) if (g.shipOk(seat, e)) out.add(e);
        return out;
    }

    public List<Integer> legalSettlements(int seat) {
        List<Integer> out = new ArrayList<>();
        for (int v = 0; v < g.vOwner.length; v++) if (g.settlementOk(seat, v)) out.add(v);
        return out;
    }

    public List<Integer> knightSpots(int seat) {
        List<Integer> out = new ArrayList<>();
        for (int v = 0; v < g.kOwner.length; v++) if (g.knightSpot(seat, v)) out.add(v);
        return out;
    }

    /** Hexes the given building touches that produce something. */
    public List<Integer> producingHexes(int v) {
        List<Integer> out = new ArrayList<>();
        for (int h : b.vertex(v).hexes) if (b.land(h) && Board.producing(b.hex(h).terrain) && b.hex(h).number > 0) out.add(h);
        return out;
    }

    /**
     * The shortest way to a new settlement spot using pieces of the given kind (Game.ROAD or
     * Game.SHIP): the edges to build in order, then the vertex. Null when none within maxEdges.
     */
    public int[] pathToSettlement(int seat, int kind, int maxEdges, java.util.function.IntPredicate spotFilter) {
        for (int depth = 1; depth <= maxEdges; depth++) {
            int[] r = dfs(seat, kind, depth, new ArrayList<>(), spotFilter);
            if (r != null) return r;
        }
        return null;
    }

    private int[] dfs(int seat, int kind, int depth, List<Integer> path, java.util.function.IntPredicate spotFilter) {
        if (depth == 0) {
            int last = path.get(path.size() - 1);
            int best = -1, score = -1;
            for (int v : new int[]{b.edge(last).a, b.edge(last).b}) {
                if (!g.settlementOk(seat, v) || !spotFilter.test(v)) continue;
                int s = vertexValue(seat, v);
                if (s > score) { score = s; best = v; }
            }
            if (best < 0) return null;
            int[] out = new int[path.size() + 1];
            for (int i = 0; i < path.size(); i++) out[i] = path.get(i);
            out[path.size()] = best;
            return out;
        }
        List<Integer> options = kind == Game.SHIP ? legalShips(seat) : legalRoads(seat);
        for (int e : options) {
            g.eOwner[e] = seat;
            g.eType[e] = kind;
            path.add(e);
            int[] r = dfs(seat, kind, depth - 1, path, spotFilter);
            path.remove(path.size() - 1);
            g.eOwner[e] = -1;
            g.eType[e] = 0;
            if (r != null) return r;
        }
        return null;
    }

    public List<Integer> robberHexes(int seat) { return g.robberHexes(seat); }

    public List<Integer> pirateHexes() { return g.pirateHexes(); }

    public List<Integer> victims(int hex, int seat) { return g.victims(hex, seat); }

    /** Robber hexes where seat would rob an opponent who holds cards, and that touch nothing of seat's. */
    public List<Integer> robberTargets(int seat) {
        List<Integer> out = new ArrayList<>();
        for (int h : g.robberHexes(seat)) {
            boolean mine = false;
            for (int v : b.hex(h).v) mine |= g.vOwner[v] == seat;
            if (mine) continue;
            for (int o : g.victims(h, seat)) if (g.players[o].hand.total() > 0) { out.add(h); break; }
        }
        return out;
    }

    /** A robber move onto the first target, stealing from an opponent with cards. */
    public Map<String, Object> robberMove(int seat, List<Integer> hexes) {
        for (int h : hexes)
            for (int o : g.victims(h, seat))
                if (g.players[o].hand.total() > 0) return Map.of("type", "robber", "hex", h, "victim", o);
        int h = hexes.get(0);
        List<Integer> vs = g.victims(h, seat);
        return vs.isEmpty() ? Map.of("type", "robber", "hex", h) : Map.of("type", "robber", "hex", h, "victim", vs.get(0));
    }

    public List<Integer> movableShips(int seat) {
        List<Integer> out = new ArrayList<>();
        for (int e = 0; e < g.eOwner.length; e++) if (g.shipMovable(seat, e)) out.add(e);
        return out;
    }

    public List<Integer> shipTargets(int seat, int e) { return g.shipTargets(seat, e); }

    public List<Integer> legalBridges(int seat) {
        List<Integer> out = new ArrayList<>();
        for (int e : b.bridgeSites) if (g.bridgeOk(seat, e)) out.add(e);
        return out;
    }

    public boolean freeSpot(int v) { return g.freeSpot(v); }

    /** Opening-placement spots, best first. */
    public List<Integer> setupSpots(int seat) {
        List<Integer> out = new ArrayList<>();
        for (Board.Vertex v : b.vertices) if (g.setupSpot(v.id)) out.add(v.id);
        out.sort(Comparator.comparingInt((Integer v) -> -vertexValue(seat, v)));
        return out;
    }

    /** Free edges at the settlement just placed during the opening. */
    public List<Integer> setupEdges() {
        List<Integer> out = new ArrayList<>();
        if (g.setupVertex < 0) return out;
        for (int e : b.vertex(g.setupVertex).edges) if (g.eOwner[e] == -1 && (b.edgeLand(e) || (g.sea && b.edgeSea(e)))) out.add(e);
        return out;
    }

    /**
     * A simple chain of free land edges starting at vertex `from` that never passes another
     * player's building, or null if none of that length exists.
     */
    public List<Integer> chain(int seat, int from, int len) { return chain(seat, from, len, false); }

    /** As above; with emptyOnly, every vertex after the first must be free of buildings and knights. */
    public List<Integer> chain(int seat, int from, int len, boolean emptyOnly) {
        List<Integer> path = new ArrayList<>();
        Set<Integer> seen = new HashSet<>(List.of(from));
        return chainDfs(seat, from, len, path, seen, emptyOnly) ? path : null;
    }

    /** The vertices along a chain of edges that starts at `from`. */
    public List<Integer> chainVertices(int from, List<Integer> chain) {
        List<Integer> out = new ArrayList<>(List.of(from));
        int v = from;
        for (int e : chain) { v = b.edge(e).other(v); out.add(v); }
        return out;
    }

    private boolean chainDfs(int seat, int v, int left, List<Integer> path, Set<Integer> seen, boolean emptyOnly) {
        if (left == 0) return true;
        for (int e : b.vertex(v).edges) {
            if (g.eOwner[e] != -1 || !b.edgeLand(e) || b.bridgeSites.contains(e)) continue;
            int w = b.edge(e).other(v);
            if (seen.contains(w) || (g.vOwner[w] != -1 && g.vOwner[w] != seat)) continue;
            if (emptyOnly && (g.vOwner[w] != -1 || g.kOwner[w] != -1 || !b.vertexLand(w))) continue;
            seen.add(w);
            path.add(e);
            if (chainDfs(seat, w, left - 1, path, seen, emptyOnly)) return true;
            path.remove(path.size() - 1);
            seen.remove(w);
        }
        return false;
    }

    public void removeEdge(int e) {
        g.eOwner[e] = -1;
        g.eType[e] = 0;
        refresh();
    }

    public List<Integer> plainCities(int seat) { return g.plainCities(seat); }

    public List<Integer> merchantHexes(int seat) {
        List<Integer> out = new ArrayList<>();
        for (Board.Hex h : b.hexes) if (g.merchantOk(seat, h.id)) out.add(h.id);
        return out;
    }

    /** Knights of seat that are active and did not wake up this turn, so they can act. */
    public List<Integer> readyKnights(int seat) {
        List<Integer> out = new ArrayList<>();
        for (int v = 0; v < g.kOwner.length; v++) if (g.kOwner[v] == seat && g.knightReady(v)) out.add(v);
        return out;
    }

    public List<Integer> knights(int seat) {
        List<Integer> out = new ArrayList<>();
        for (int v = 0; v < g.kOwner.length; v++) if (g.kOwner[v] == seat) out.add(v);
        return out;
    }

    public List<Integer> caravanOptions() { return g.caravanOptions(); }

    public List<Integer> castleEdges() { return g.castleEdges(); }

    public List<Integer> pathKnightSpots(boolean castle) { return g.pathKnightSpots(castle); }

    public List<Integer> harborVertices() {
        List<Integer> out = new ArrayList<>();
        for (Board.Vertex v : b.vertices) if (v.harbor >= 0) out.add(v.id);
        return out;
    }

    public int harborType(int v) { return b.vertex(v).harbor < 0 ? -2 : b.harbors.get(b.vertex(v).harbor).type(); }

    /**
     * Edges of the given kind to build, in order, after which goal holds (tested with the edges
     * placed). Empty when it already holds; null when no such path within maxEdges.
     */
    public List<Integer> pathUntil(int seat, int kind, int maxEdges, java.util.function.Predicate<Stage> goal) {
        if (goal.test(this)) return new ArrayList<>();
        for (int depth = 1; depth <= maxEdges; depth++) {
            List<Integer> path = new ArrayList<>();
            if (until(seat, kind, depth, path, goal)) return path;
        }
        return null;
    }

    private boolean until(int seat, int kind, int depth, List<Integer> path, java.util.function.Predicate<Stage> goal) {
        if (depth == 0) return goal.test(this);
        for (int e : kind == Game.SHIP ? legalShips(seat) : legalRoads(seat)) {
            g.eOwner[e] = seat;
            g.eType[e] = kind;
            path.add(e);
            boolean ok = until(seat, kind, depth - 1, path, goal);
            g.eOwner[e] = -1;
            g.eType[e] = 0;
            if (ok) return true;
            path.remove(path.size() - 1);
        }
        return false;
    }

    /** Builds each edge of the path for free. */
    public void place(int seat, int kind, List<Integer> edges) { for (int e : edges) edge(seat, e, kind); }

    public int vp(int seat) { return g.totalVP(seat); }

    public int publicVP(int seat) { return g.publicVP(seat); }

    /** Players' production for a dice sum (ignoring the robber's blocked hex, as the game does). */
    public int[] production(int sum) {
        int[] got = new int[g.n];
        for (Board.Hex h : b.hexes) {
            if (h.number != sum || h.id == g.robber || g.conquered[h.id]) continue;
            if (!Board.producing(h.terrain)) continue;
            for (int v : h.v) if (g.vOwner[v] >= 0) got[g.vOwner[v]] += g.vType[v];
        }
        if (g.s.fishermen)
            for (Board.Fishing f : b.fishing) {
                if (f.number() != sum) continue;
                Board.Edge ed = b.edge(f.edge());
                for (int v : new int[]{ed.a, ed.b}) if (g.vOwner[v] >= 0) got[g.vOwner[v]] += 1;
            }
        return got;
    }

    /** A roll that gives nobody anything if possible, otherwise nothing to seat; never a 7. */
    public int[] quietRoll(int seat) {
        int[] order = {2, 12, 3, 11, 4, 10, 5, 9, 6, 8};
        for (int s : order) if (Arrays.stream(production(s)).sum() == 0) return diceFor(s);
        for (int s : order) if (production(s)[seat] == 0) return diceFor(s);
        return diceFor(2);
    }

    /** A roll that pays seat as much as possible; never a 7. */
    public int[] friendlyRoll(int seat) {
        int best = 8, got = -1;
        for (int s : new int[]{6, 8, 5, 9, 4, 10, 3, 11, 2, 12}) {
            int x = production(s)[seat];
            if (x > got) { got = x; best = s; }
        }
        return diceFor(best);
    }

    public static int[] diceFor(int sum) {
        int red = Math.max(1, Math.min(6, sum - 1 > 6 ? sum - 6 : 1));
        return new int[]{red, sum - red};
    }

    /** Sum of dice that makes the given hex produce. */
    public int[] diceForHex(int hex) { return diceFor(b.hex(hex).number); }
}
