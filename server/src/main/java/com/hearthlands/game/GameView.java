package com.hearthlands.game;

import java.util.*;

/** Serializes a game for one seat: public state, that player's private cards and their legal moves. */
public final class GameView {
    private GameView() {}

    public static Map<String, Object> view(Game g, int seat) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("board", board(g.b));
        m.put("pieces", pieces(g));
        m.put("robber", g.robber);
        m.put("pirate", g.pirate);
        m.put("merchant", g.merchantOwner >= 0 ? Map.of("hex", g.merchantHex, "owner", g.merchantOwner) : null);
        m.put("players", players(g, seat));
        m.put("turn", turn(g));
        m.put("pending", pending(g, seat));
        m.put("offers", offers(g));
        m.put("bank", g.bank.toJson());
        m.put("devDeck", g.devDeck.size());
        if (g.ck) {
            Map<String, Object> ck = new LinkedHashMap<>();
            ck.put("barbarian", g.barbarian);
            ck.put("steps", Game.BARBARIAN_STEPS);
            ck.put("attacks", g.barbarianAttacks);
            ck.put("defenderLeft", g.defenderLeft);
            ck.put("metro", g.metroOwner);
            ck.put("decks", g.progressDecks.stream().map(List::size).toList());
            int cities = 0;
            for (int t : g.vType) if (t == Game.CITY) cities++;
            ck.put("cityStrength", cities);
            m.put("ck", ck);
        }
        m.put("winner", g.winner);
        m.put("log", g.log);
        if (seat >= 0) {
            m.put("me", me(g, seat));
            m.put("legal", legal(g, seat));
        }
        return m;
    }

    /** The board itself: hexes, corners, edges and what is printed on them. Fog stays fog. */
    public static Map<String, Object> board(Board b) {
        List<Object> hexes = new ArrayList<>();
        for (Board.Hex h : b.hexes)
            hexes.add(obj("id", h.id, "x", h.x, "y", h.y, "t", h.terrain, "n", h.number, "home", h.home, "island", h.island));
        List<Object> vs = new ArrayList<>();
        for (Board.Vertex v : b.vertices) vs.add(obj("id", v.id, "x", v.x, "y", v.y));
        List<Object> es = new ArrayList<>();
        for (Board.Edge e : b.edges) es.add(obj("id", e.id, "a", e.a, "b", e.b));
        List<Object> harbors = new ArrayList<>();
        for (Board.Harbor h : b.harbors)
            harbors.add(obj("edge", h.edge(), "type", h.type() < 0 ? "any" : Bag.NAMES[h.type()], "hex", h.hex()));
        List<Object> fishing = new ArrayList<>();
        for (Board.Fishing f : b.fishing) fishing.add(obj("edge", f.edge(), "n", f.number(), "hex", f.hex()));
        return obj("hexes", hexes, "vertices", vs, "edges", es, "harbors", harbors, "fishing", fishing,
                "rivers", b.rivers, "bridgeSites", b.bridgeSites, "center", b.center);
    }

    private static Map<String, Object> pieces(Game g) {
        List<Object> buildings = new ArrayList<>(), edges = new ArrayList<>(), knights = new ArrayList<>();
        for (int v = 0; v < g.vOwner.length; v++) {
            if (g.vOwner[v] >= 0)
                buildings.add(obj("v", v, "o", g.vOwner[v], "t", g.vType[v] == Game.CITY ? "city" : "settlement",
                        "wall", g.vWall[v], "metro", g.vMetro[v] >= 0 ? Game.TRACKS[g.vMetro[v]] : null));
            if (g.kOwner[v] >= 0)
                knights.add(obj("v", v, "o", g.kOwner[v], "level", g.kLevel[v], "active", g.kActive[v], "ready", g.knightReady(v)));
        }
        for (int e = 0; e < g.eOwner.length; e++)
            if (g.eOwner[e] >= 0) edges.add(obj("e", e, "o", g.eOwner[e], "t", edgeName(g.eType[e])));
        Map<String, Object> m = obj("buildings", buildings, "edges", edges, "knights", knights);
        if (g.caravans) {
            List<Integer> camels = new ArrayList<>();
            for (int e = 0; e < g.camel.length; e++) if (g.camel[e]) camels.add(e);
            m.put("camels", camels);
            m.put("caravans", g.caravanList.stream().map(c -> obj("head", c[0], "ended", c[2] == 1)).toList());
            m.put("camelsLeft", g.camelsLeft);
        }
        if (g.ba) {
            Map<String, Object> barb = new LinkedHashMap<>();
            for (int h = 0; h < g.barb.length; h++) if (g.barb[h] > 0) barb.put(String.valueOf(h), g.barb[h]);
            List<Integer> conquered = new ArrayList<>();
            for (int h = 0; h < g.conquered.length; h++) if (g.conquered[h]) conquered.add(h);
            List<Object> pk = new ArrayList<>();
            for (int e = 0; e < g.pk.length; e++) if (g.pk[e] >= 0) pk.add(obj("e", e, "o", g.pk[e], "moved", g.pkMoved[e]));
            m.put("barbarians", barb);
            m.put("conquered", conquered);
            m.put("pathKnights", pk);
            m.put("barbSupply", g.barbSupply);
        }
        return m;
    }

    /** Every edge piece by its own name: the client draws bridges as bridges, even though rules count them as roads. */
    private static String edgeName(int type) {
        return switch (type) {
            case Game.SHIP -> "ship";
            case Game.BRIDGE -> "bridge";
            default -> "road";
        };
    }

    private static List<Object> players(Game g, int seat) {
        List<Object> out = new ArrayList<>();
        for (Player p : g.players) {
            Map<String, Object> m = obj(
                    "seat", p.seat,
                    "vp", g.publicVP(p.seat),
                    "cards", p.hand.total(),
                    "handLimit", g.handLimit(p.seat),
                    "dev", p.dev.size() + p.devNew.size(),
                    "knights", p.knightsPlayed,
                    "roadLen", g.roadLen[p.seat],
                    "longest", g.longestRoad == p.seat,
                    "largest", g.largestArmy == p.seat,
                    "harbormaster", g.harbormaster == p.seat,
                    "boot", g.oldBoot == p.seat,
                    "fish", p.fish.size(),
                    "target", g.target(p.seat),
                    "roads", Game.MAX_ROADS - g.edgeCount(p.seat, Game.ROAD),
                    "ships", Game.MAX_SHIPS - g.edgeCount(p.seat, Game.SHIP),
                    "settlements", Game.MAX_SETTLEMENTS - g.count(p.seat, Game.SETTLEMENT),
                    "cities", Game.MAX_CITIES - g.count(p.seat, Game.CITY));
            if (g.usesGold()) {
                m.put("gold", p.gold);
                if (g.rivers) {
                    m.put("wealthiest", g.wealthiest == p.seat);
                    m.put("poor", g.poor(p.seat));
                    m.put("bridges", Game.MAX_BRIDGES - g.edgeCount(p.seat, Game.BRIDGE));
                }
            }
            if (g.ba) m.put("prisoners", p.prisoners);
            if (g.ck) {
                m.put("impr", p.impr);
                m.put("progress", p.progress.size());
                m.put("defender", p.defenderVP);
                m.put("strength", knightStrength(g, p.seat));
                m.put("walls", g.walls(p.seat));
            }
            if (g.winner >= 0) m.put("totalVP", g.totalVP(p.seat));
            out.add(m);
        }
        return out;
    }

    private static int knightStrength(Game g, int p) {
        int s = 0;
        for (int v = 0; v < g.kOwner.length; v++) if (g.kOwner[v] == p && g.kActive[v]) s += g.kLevel[v];
        return s;
    }

    private static Map<String, Object> turn(Game g) {
        Map<String, Object> m = obj(
                "phase", g.phase,
                "current", g.current,
                "turnNo", g.turnNo,
                "dice", g.dice,
                "eventDie", g.eventDie,
                "event", g.lastEvent,
                "devPlayed", g.devPlayed,
                "freeRoads", g.freeRoads,
                "shipMoved", g.shipMoved,
                "crane", g.crane,
                "fleet", g.fleetRes >= 0 ? Bag.NAMES[g.fleetRes] : null,
                "goldBuys", g.goldBuys);
        if (g.phase.equals("setup")) {
            m.put("setupStep", g.setupStep);
            m.put("setupKind", g.setupCity() && g.setupIdx >= g.n ? "city" : "settlement");
            m.put("setupRound", g.setupIdx >= g.n ? 2 : 1);
        }
        if (g.phase.equals("specialBuild") && !g.sbQueue.isEmpty()) m.put("sbCurrent", g.sbQueue.get(0));
        if (g.phase.equals("caravan")) {
            Map<String, Object> bids = new LinkedHashMap<>();
            g.bids.forEach((k, v) -> bids.put(String.valueOf(k), v));
            m.put("bids", bids);
        }
        return m;
    }

    private static List<Object> pending(Game g, int seat) {
        int active = g.activeGroup();
        List<Object> out = new ArrayList<>();
        for (Game.Task t : g.pending) {
            Map<String, Object> m = obj("type", t.type, "player", t.player);
            m.putAll(t.data);
            // After the task's own data: a knight waiting to be placed has an "active" of its own.
            m.put("active", t.group == active);
            if (t.type.equals("give")) m.put("count", g.giveCount(t));
            // What a task reveals (an opponent's hand or progress cards) goes only to the chooser.
            if (t.player == seat && t.type.equals("take")) m.put("hand", g.players[t.num("from")].hand.toJson());
            if (t.player == seat && t.type.equals("takeProgress")) m.put("cards", g.players[t.num("from")].progress);
            out.add(m);
        }
        return out;
    }

    private static List<Object> offers(Game g) {
        List<Object> out = new ArrayList<>();
        for (Game.Offer o : g.offers) {
            Map<String, Object> resp = new LinkedHashMap<>();
            o.responses.forEach((k, v) -> resp.put(String.valueOf(k), v));
            out.add(obj("id", o.id, "from", o.from, "to", o.to, "give", o.give.toJson(), "get", o.get.toJson(),
                    "responses", resp, "replyTo", o.replyTo, "ok", g.players[o.from].hand.has(o.give), "expired", o.expired));
        }
        return out;
    }

    private static Map<String, Object> me(Game g, int seat) {
        Player p = g.players[seat];
        int[] rates = new int[Bag.SIZE];
        for (int t = 0; t < Bag.SIZE; t++) rates[t] = g.rate(seat, t);
        return obj("seat", seat, "hand", p.hand.toJson(), "dev", p.dev, "devNew", p.devNew, "progress", p.progress,
                "fish", p.fish, "vp", g.totalVP(seat), "rates", rates, "notes", g.notesFor(seat));
    }

    private static Map<String, Object> legal(Game g, int seat) {
        Map<String, Object> m = new LinkedHashMap<>();
        Board b = g.b;
        if (g.phase.equals("setup") && seat == g.current && g.pending.isEmpty()) {
            if (g.setupStep.equals("settlement")) {
                m.put("setupVertices", filter(b.vertices.size(), g::setupSpot));
            } else {
                List<Integer> roads = new ArrayList<>(), ships = new ArrayList<>();
                for (int e : b.vertex(g.setupVertex).edges) {
                    if (g.eOwner[e] != -1) continue;
                    if (b.edgeLand(e)) roads.add(e);
                    if (g.sea && b.edgeSea(e) && !b.edgeTouchesHex(e, g.pirate)) ships.add(e);
                }
                m.put("roads", roads);
                m.put("ships", ships);
            }
        }
        Game.Task t = g.activeTask(seat, null);
        if (t != null && g.taskSpots(t) != null) {
            m.put("taskSpots", g.taskSpots(t));
            m.put("taskSkip", Game.canSkip(t.type));
        }
        if (t != null) {
            switch (t.type) {
                case "caravanPlace" -> m.put("taskEdges", g.caravanOptions());
                case "placePathKnight" -> m.put("taskEdges", g.pathKnightSpots(t.flag("castle")));
                case "captureBarbarian" -> m.put("taskHexes", filter(g.barb.length, h -> g.barb[h] > 0));
                case "moveBarbarian" -> {
                    m.put("barbFrom", g.barbarianSources());
                    m.put("barbTo", g.barbarianTargets());
                }
                case "steal" -> m.put("stealTargets", g.stealTargets(seat));
                default -> { }
            }
        }
        if (t != null && t.type.equals("robber")) {
            List<Integer> hexes = new ArrayList<>();
            if (t.flag("robber")) hexes.addAll(g.robberHexes(seat));
            if (t.flag("pirate")) hexes.addAll(g.pirateHexes());
            Map<String, Object> victims = new LinkedHashMap<>();
            for (int h : hexes) victims.put(String.valueOf(h), g.victims(h, seat));
            m.put("robberHexes", hexes);
            m.put("victims", victims);
        }
        if (g.canBuild(seat)) {
            m.put("roads", filter(b.edges.size(), e -> g.roadOk(seat, e)));
            if (g.rivers) m.put("bridges", filter(b.edges.size(), e -> g.bridgeOk(seat, e)));
            if (g.sea) m.put("ships", filter(b.edges.size(), e -> g.shipOk(seat, e)));
            m.put("settlements", filter(b.vertices.size(), v -> g.settlementOk(seat, v)));
            m.put("cities", filter(b.vertices.size(), v -> g.vOwner[v] == seat && g.vType[v] == Game.SETTLEMENT));
            if (g.ck) {
                m.put("walls", filter(b.vertices.size(), v -> g.vOwner[v] == seat && g.vType[v] == Game.CITY && !g.vWall[v]));
                m.put("knights", filter(b.vertices.size(), v -> g.knightSpot(seat, v)));
                m.put("activate", filter(b.vertices.size(), v -> g.kOwner[v] == seat && !g.kActive[v]));
                m.put("promote", filter(b.vertices.size(), v -> g.canPromote(seat, v)));
            }
        }
        if (g.ck && !g.players[seat].progress.isEmpty()) {
            // Cards that would do nothing now, with the reason, so the client can grey them out.
            Map<String, Object> blocked = new LinkedHashMap<>();
            for (String c : new LinkedHashSet<>(g.players[seat].progress)) {
                String why = g.progressBlock(seat, c);
                if (why != null) blocked.put(c, why);
            }
            m.put("progressBlocked", blocked);
        }
        if (g.mainTurn(seat) && g.ba) {
            Map<String, Object> moves = new LinkedHashMap<>();
            for (int e = 0; e < g.pk.length; e++) {
                if (g.pk[e] != seat || g.pkMoved[e]) continue;
                Map<String, Object> d = new LinkedHashMap<>();
                g.pathKnightMoves(e).forEach((k, v) -> d.put(String.valueOf(k), v));
                moves.put(String.valueOf(e), d);
            }
            m.put("pathKnightMoves", moves);
        }
        if (g.mainTurn(seat)) {
            if (g.sea && !g.shipMoved) {
                Map<String, Object> ships = new LinkedHashMap<>();
                for (int e = 0; e < b.edges.size(); e++)
                    if (g.shipMovable(seat, e)) ships.put(String.valueOf(e), g.shipTargets(seat, e));
                m.put("shipMoves", ships);
            }
            if (g.ck) {
                Map<String, Object> km = new LinkedHashMap<>();
                List<Integer> chase = new ArrayList<>();
                for (int v = 0; v < g.kOwner.length; v++) {
                    if (g.kOwner[v] != seat || !g.knightReady(v)) continue;
                    Game.KnightMoves mv = g.knightMoves(seat, v);
                    km.put(String.valueOf(v), obj("move", mv.move(), "displace", mv.displace()));
                    if (g.barbarianAttacks > 0 && g.robber >= 0 && b.vertex(v).hexes.contains(g.robber)) chase.add(v);
                }
                m.put("knightMoves", km);
                m.put("chase", chase);
                m.put("inventorHexes", filter(b.hexes.size(), g::inventorOk));
                m.put("merchantHexes", filter(b.hexes.size(), h -> g.merchantOk(seat, h)));
                m.put("openRoads", filter(b.edges.size(), g::openRoad));
                m.put("intrigue", filter(b.vertices.size(), v -> g.kOwner[v] >= 0 && g.kOwner[v] != seat && g.touchesOwnRoad(seat, v)));
                m.put("deserter", filter(b.vertices.size(), v -> g.kOwner[v] >= 0 && g.kOwner[v] != seat));
            }
        }
        return m;
    }

    private static List<Integer> filter(int size, java.util.function.IntPredicate f) {
        List<Integer> out = new ArrayList<>();
        for (int i = 0; i < size; i++) if (f.test(i)) out.add(i);
        return out;
    }

    static Map<String, Object> obj(Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        return m;
    }
}
