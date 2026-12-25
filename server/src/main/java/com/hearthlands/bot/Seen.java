package com.hearthlands.bot;

import com.hearthlands.game.Bag;
import com.hearthlands.game.Board;

import java.util.*;

/**
 * The table as one seat sees it. It is read from the very data that seat's page would be sent (see
 * GameView), never from the game itself, so a bot cannot know more than a player sitting there: no
 * other hands, no hidden cards, no tiles under the fog.
 */
final class Seen {
    static final int KINDS = Bag.SIZE;

    static final class Who {
        int vp, cards, limit, dev, knights, roadLen, target, roads, ships, settlements, cities, gold, bridges, prisoners, progress, strength, walls;
        boolean longest, largest, boot;
        int[] impr = new int[3];
    }

    static final class Deal {
        int id, from, to;
        int[] give, get;
        boolean expired, ok;
        Map<Integer, Boolean> answers = new HashMap<>();
    }

    final Shape shape;
    final int seat, n;
    final String[] terrain;
    final int[] number, island;
    final boolean[] home;
    /** Harbour on each corner: -2 none, -1 any three for one, else the card traded two for one. */
    final int[] harbor;
    /** Pips of the fishing ground on each corner. */
    final int[] fishing;
    final Set<Integer> bridgeSites = new HashSet<>(), riverHexes = new HashSet<>();
    final int center;

    final int[] vOwner, kOwner, kLevel, eOwner;
    final boolean[] city, metro, wall, kActive;
    final boolean[] ship;
    final int robber, pirate, merchantOwner;

    // Traders & Barbarians.
    final boolean[] camel;
    final List<int[]> caravans = new ArrayList<>();
    final int[] barb, pathKnight;
    final boolean[] conquered;

    final Who[] players;
    final Who me;
    final int[] hand, rates, bank;
    final List<String> dev, progress;
    final List<Integer> fish = new ArrayList<>();
    final int points, devDeck;

    final String phase;
    final int current, turnNo, freeRoads, goldBuys, sbCurrent;
    final boolean devPlayed, shipMoved, crane, eventCards;
    final String setupStep, setupKind;
    final int setupRound;

    /** Cities &amp; Knights: steps taken by the barbarians, of how many, and the attacks so far. */
    final boolean ck;
    final int barbarian, barbarianSteps, attacks;
    final int[] metroOwner = {-1, -1, -1}, decks = new int[3];

    final List<Deal> offers = new ArrayList<>();
    /** My open choice, or null; whether anyone has one. */
    final Map<?, ?> task;
    final boolean waiting;
    final Map<?, ?> legal;

    Seen(Map<String, Object> view, Shape known) {
        Map<?, ?> board = map(view, "board"), pieces = map(view, "pieces"), turn = map(view, "turn"), mine = map(view, "me");
        List<?> hx = list(board, "hexes");
        shape = known != null ? known : new Shape(hx, list(board, "vertices"), list(board, "edges"));
        seat = num(mine, "seat");
        int hs = shape.hexes, vs = shape.corners, es = shape.edges;
        terrain = new String[hs];
        number = new int[hs];
        island = new int[hs];
        home = new boolean[hs];
        for (int h = 0; h < hs; h++) {
            Map<?, ?> m = (Map<?, ?>) hx.get(h);
            terrain[h] = (String) m.get("t");
            number[h] = num(m, "n");
            island[h] = num(m, "island");
            home[h] = yes(m, "home");
        }
        center = num(board, "center");
        harbor = filled(vs, -2);
        for (Object o : list(board, "harbors")) {
            int e = num(o, "edge");
            String type = (String) ((Map<?, ?>) o).get("type");
            harbor[shape.a[e]] = harbor[shape.b[e]] = type.equals("any") ? -1 : Bag.index(type);
        }
        fishing = new int[vs];
        for (Object o : list(board, "fishing")) {
            int e = num(o, "edge");
            fishing[shape.a[e]] = fishing[shape.b[e]] = pips(num(o, "n"));
        }
        for (Object o : list(board, "bridgeSites")) bridgeSites.add(((Number) o).intValue());
        for (Object r : list(board, "rivers")) for (Object h : (List<?>) r) riverHexes.add(((Number) h).intValue());

        vOwner = filled(vs, -1);
        city = new boolean[vs];
        metro = new boolean[vs];
        wall = new boolean[vs];
        for (Object o : list(pieces, "buildings")) {
            int v = num(o, "v");
            vOwner[v] = num(o, "o");
            city[v] = "city".equals(((Map<?, ?>) o).get("t"));
            wall[v] = yes(o, "wall");
            metro[v] = ((Map<?, ?>) o).get("metro") != null;
        }
        kOwner = filled(vs, -1);
        kLevel = new int[vs];
        kActive = new boolean[vs];
        for (Object o : list(pieces, "knights")) {
            int v = num(o, "v");
            kOwner[v] = num(o, "o");
            kLevel[v] = num(o, "level");
            kActive[v] = yes(o, "active");
        }
        eOwner = filled(es, -1);
        ship = new boolean[es];
        for (Object o : list(pieces, "edges")) {
            int e = num(o, "e");
            eOwner[e] = num(o, "o");
            ship[e] = "ship".equals(((Map<?, ?>) o).get("t"));
        }
        camel = new boolean[es];
        for (Object o : list(pieces, "camels")) camel[((Number) o).intValue()] = true;
        for (Object o : list(pieces, "caravans")) caravans.add(new int[]{num(o, "head"), yes(o, "ended") ? 1 : 0});
        barb = new int[hs];
        conquered = new boolean[hs];
        pathKnight = filled(es, -1);
        if (pieces.get("barbarians") instanceof Map<?, ?> m) m.forEach((k, c) -> barb[Integer.parseInt((String) k)] = ((Number) c).intValue());
        for (Object o : list(pieces, "conquered")) conquered[((Number) o).intValue()] = true;
        for (Object o : list(pieces, "pathKnights")) pathKnight[num(o, "e")] = num(o, "o");
        robber = num(view, "robber");
        pirate = num(view, "pirate");
        merchantOwner = view.get("merchant") == null ? -1 : num(view.get("merchant"), "owner");

        List<?> ps = list(view, "players");
        n = ps.size();
        players = new Who[n];
        for (int i = 0; i < n; i++) players[i] = who((Map<?, ?>) ps.get(i));
        me = players[seat];
        hand = cards(mine.get("hand"));
        rates = ints(mine.get("rates"));
        bank = cards(view.get("bank"));
        dev = strings(mine.get("dev"));
        progress = strings(mine.get("progress"));
        for (Object f : list(mine, "fish")) fish.add(((Number) f).intValue());
        points = num(mine, "vp");
        devDeck = num(view, "devDeck");

        phase = (String) turn.get("phase");
        current = num(turn, "current");
        turnNo = num(turn, "turnNo");
        freeRoads = num(turn, "freeRoads");
        goldBuys = num(turn, "goldBuys");
        sbCurrent = num(turn, "sbCurrent");
        devPlayed = yes(turn, "devPlayed");
        shipMoved = yes(turn, "shipMoved");
        crane = yes(turn, "crane");
        eventCards = turn.get("event") != null;
        setupStep = (String) turn.get("setupStep");
        setupKind = (String) turn.get("setupKind");
        setupRound = num(turn, "setupRound");

        ck = view.get("ck") instanceof Map<?, ?>;
        if (ck) {
            Map<?, ?> m = map(view, "ck");
            barbarian = num(m, "barbarian");
            barbarianSteps = num(m, "steps");
            attacks = num(m, "attacks");
            System.arraycopy(ints(m.get("metro")), 0, metroOwner, 0, 3);
            System.arraycopy(ints(m.get("decks")), 0, decks, 0, 3);
        } else barbarian = barbarianSteps = attacks = 0;

        for (Object o : list(view, "offers")) offers.add(deal((Map<?, ?>) o));
        Map<?, ?> open = null;
        for (Object o : list(view, "pending")) if (yes(o, "active") && num(o, "player") == seat && open == null) open = (Map<?, ?>) o;
        task = open;
        waiting = !list(view, "pending").isEmpty();
        legal = map(view, "legal");
    }

    private static Who who(Map<?, ?> m) {
        Who w = new Who();
        w.vp = num(m, "vp");
        w.cards = num(m, "cards");
        w.limit = num(m, "handLimit");
        w.dev = num(m, "dev");
        w.knights = num(m, "knights");
        w.roadLen = num(m, "roadLen");
        w.target = num(m, "target");
        w.roads = num(m, "roads");
        w.ships = num(m, "ships");
        w.settlements = num(m, "settlements");
        w.cities = num(m, "cities");
        w.gold = Math.max(0, num(m, "gold"));
        w.bridges = num(m, "bridges");
        w.prisoners = Math.max(0, num(m, "prisoners"));
        w.progress = Math.max(0, num(m, "progress"));
        w.strength = Math.max(0, num(m, "strength"));
        w.walls = Math.max(0, num(m, "walls"));
        w.longest = yes(m, "longest");
        w.largest = yes(m, "largest");
        w.boot = yes(m, "boot");
        if (m.get("impr") != null) w.impr = ints(m.get("impr"));
        return w;
    }

    private static Deal deal(Map<?, ?> m) {
        Deal d = new Deal();
        d.id = num(m, "id");
        d.from = num(m, "from");
        d.to = num(m, "to");
        d.give = cards(m.get("give"));
        d.get = cards(m.get("get"));
        d.expired = yes(m, "expired");
        d.ok = yes(m, "ok");
        map(m, "responses").forEach((k, v) -> d.answers.put(Integer.parseInt((String) k), (Boolean) v));
        return d;
    }

    // ---------------------------------------------------------------- what the board says

    /** Ways to roll a number with two dice, 0 for none. */
    static int pips(int number) { return number < 2 || number > 12 || number == 7 ? 0 : 6 - Math.abs(7 - number); }

    /** Pips of a hex that pays out now. */
    int pipsAt(int h) { return conquered[h] ? 0 : pips(number[h]); }

    boolean land(int h) { return !terrain[h].equals("sea") && !terrain[h].equals("fog"); }

    boolean landCorner(int v) {
        for (int h : shape.vHex[v]) if (land(h)) return true;
        return false;
    }

    boolean landEdge(int e) {
        for (int h : shape.eHex[e]) if (land(h)) return true;
        return false;
    }

    boolean seaEdge(int e) {
        if (shape.eHex[e].length < 2) return true;
        for (int h : shape.eHex[e]) if (terrain[h].equals("sea")) return true;
        return false;
    }

    boolean touches(int e, int hex) {
        for (int h : shape.eHex[e]) if (h == hex) return true;
        return false;
    }

    boolean onRiver(int[] hexes) {
        for (int h : hexes) if (riverHexes.contains(h)) return true;
        return false;
    }

    /** A free corner on land, far enough from every building. */
    boolean freeCorner(int v) {
        if (!landCorner(v) || vOwner[v] != -1 || kOwner[v] != -1) return false;
        for (int h : shape.vHex[v]) if (conquered[h]) return false;
        for (int e : shape.vEdge[v]) if (vOwner[shape.other(e, v)] != -1) return false;
        return true;
    }

    int camelsAt(int v) {
        int c = 0;
        for (int e : shape.vEdge[v]) if (camel[e]) c++;
        return c;
    }

    /** Buildings of a player on a hex, a city counting twice. */
    int stake(int player, int hex) {
        int s = 0;
        for (int v : shape.hexV[hex]) if (vOwner[v] == player) s += city[v] ? 2 : 1;
        return s;
    }

    static int resource(String terrain) { return Board.resource(terrain); }

    static int commodity(String terrain) { return Board.commodity(terrain); }

    boolean myTurn() { return phase.equals("specialBuild") ? sbCurrent == seat : current == seat; }

    // ---------------------------------------------------------------- reading

    List<Integer> spots(String key) {
        List<Integer> out = new ArrayList<>();
        for (Object o : list(legal, key)) out.add(((Number) o).intValue());
        return out;
    }

    static Map<?, ?> map(Object m, String k) { return ((Map<?, ?>) m).get(k) instanceof Map<?, ?> x ? x : Map.of(); }

    static List<?> list(Object m, String k) { return ((Map<?, ?>) m).get(k) instanceof List<?> x ? x : List.of(); }

    /** A number, or -1 when there is none. */
    static int num(Object m, String k) { return ((Map<?, ?>) m).get(k) instanceof Number x ? x.intValue() : -1; }

    static double real(Object m, String k) { return ((Number) ((Map<?, ?>) m).get(k)).doubleValue(); }

    static boolean yes(Object m, String k) { return Boolean.TRUE.equals(((Map<?, ?>) m).get(k)); }

    static int[] ints(Object o) {
        return o instanceof int[] a ? a.clone() : ((List<?>) o).stream().mapToInt(x -> ((Number) x).intValue()).toArray();
    }

    private static List<String> strings(Object o) {
        List<String> out = new ArrayList<>();
        if (o instanceof List<?> l) for (Object x : l) out.add((String) x);
        return out;
    }

    /** Cards by kind from their names. */
    static int[] cards(Object o) {
        int[] c = new int[KINDS];
        if (o instanceof Map<?, ?> m) m.forEach((k, v) -> c[Bag.index((String) k)] = ((Number) v).intValue());
        return c;
    }

    private static int[] filled(int len, int v) {
        int[] a = new int[len];
        Arrays.fill(a, v);
        return a;
    }
}
