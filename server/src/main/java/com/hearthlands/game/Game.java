package com.hearthlands.game;

import java.util.*;

/**
 * Authoritative rules engine. Every player input goes through {@link #act(int, Map)},
 * which validates it and mutates state or throws {@link GameException}.
 * Covers the base game, the 5–6 player extension, Seafarers, Cities &amp; Knights and
 * a set of Traders &amp; Barbarians variants (Fishermen, Harbormaster, Friendly Robber, Event Cards).
 */
public class Game {
    public static final int TRADE = 0, POLITICS = 1, SCIENCE = 2;
    public static final String[] TRACKS = {"trade", "politics", "science"};
    public static final int[] TRACK_COMMODITY = {Bag.CLOTH, Bag.COIN, Bag.PAPER};
    static final String[] EVENT_FACES = {"ship", "ship", "ship", "trade", "politics", "science"};
    static final String[] EVENTS = {"plentiful", "epidemic", "goodNeighbors", "tournament", "tradeAdvantage", "calmSea", "neighborly", "conflict"};
    static final int MAX_ROADS = 15, MAX_SHIPS = 15, MAX_SETTLEMENTS = 5, MAX_CITIES = 4, MAX_WALLS = 3, BARBARIAN_STEPS = 7;
    static final int ROAD = 1, SHIP = 2, BRIDGE = 3, SETTLEMENT = 1, CITY = 2;
    static final int MAX_BRIDGES = 3, CAMELS = 22, BARBARIANS = 30, PATH_KNIGHTS = 6;
    static final Map<String, Integer> PROGRESS_TRACK = new HashMap<>();
    static final Map<String, Integer> PROGRESS_COUNT = new LinkedHashMap<>();

    static {
        progress(SCIENCE, "alchemist", 2, "inventor", 2, "crane", 2, "engineer", 1, "irrigation", 2, "medicine", 2,
                "mining", 2, "printer", 1, "roadBuilding", 2, "smith", 2);
        progress(TRADE, "commercialHarbor", 2, "masterMerchant", 2, "merchant", 6, "merchantFleet", 2,
                "resourceMonopoly", 4, "tradeMonopoly", 2);
        progress(POLITICS, "bishop", 2, "constitution", 1, "deserter", 2, "diplomat", 2, "intrigue", 2, "saboteur", 2,
                "spy", 3, "warlord", 2, "wedding", 2);
    }

    private static void progress(int track, Object... kv) {
        for (int i = 0; i < kv.length; i += 2) {
            PROGRESS_TRACK.put((String) kv[i], track);
            PROGRESS_COUNT.put((String) kv[i], (Integer) kv[i + 1]);
        }
    }

    public static final class Task {
        public final String type;
        public final int player, group;
        public final Map<String, Object> data = new LinkedHashMap<>();

        Task(String type, int player, int group) {
            this.type = type;
            this.player = player;
            this.group = group;
        }

        int num(String k) { return ((Number) data.get(k)).intValue(); }
        boolean flag(String k) { return Boolean.TRUE.equals(data.get(k)); }
    }

    /**
     * A trade proposal. to = -1 means everyone (only the active player may ask everyone). expired: its
     * time ran out with someone having accepted; answers are closed, the offerer may still confirm.
     */
    public static final class Offer {
        public final int id, from, to, replyTo;
        public final Bag give, get;
        public final Map<Integer, Boolean> responses = new LinkedHashMap<>();
        public boolean expired;

        Offer(int id, int from, int to, Bag give, Bag get, int replyTo) {
            this.id = id;
            this.from = from;
            this.to = to;
            this.give = give;
            this.get = get;
            this.replyTo = replyTo;
        }
    }

    public final Settings s;
    public final int n;
    /** Players who left the table (the host removed them): their turns and choices are made for them. */
    public final boolean[] out;
    public final boolean ck, sea;
    /** Seafarers scenario, or null without Seafarers. */
    public final MapGen.Scenario scen;
    /** Traders & Barbarians scenario: none, rivers, caravans, barbarianAttack. */
    public final String tb;
    public final boolean rivers, caravans, ba;

    // Traders & Barbarians state.
    public int wealthiest = -1, goldBuys;
    public final boolean[] camel;
    /** Caravans: {head vertex, camels placed, ended 0/1}. */
    public final List<int[]> caravanList = new ArrayList<>();
    public int camelsLeft = CAMELS;
    private boolean builtHome;
    public final Map<Integer, Integer> bids = new LinkedHashMap<>();
    public final int[] barb, pk;
    public final boolean[] conquered, pkMoved;
    public int barbSupply = BARBARIANS;
    public final Random rng;
    public final Board b;
    public final Player[] players;

    // Pieces on the board, indexed by vertex / edge id.
    public final int[] vOwner, vType, vMetro;
    public final boolean[] vWall;
    public final int[] kOwner, kLevel, kActivated, kPromoted;
    public final boolean[] kActive;
    public final int[] eOwner, eType, eBuilt;
    public int robber = -1, pirate = -1, merchantHex = -1, merchantOwner = -1;

    public final Bag bank = new Bag();
    public final List<String> devDeck = new ArrayList<>();
    public final List<List<String>> progressDecks = List.of(new ArrayList<>(), new ArrayList<>(), new ArrayList<>());
    public final int[] metroOwner = {-1, -1, -1};
    public int barbarian, barbarianAttacks, defenderLeft = 6;
    public int largestArmy = -1, longestRoad = -1, harbormaster = -1;
    public int[] roadLen;
    public final List<Integer> fishDeck = new ArrayList<>(), fishDiscard = new ArrayList<>();
    public int oldBoot = -1;
    public final List<int[]> eventDeck = new ArrayList<>();
    public String lastEvent;

    // Turn state.
    public String phase = "setup";
    public int current, turnNo, setupIdx, setupVertex = -1, freeRoads, fleetRes = -1, winner = -1;
    public String setupStep = "settlement", eventDie;
    public int[] dice;
    public boolean devPlayed, shipMoved, crane;
    public final List<Integer> setupOrder = new ArrayList<>(), sbQueue = new ArrayList<>();
    public final List<Task> pending = new ArrayList<>();
    int groupSeq;
    public final List<Offer> offers = new ArrayList<>();
    private int offerSeq;
    public final List<Map<String, Object>> log = new ArrayList<>();
    private int logSeq;

    /**
     * News only some players may know: the card a player drew, what a thief took and from whom. The log
     * tells everyone that it happened; a note tells the players involved what it was. GameView sends
     * each seat its own notes and nobody else's.
     */
    public record Note(int id, List<Integer> to, Map<String, Object> data) {}
    public final List<Note> notes = new ArrayList<>();
    private int noteSeq;

    /**
     * Tutorials only: dice, event-die faces and barbarian landing rolls to use next, in order.
     * Real games never fill these, so they stay driven by the seeded random generator.
     */
    public final Deque<int[]> rigDice = new ArrayDeque<>();
    public final Deque<String> rigEvent = new ArrayDeque<>();
    public final Deque<Integer> rigLanding = new ArrayDeque<>();

    public Game(Settings settings, int players, long seed) {
        this.s = settings;
        this.n = players;
        this.out = new boolean[players];
        this.ck = settings.citiesKnights;
        this.sea = settings.seafarers;
        this.scen = sea ? MapGen.scenario(settings.scenario) : null;
        this.tb = settings.tb();
        this.rivers = tb.equals("rivers");
        this.caravans = tb.equals("caravans");
        this.ba = tb.equals("barbarianAttack");
        this.rng = new Random(seed);
        this.b = MapGen.generate(settings, players, rng);
        this.players = new Player[players];
        for (int i = 0; i < players; i++) this.players[i] = new Player(i);
        int nv = b.vertices.size(), ne = b.edges.size();
        vOwner = filled(nv, -1);
        vType = new int[nv];
        vMetro = filled(nv, -1);
        vWall = new boolean[nv];
        kOwner = filled(nv, -1);
        kLevel = new int[nv];
        kActivated = filled(nv, -1);
        kPromoted = filled(nv, -1);
        kActive = new boolean[nv];
        eOwner = filled(ne, -1);
        eType = new int[ne];
        eBuilt = filled(ne, -1);
        roadLen = new int[players];
        camel = new boolean[ne];
        barb = new int[b.hexes.size()];
        conquered = new boolean[b.hexes.size()];
        pk = filled(ne, -1);
        pkMoved = new boolean[ne];

        int perRes = players > 4 ? 24 : 19;
        for (int r = 0; r < Bag.RESOURCES; r++) bank.add(r, perRes);
        if (ck) for (int r = Bag.RESOURCES; r < Bag.SIZE; r++) bank.add(r, 12);

        if (ba) {
            addN(devDeck, "baKnighthood", 14);
            addN(devDeck, "baBlackKnight", 4);
            addN(devDeck, "baTreason", 4);
            addN(devDeck, "baIntrigue", 4);
            Collections.shuffle(devDeck, rng);
        } else if (ck) {
            PROGRESS_COUNT.forEach((card, count) -> {
                for (int i = 0; i < count; i++) progressDecks.get(PROGRESS_TRACK.get(card)).add(card);
            });
            progressDecks.forEach(d -> Collections.shuffle(d, rng));
        } else {
            boolean large = players > 4;
            addN(devDeck, "knight", large ? 20 : 14);
            addN(devDeck, "vp", 5);
            addN(devDeck, "roadBuilding", large ? 3 : 2);
            addN(devDeck, "yearOfPlenty", large ? 3 : 2);
            addN(devDeck, "monopoly", large ? 3 : 2);
            Collections.shuffle(devDeck, rng);
        }
        if (s.fishermen) {
            for (int i = 0; i < 11; i++) fishDeck.add(1);
            for (int i = 0; i < 10; i++) fishDeck.add(2);
            for (int i = 0; i < 8; i++) fishDeck.add(3);
            fishDeck.add(0); // old boot
            Collections.shuffle(fishDeck, rng);
        }
        if (s.eventCards) refillEvents();
        String robberHome = rivers ? "swamp" : caravans || ba ? "-" : "desert";
        for (Board.Hex h : b.hexes) if (h.terrain.equals(robberHome)) { robber = h.id; break; }
        if (caravans) {
            Board.Hex o = b.hex(b.center);
            for (int i = 0; i < 6; i += 2) caravanList.add(new int[]{o.v[i], 0, 0});
        }
        if (ba) {
            for (int num : new int[]{2, 12}) {
                List<Integer> coast = b.coastal();
                int h = coast.stream().filter(x -> b.hex(x).number == num).findFirst().orElse(coast.get(rng.nextInt(coast.size())));
                barb[h]++;
                barbSupply--;
            }
        }

        for (int i = 0; i < n; i++) setupOrder.add(i);
        for (int i = n - 1; i >= 0; i--) setupOrder.add(i);
        current = setupOrder.get(0);
        log("start");
    }

    private static int[] filled(int len, int v) { int[] a = new int[len]; Arrays.fill(a, v); return a; }
    private static <T> void addN(List<T> l, T t, int k) { for (int i = 0; i < k; i++) l.add(t); }

    // =====================================================================================
    // Dispatch
    // =====================================================================================

    public void act(int seat, Map<String, Object> a) {
        need(winner < 0, "game_over");
        need(seat >= 0 && seat < n, "bad_seat");
        String type = str(a, "type");
        switch (type) {
            case "roll" -> roll(seat, null);
            case "build" -> build(seat, str(a, "what"), a);
            case "endTurn" -> endTurn(seat);
            case "sbPass" -> sbPass(seat);
            case "discard" -> discard(seat, Bag.fromJson(a.get("cards")));
            case "pick" -> pick(seat, Bag.fromJson(a.get("cards")));
            case "robber" -> moveRobber(seat, num(a, "hex"), optNum(a, "victim"));
            case "progressPick" -> progressPick(seat, num(a, "track"));
            case "progressDiscard" -> progressDiscard(seat, str(a, "card"));
            case "buyDev" -> buyDev(seat);
            case "playDev" -> playDev(seat, str(a, "card"), a);
            case "moveShip" -> moveShip(seat, num(a, "from"), num(a, "to"));
            case "bankTrade" -> bankTrade(seat, num(a, "give"), num(a, "get"));
            case "offer" -> offerTrade(seat, Bag.fromJson(a.get("give")), Bag.fromJson(a.get("get")), optNum(a, "to"), optNum(a, "replyTo"));
            case "respond" -> respond(seat, num(a, "id"), Boolean.TRUE.equals(a.get("accept")));
            case "confirm" -> confirmTrade(seat, num(a, "id"), num(a, "with"));
            case "cancelOffer" -> cancelOffer(seat, num(a, "id"));
            case "improve" -> improve(seat, num(a, "track"));
            case "knight" -> knight(seat, str(a, "op"), a);
            case "progress" -> playProgress(seat, str(a, "card"), a);
            case "fish" -> spendFish(seat, num(a, "cost"), a);
            case "giveBoot" -> giveBoot(seat, num(a, "to"));
            case "give" -> giveCards(seat, Bag.fromJson(a.get("cards")));
            case "goldBuy" -> goldBuy(seat, num(a, "res"));
            case "caravanBid" -> caravanBid(seat, Bag.fromJson(a.get("cards")));
            case "caravanPlace" -> caravanPlace(seat, num(a, "edge"));
            case "pathKnight" -> movePathKnight(seat, num(a, "from"), num(a, "to"));
            case "placePathKnight" -> placePathKnight(seat, num(a, "edge"));
            case "moveBarbarian" -> moveBarbarian(seat, num(a, "from"), num(a, "to"));
            case "captureBarbarian" -> captureBarbarian(seat, num(a, "hex"));
            case "steal" -> stealTask(seat, num(a, "victim"));
            case "take" -> takeCards(seat, Bag.fromJson(a.get("cards")));
            case "takeProgress" -> takeProgress(seat, str(a, "card"));
            case "removeKnight", "placeKnight", "retreat", "pillage", "metropolis" -> chooseSpot(seat, type, optNum(a, "vertex"));
            default -> throw new GameException("bad_action");
        }
        if (phase.equals("main") || phase.equals("roll")) checkWin(current);
    }

    // =====================================================================================
    // Setup
    // =====================================================================================

    private void setupBuild(int seat, String what, Map<String, Object> a) {
        need(seat == current && pending.isEmpty(), "not_your_turn");
        Player p = players[seat];
        boolean second = setupIdx >= n;
        if (setupStep.equals("settlement")) {
            String expected = setupCity() && second ? "city" : "settlement";
            need(what.equals(expected), "bad_piece");
            int v = num(a, "vertex");
            need(setupSpot(v), "bad_spot");
            vOwner[v] = seat;
            vType[v] = expected.equals("city") ? CITY : SETTLEMENT;
            claimIsland(p, v, false);
            riverGoldForVertex(p, v);
            if (second) {
                int gold = 0;
                Bag got = new Bag();
                for (int h : b.vertex(v).hexes) {
                    String t = b.hex(h).terrain;
                    int r = Board.resource(t);
                    if (r >= 0) got.add(r, takeFromBank(p, r, 1));
                    else if (t.equals("gold")) gold++;
                }
                if (!got.isEmpty()) log("produced", "player", seat, "cards", got.toJson());
                if (gold > 0) addTask("pick", seat, ++groupSeq, "count", gold, "reason", "gold");
            }
            setupVertex = v;
            setupStep = "road";
            updateHarbormaster();
            log("built", "player", seat, "what", expected);
        } else {
            need(what.equals("road") || (sea && what.equals("ship")), "bad_piece");
            int e = num(a, "edge");
            Board.Edge ed = b.edge(e);
            need((ed.a == setupVertex || ed.b == setupVertex) && eOwner[e] == -1, "bad_spot");
            need(what.equals("road") ? b.edgeLand(e) : b.edgeSea(e) && !b.edgeTouchesHex(e, pirate), "bad_spot");
            placeEdge(seat, e, what.equals("road") ? ROAD : SHIP);
            if (what.equals("road")) riverGoldForEdge(p, e);
            log("built", "player", seat, "what", what);
            setupIdx++;
            if (setupIdx >= setupOrder.size()) {
                phase = "roll";
                current = 0;
                turnNo = 1;
                log("begin");
            } else {
                current = setupOrder.get(setupIdx);
                setupStep = "settlement";
            }
            updateLongest();
        }
    }

    public boolean setupCity() { return ck || ba; }

    boolean setupSpot(int v) { return freeSpot(v) && (!sea || scen.setupAnywhere() || b.vertexOnHomeIsland(v)); }

    // =====================================================================================
    // Turn flow
    // =====================================================================================

    private void roll(int seat, int[] fixed) {
        need(phase.equals("roll") && seat == current && pending.isEmpty(), "not_now");
        int red, yellow;
        String ev = null;
        if (fixed == null && !rigDice.isEmpty()) fixed = rigDice.poll();
        if (fixed != null) {
            red = fixed[0];
            yellow = fixed[1];
        } else if (s.eventCards) {
            if (eventDeck.size() <= 5) refillEvents();
            int[] c = eventDeck.remove(eventDeck.size() - 1);
            red = c[0];
            yellow = c[1];
            if (c[2] >= 0) ev = EVENTS[c[2]];
        } else {
            red = 1 + rng.nextInt(6);
            yellow = 1 + rng.nextInt(6);
        }
        dice = new int[]{red, yellow};
        phase = "main";
        lastEvent = ev;
        eventDie = !ck ? null : !rigEvent.isEmpty() ? rigEvent.poll() : EVENT_FACES[rng.nextInt(6)];
        log("rolled", "player", seat, "dice", List.of(red, yellow), "event", eventDie, "card", ev);
        if (ck) {
            if (eventDie.equals("ship")) advanceBarbarians();
            else progressDraws(List.of(TRACKS).indexOf(eventDie), red);
        }
        int sum = red + yellow;
        if (sum == 7) seven();
        else produce(sum, "epidemic".equals(ev));
        if (ev != null && !ev.equals("epidemic")) applyEvent(ev);
    }

    private void refillEvents() {
        eventDeck.clear();
        for (int r = 1; r <= 6; r++) for (int y = 1; y <= 6; y++) eventDeck.add(new int[]{r, y, -1});
        Collections.shuffle(eventDeck, rng);
        int ev = 0;
        for (int[] c : eventDeck) {
            if (ev >= EVENTS.length) break;
            if (c[0] + c[1] != 7) c[2] = ev++;
        }
        Collections.shuffle(eventDeck, rng);
    }

    private void seven() {
        int g = ++groupSeq;
        for (Player p : players) {
            int total = p.hand.total();
            if (total > handLimit(p.seat)) addTask("discard", p.seat, g, "count", total / 2);
        }
        if (ba) {
            if (players.length > 1) addTask("steal", current, ++groupSeq);
            return;
        }
        boolean robberAwake = !ck || barbarianAttacks > 0;
        if (robberAwake || sea)
            addTask("robber", current, ++groupSeq, "source", "seven", "robber", robberAwake, "pirate", sea);
    }

    private void produce(int sum, boolean epidemic) {
        Bag[] gain = new Bag[n];
        int[] gold = new int[n];
        for (int i = 0; i < n; i++) gain[i] = new Bag();
        for (Board.Hex h : b.hexes) {
            if (h.number != sum || h.id == robber || conquered[h.id]) continue;
            int res = Board.resource(h.terrain), com = Board.commodity(h.terrain);
            boolean isGold = h.terrain.equals("gold");
            if (res < 0 && !isGold) continue;
            for (int v : h.v) {
                int o = vOwner[v];
                if (o < 0) continue;
                boolean city = vType[v] == CITY && !epidemic;
                if (isGold) gold[o] += city ? 2 : 1;
                else if (city && ck && com >= 0) {
                    gain[o].add(res, 1);
                    gain[o].add(com, 1);
                } else gain[o].add(res, city ? 2 : 1);
            }
        }
        // When the bank runs short and several players want a card, nobody gets it.
        for (int t = 0; t < Bag.SIZE; t++) {
            int demand = 0, claimants = 0;
            for (Bag g : gain) if (g.get(t) > 0) { demand += g.get(t); claimants++; }
            if (demand <= bank.get(t)) continue;
            for (Bag g : gain) if (g.get(t) > 0) g.add(t, (claimants == 1 ? bank.get(t) : 0) - g.get(t));
        }
        for (int p = 0; p < n; p++) {
            if (gain[p].isEmpty()) continue;
            players[p].hand.add(gain[p]);
            bank.sub(gain[p]);
            log("produced", "player", p, "cards", gain[p].toJson());
        }
        int g = ++groupSeq;
        for (int p = 0; p < n; p++) if (gold[p] > 0) addTask("pick", p, g, "count", gold[p], "reason", "gold");
        if (ck)
            for (int p = 0; p < n; p++)
                if (players[p].impr[SCIENCE] >= 3 && gain[p].isEmpty() && gold[p] == 0)
                    addTask("pick", p, g, "count", 1, "reason", "aqueduct");
        if (s.fishermen) fishProduction(sum);
    }

    private void endTurn(int seat) {
        need(phase.equals("main") && seat == current && pending.isEmpty(), "not_now");
        Player p = players[seat];
        p.dev.addAll(p.devNew);
        p.devNew.clear();
        offers.clear();
        freeRoads = 0;
        log("endTurn", "player", seat);
        if (ba) {
            knightsLeaveCastle(seat);
            battles();
        }
        if (caravans && builtHome && camelsLeft > 0 && !caravanOptions().isEmpty()) {
            phase = "caravan";
            bids.clear();
            for (int i = 0; i < n; i++) addTask("caravanBid", (current + i) % n, ++groupSeq);
            return;
        }
        afterTurn();
    }

    private void afterTurn() {
        if (n >= 5 && s.specialBuild) {
            sbQueue.clear();
            for (int i = 1; i < n; i++) sbQueue.add((current + i) % n);
            phase = "specialBuild";
        } else nextTurn();
    }

    private void sbPass(int seat) {
        need(phase.equals("specialBuild") && !sbQueue.isEmpty() && sbQueue.get(0) == seat && pending.isEmpty(), "not_now");
        Player p = players[seat];
        p.dev.addAll(p.devNew);
        p.devNew.clear();
        sbQueue.remove(0);
        if (sbQueue.isEmpty()) nextTurn();
    }

    private void nextTurn() {
        current = (current + 1) % n;
        turnNo++;
        phase = "roll";
        dice = null;
        eventDie = null;
        lastEvent = null;
        devPlayed = shipMoved = crane = false;
        fleetRes = -1;
        freeRoads = 0;
        offers.clear();
        goldBuys = 0;
        builtHome = false;
        Arrays.fill(pkMoved, false);
        checkWin(current);
    }

    // =====================================================================================
    // Building
    // =====================================================================================

    private void build(int seat, String what, Map<String, Object> a) {
        if (phase.equals("setup")) {
            setupBuild(seat, what, a);
            return;
        }
        need(canBuild(seat), "not_now");
        Player p = players[seat];
        boolean free = freeRoads > 0 && phase.equals("main");
        switch (what) {
            case "road" -> {
                int e = num(a, "edge");
                need(roadOk(seat, e), "bad_spot");
                need(edgeCount(seat, ROAD) < MAX_ROADS, "no_pieces");
                if (free) freeRoads--; else pay(p, Bag.ROAD);
                placeEdge(seat, e, ROAD);
                riverGoldForEdge(p, e);
                updateLongest();
            }
            case "bridge" -> {
                int e = num(a, "edge");
                need(bridgeOk(seat, e), "bad_spot");
                need(edgeCount(seat, BRIDGE) < MAX_BRIDGES, "no_pieces");
                pay(p, Bag.BRIDGE);
                placeEdge(seat, e, BRIDGE);
                addGold(p, 3);
                updateLongest();
            }
            case "ship" -> {
                int e = num(a, "edge");
                need(shipOk(seat, e), "bad_spot");
                need(edgeCount(seat, SHIP) < MAX_SHIPS, "no_pieces");
                if (free) freeRoads--; else pay(p, Bag.SHIP);
                placeEdge(seat, e, SHIP);
                updateLongest();
            }
            case "settlement" -> {
                int v = num(a, "vertex");
                need(settlementOk(seat, v), "bad_spot");
                need(count(seat, SETTLEMENT) < MAX_SETTLEMENTS, "no_pieces");
                pay(p, Bag.SETTLEMENT);
                vOwner[v] = seat;
                vType[v] = SETTLEMENT;
                claimIsland(p, v, true);
                riverGoldForVertex(p, v);
                updateLongest();
                updateHarbormaster();
                afterHomeBuilt(seat);
            }
            case "city" -> {
                int v = num(a, "vertex");
                need(vOwner[v] == seat && vType[v] == SETTLEMENT, "bad_spot");
                need(count(seat, CITY) < MAX_CITIES, "no_pieces");
                pay(p, Bag.CITY);
                vType[v] = CITY;
                updateHarbormaster();
                afterHomeBuilt(seat);
            }
            case "wall" -> {
                int v = num(a, "vertex");
                need(ck && vOwner[v] == seat && vType[v] == CITY && !vWall[v], "bad_spot");
                need(walls(seat) < MAX_WALLS, "no_pieces");
                pay(p, Bag.WALL);
                vWall[v] = true;
            }
            case "knight" -> {
                int v = num(a, "vertex");
                need(ck && knightSpot(seat, v), "bad_spot");
                need(knightsAt(seat, 1) < 2, "no_pieces");
                pay(p, Bag.KNIGHT);
                kOwner[v] = seat;
                kLevel[v] = 1;
                kActive[v] = false;
                updateLongest();
            }
            default -> throw new GameException("bad_piece");
        }
        log("built", "player", seat, "what", what);
    }

    void placeEdge(int seat, int e, int type) {
        eOwner[e] = seat;
        eType[e] = type;
        eBuilt[e] = turnNo;
        Board.Edge ed = b.edge(e);
        for (int v : new int[]{ed.a, ed.b})
            for (int h : b.vertex(v).hexes)
                if (b.hex(h).terrain.equals("fog")) revealFog(seat, h);
    }

    /** Fog Islands: building next to fog turns the tile over; land pays its finder one card. */
    private void revealFog(int seat, int h) {
        Board.Hex hex = b.hex(h);
        hex.terrain = b.fogStack.isEmpty() ? "sea" : b.fogStack.remove(b.fogStack.size() - 1);
        if (Board.producing(hex.terrain) && !b.fogTokens.isEmpty()) hex.number = b.fogTokens.remove(b.fogTokens.size() - 1);
        if (b.land(h)) {
            int island = -1;
            for (int o : b.neighbors(h)) if (b.land(o) && b.hex(o).island >= 0) island = b.hex(o).island;
            if (island < 0) for (Board.Hex x : b.hexes) island = Math.max(island, x.island + 1);
            hex.island = island;
        }
        log("revealed", "player", seat, "terrain", hex.terrain);
        int r = Board.resource(hex.terrain);
        if (r >= 0) takeFromBank(players[seat], r, 1);
        else if (hex.terrain.equals("gold")) addTask("pick", seat, ++groupSeq, "count", 1, "reason", "gold");
    }

    /** Records the islands a building touches; the first settlement on a new island may earn 2 VP. */
    void claimIsland(Player p, int v, boolean bonus) {
        for (int h : b.vertex(v).hexes) {
            Board.Hex hex = b.hex(h);
            if (!b.land(h) || hex.island < 0) continue;
            if (!bonus) {
                p.setupIslands.add(hex.island);
                p.islands.add(hex.island);
                continue;
            }
            if (!p.islands.add(hex.island)) continue;
            if (sea && scen.islandBonus() && !p.setupIslands.contains(hex.island) && (scen.setupAnywhere() || !hex.home)) {
                p.islandVP += 2;
                log("islandBonus", "player", p.seat);
            }
        }
    }

    public boolean canBuild(int seat) {
        if (!pending.isEmpty()) return false;
        if (phase.equals("main")) return seat == current;
        return phase.equals("specialBuild") && !sbQueue.isEmpty() && sbQueue.get(0) == seat;
    }

    boolean mainTurn(int seat) { return phase.equals("main") && seat == current && pending.isEmpty(); }

    /** Empty land vertex respecting the distance rule. */
    boolean freeSpot(int v) {
        if (!b.vertexLand(v) || vOwner[v] != -1 || kOwner[v] != -1 || blockedVertex(v)) return false;
        for (int u : b.vertex(v).adj) if (vOwner[u] != -1) return false;
        return true;
    }

    boolean settlementOk(int p, int v) {
        if (!freeSpot(v)) return false;
        for (int e : b.vertex(v).edges) if (eOwner[e] == p) return true;
        return false;
    }

    /** Whether player p can extend a route of the given edge type out of vertex v. */
    boolean extendsFrom(int p, int v, int type) {
        if (vOwner[v] == p) return true;
        if (vOwner[v] != -1) return false;
        if (kOwner[v] != -1 && kOwner[v] != p) return false;
        for (int e : b.vertex(v).edges) if (eOwner[e] == p && kind(e) == type) return true;
        return false;
    }

    /** Road or ship; a bridge counts as a road. */
    int kind(int e) { return eType[e] == BRIDGE ? ROAD : eType[e]; }

    boolean roadOk(int p, int e) {
        Board.Edge ed = b.edge(e);
        return eOwner[e] == -1 && b.edgeLand(e) && !b.bridgeSites.contains(e) && !blockedEdge(e)
                && (extendsFrom(p, ed.a, ROAD) || extendsFrom(p, ed.b, ROAD));
    }

    boolean bridgeOk(int p, int e) {
        Board.Edge ed = b.edge(e);
        return rivers && eOwner[e] == -1 && b.bridgeSites.contains(e) && (extendsFrom(p, ed.a, ROAD) || extendsFrom(p, ed.b, ROAD));
    }

    /** Barbarian Attack: nothing may be built next to a conquered hex. */
    boolean blockedEdge(int e) {
        for (int h : b.edge(e).hexes) if (conquered[h]) return true;
        return false;
    }

    boolean blockedVertex(int v) {
        for (int h : b.vertex(v).hexes) if (conquered[h]) return true;
        return false;
    }

    boolean shipOk(int p, int e) {
        Board.Edge ed = b.edge(e);
        return sea && eOwner[e] == -1 && b.edgeSea(e) && !b.edgeTouchesHex(e, pirate)
                && (extendsFrom(p, ed.a, SHIP) || extendsFrom(p, ed.b, SHIP));
    }

    boolean knightSpot(int p, int v) {
        if (!b.vertexLand(v) || vOwner[v] != -1 || kOwner[v] != -1) return false;
        for (int e : b.vertex(v).edges) if (eOwner[e] == p) return true;
        return false;
    }

    // ---- Seafarers ship movement ----

    boolean shipMovable(int p, int e) {
        if (!sea || eOwner[e] != p || eType[e] != SHIP || eBuilt[e] == turnNo || b.edgeTouchesHex(e, pirate)) return false;
        Board.Edge ed = b.edge(e);
        return openShipEnd(p, e, ed.a) || openShipEnd(p, e, ed.b);
    }

    private boolean openShipEnd(int p, int e, int v) {
        if (vOwner[v] == p) return false;
        for (int o : b.vertex(v).edges) if (o != e && eOwner[o] == p && eType[o] == SHIP) return false;
        return true;
    }

    List<Integer> shipTargets(int p, int e) {
        List<Integer> out = new ArrayList<>();
        int owner = eOwner[e], type = eType[e];
        eOwner[e] = -1;
        eType[e] = 0;
        for (int x = 0; x < b.edges.size(); x++) if (x != e && shipOk(p, x)) out.add(x);
        eOwner[e] = owner;
        eType[e] = type;
        return out;
    }

    private void moveShip(int seat, int from, int to) {
        need(mainTurn(seat) && !shipMoved, "not_now");
        need(shipMovable(seat, from) && shipTargets(seat, from).contains(to), "bad_spot");
        eOwner[from] = -1;
        eType[from] = 0;
        placeEdge(seat, to, SHIP);
        eBuilt[to] = -1;
        shipMoved = true;
        updateLongest();
        log("movedShip", "player", seat);
    }

    // =====================================================================================
    // Robber, pirate, discards, picks
    // =====================================================================================

    List<Integer> robberHexes(int seat) {
        List<Integer> all = new ArrayList<>(), friendly = new ArrayList<>();
        for (Board.Hex h : b.hexes) {
            if (!b.land(h.id) || h.terrain.equals("lake") || h.terrain.equals("oasis") || h.terrain.equals("castle") || h.id == robber) continue;
            all.add(h.id);
            if (!friendlyBlocked(h, seat)) friendly.add(h.id);
        }
        return s.friendlyRobber && !friendly.isEmpty() ? friendly : all;
    }

    private boolean friendlyBlocked(Board.Hex h, int seat) {
        for (int v : h.v) {
            int o = vOwner[v];
            if (o >= 0 && o != seat && publicVP(o) <= 2) return true;
        }
        return false;
    }

    List<Integer> pirateHexes() {
        List<Integer> out = new ArrayList<>();
        for (Board.Hex h : b.hexes) if (Board.isSea(h.terrain) && h.id != pirate) out.add(h.id);
        return out;
    }

    List<Integer> victims(int hex, int seat) {
        Set<Integer> out = new TreeSet<>();
        Board.Hex h = b.hex(hex);
        if (b.land(hex)) {
            for (int v : h.v) if (vOwner[v] >= 0 && vOwner[v] != seat) out.add(vOwner[v]);
        } else {
            for (int e : h.e) if (eType[e] == SHIP && eOwner[e] != seat) out.add(eOwner[e]);
        }
        out.removeIf(o -> players[o].hand.total() == 0);
        return new ArrayList<>(out);
    }

    private void moveRobber(int seat, int hex, Integer victim) {
        Task t = activeTask(seat, "robber");
        need(t != null, "not_now");
        need(hex >= 0 && hex < b.hexes.size(), "bad_spot");
        boolean isPirate = !b.land(hex);
        if (isPirate) {
            need(t.flag("pirate") && pirateHexes().contains(hex), "bad_spot");
        } else {
            need(t.flag("robber") && robberHexes(seat).contains(hex), "bad_spot");
        }
        List<Integer> vs = victims(hex, seat);
        boolean bishop = "bishop".equals(t.data.get("source"));
        int target = -1;
        if (!bishop && !vs.isEmpty()) {
            target = victim != null ? victim : vs.size() == 1 ? vs.get(0) : -1;
            need(vs.contains(target), "pick_victim");
        }
        if (isPirate) pirate = hex; else robber = hex;
        log(isPirate ? "movedPirate" : "movedRobber", "player", seat);
        if (bishop) for (int o : vs) steal(o, seat);
        else if (target >= 0) steal(target, seat);
        pending.remove(t);
    }

    private void steal(int from, int to) {
        int c = players[from].hand.random(rng);
        if (c < 0) return;
        players[from].hand.add(c, -1);
        players[to].hand.add(c, 1);
        log("stole", "player", to, "from", from);
        noteMoved(from, to, Map.of(Bag.NAMES[c], 1), "steal");
    }

    private void discard(int seat, Bag cards) {
        Task t = activeTask(seat, "discard");
        need(t != null, "not_now");
        Player p = players[seat];
        need(cards.total() == t.num("count") && p.hand.has(cards), "bad_discard");
        p.hand.sub(cards);
        bank.add(cards);
        pending.remove(t);
        log("discarded", "player", seat, "count", cards.total());
    }

    private void pick(int seat, Bag cards) {
        Task t = activeTask(seat, "pick");
        need(t != null, "not_now");
        int want = Math.min(t.num("count"), bank.resources());
        need(cards.total() == want && cards.commodities() == 0 && bank.has(cards), "bad_pick");
        players[seat].hand.add(cards);
        bank.sub(cards);
        pending.remove(t);
        log("picked", "player", seat, "cards", cards.toJson());
    }

    private void progressPick(int seat, int track) {
        Task t = activeTask(seat, "progressPick");
        need(t != null, "not_now");
        need(track >= 0 && track < 3, "bad_param");
        boolean any = progressDecks.stream().anyMatch(d -> !d.isEmpty());
        need(!any || !progressDecks.get(track).isEmpty(), "deck_empty");
        pending.remove(t);
        if (any) drawProgress(seat, track, t.group);
    }

    private void progressDiscard(int seat, String card) {
        Task t = activeTask(seat, "progressDiscard");
        need(t != null, "not_now");
        Player p = players[seat];
        need(p.progress.contains(card), "no_card");
        returnProgress(p, card);
        if (p.progress.size() <= 4) pending.remove(t);
        log("progressDiscarded", "player", seat);
    }

    void addTask(String type, int player, int group, Object... kv) {
        Task t = new Task(type, player, group);
        for (int i = 0; i < kv.length; i += 2) t.data.put((String) kv[i], kv[i + 1]);
        pending.add(t);
    }

    public int activeGroup() {
        int g = Integer.MAX_VALUE;
        for (Task t : pending) g = Math.min(g, t.group);
        return g;
    }

    public Task activeTask(int seat, String type) {
        int g = activeGroup();
        for (Task t : pending) if (t.group == g && t.player == seat && (type == null || t.type.equals(type))) return t;
        return null;
    }

    // =====================================================================================
    // Trading
    // =====================================================================================

    public int rate(int seat, int t) {
        int r = 4;
        for (Board.Vertex v : b.vertices) {
            if (v.harbor < 0 || vOwner[v.id] != seat || conqueredBuilding(v.id)) continue;
            int type = b.harbors.get(v.harbor).type();
            if (type == -1) r = Math.min(r, 3);
            if (type == t) r = 2;
        }
        if (ck && t >= Bag.RESOURCES && players[seat].impr[TRADE] >= 3) r = 2;
        if (merchantOwner == seat && Board.resource(b.hex(merchantHex).terrain) == t) r = 2;
        if (fleetRes == t && seat == current) r = 2;
        return r;
    }

    private void bankTrade(int seat, int give, int get) {
        need(mainTurn(seat), "not_now");
        int limit = ck ? Bag.SIZE : Bag.RESOURCES;
        need(give != get && give >= 0 && get >= 0 && give < limit && get < limit, "bad_param");
        Player p = players[seat];
        int r = rate(seat, give);
        need(p.hand.get(give) >= r, "cant_afford");
        need(bank.get(get) > 0, "bank_empty");
        p.hand.add(give, -r);
        bank.add(give, r);
        p.hand.add(get, 1);
        bank.add(get, -1);
        log("bankTrade", "player", seat, "give", Bag.NAMES[give], "count", r, "get", Bag.NAMES[get]);
    }

    /**
     * The active player may offer to everyone or to one player. Anyone else cannot open a trade:
     * they may only counter (replyTo) an open offer of the active player that is meant for them,
     * one open counter each. replyTo marks a counter-offer.
     */
    private void offerTrade(int seat, Bag give, Bag get, Integer to, Integer replyTo) {
        need(phase.equals("main") && pending.isEmpty(), "not_now");
        need(!give.isEmpty() && !get.isEmpty(), "bad_offer");
        need(ck || (give.commodities() == 0 && get.commodities() == 0), "bad_offer");
        need(players[seat].hand.has(give), "cant_afford");
        int target;
        if (seat == current) {
            target = to == null ? -1 : to;
            need(target == -1 || (target >= 0 && target < n && target != seat), "bad_target");
        } else {
            Offer answered = replyTo == null ? null : offers.stream().filter(o -> o.id == replyTo).findFirst().orElse(null);
            need(answered != null && answered.from == current && (answered.to == -1 || answered.to == seat), "not_your_turn");
            need(!answered.expired, "offer_expired");
            target = current;
            offers.removeIf(o -> o.from == seat);
        }
        offers.add(new Offer(++offerSeq, seat, target, give, get, replyTo == null ? -1 : replyTo));
        if (offers.size() > 16) offers.remove(0);
        log("offered", "player", seat, "to", target >= 0 ? target : null);
    }

    private Offer offerById(int id) {
        for (Offer o : offers) if (o.id == id) return o;
        throw new GameException("no_offer");
    }

    /** Accepting an offer made to you alone completes the trade at once. */
    private void respond(int seat, int id, boolean accept) {
        need(phase.equals("main") && pending.isEmpty(), "not_now");
        Offer o = offerById(id);
        need(seat != o.from && (o.to == -1 || o.to == seat), "not_now");
        need(!o.expired, "offer_expired");
        if (accept) need(players[seat].hand.has(o.get), "cant_afford");
        if (accept && o.to == seat) executeTrade(o, seat);
        else o.responses.put(seat, accept);
        // Nobody left who could take it: close it instead of leaving it on the table.
        boolean allDeclined = o.to >= 0
                ? Boolean.FALSE.equals(o.responses.get(o.to))
                : o.responses.size() == n - 1 && !o.responses.containsValue(true);
        if (!accept && allDeclined) {
            offers.remove(o);
            log("offerDeclined", "player", o.from, "to", o.to >= 0 ? o.to : null);
        }
    }

    private void confirmTrade(int seat, int id, int with) {
        need(phase.equals("main") && pending.isEmpty(), "not_now");
        Offer o = offerById(id);
        need(o.from == seat && Boolean.TRUE.equals(o.responses.get(with)), "not_accepted");
        executeTrade(o, with);
    }

    private void executeTrade(Offer o, int with) {
        Player a = players[o.from], b = players[with];
        need(a.hand.has(o.give), "offer_stale");
        need(b.hand.has(o.get), "cant_afford");
        a.hand.sub(o.give);
        b.hand.add(o.give);
        b.hand.sub(o.get);
        a.hand.add(o.get);
        closeThread(o);
        log("traded", "player", o.from, "with", with, "give", o.give.toJson(), "get", o.get.toJson());
    }

    /**
     * A trade settles its whole negotiation: the offer taken, the offers it answered (up the
     * counter-offer chain) and every other answer to any of them. Unrelated offers stay open.
     */
    private void closeThread(Offer taken) {
        Set<Integer> thread = new HashSet<>();
        thread.add(taken.id);
        for (int up = taken.replyTo; up >= 0 && thread.add(up); ) {
            int id = up;
            up = offers.stream().filter(o -> o.id == id).findFirst().map(o -> o.replyTo).orElse(-1);
        }
        for (boolean grew = true; grew; ) {
            grew = false;
            for (Offer o : offers) if (o.replyTo >= 0 && thread.contains(o.replyTo) && thread.add(o.id)) grew = true;
        }
        offers.removeIf(o -> thread.contains(o.id));
    }

    /**
     * The offer's time ran out (the room keeps the clock, see Settings.offerTimeout): everyone who could
     * answer and did not counts as declining. With nobody accepting, the offer closes; otherwise it stays
     * for the offerer to pick a partner, with answers closed.
     */
    public void expireOffer(int id) {
        Offer o = offers.stream().filter(x -> x.id == id).findFirst().orElse(null);
        if (o == null || o.expired) return;
        o.expired = true;
        for (int p = 0; p < n; p++) if (p != o.from && (o.to == -1 || o.to == p)) o.responses.putIfAbsent(p, false);
        if (!o.responses.containsValue(true)) {
            offers.remove(o);
            log("offerExpired", "player", o.from, "to", o.to >= 0 ? o.to : null);
        }
    }

    private void cancelOffer(int seat, int id) {
        Offer o = offerById(id);
        need(o.from == seat, "not_now");
        offers.remove(o);
    }

    // =====================================================================================
    // Development cards (base game)
    // =====================================================================================

    private void buyDev(int seat) {
        need(!ck && canBuild(seat), "not_now");
        need(!devDeck.isEmpty(), "deck_empty");
        Player p = players[seat];
        pay(p, Bag.DEV);
        String card = devDeck.remove(devDeck.size() - 1);
        log("boughtDev", "player", seat);
        if (ba) baCard(seat, card);
        else {
            p.devNew.add(card);
            noteCard(seat, "dev", card);
        }
    }

    private void playDev(int seat, String card, Map<String, Object> a) {
        need(!ck && seat == current && pending.isEmpty() && (phase.equals("roll") || phase.equals("main")), "not_now");
        need(!devPlayed, "one_dev");
        Player p = players[seat];
        need(p.dev.contains(card) && !card.equals("vp"), "no_card");
        need(card.equals("knight") || phase.equals("main"), "roll_first");
        switch (card) {
            case "knight" -> {
                p.knightsPlayed++;
                updateLargestArmy();
                addTask("robber", seat, ++groupSeq, "source", "knight", "robber", true, "pirate", sea);
            }
            case "roadBuilding" -> freeRoads = 2;
            case "yearOfPlenty" -> {
                List<Integer> res = intList(a, "res");
                need(res.size() == 2, "bad_param");
                Bag want = new Bag();
                for (int r : res) { need(r >= 0 && r < Bag.RESOURCES, "bad_param"); want.add(r, 1); }
                need(bank.has(want), "bank_empty");
                bank.sub(want);
                p.hand.add(want);
            }
            case "monopoly" -> {
                int r = num(a, "res");
                need(r >= 0 && r < Bag.RESOURCES, "bad_param");
                int got = 0;
                for (Player o : others(seat)) got += transfer(o, p, r, o.hand.get(r));
                log("monopoly", "player", seat, "res", Bag.NAMES[r], "count", got);
            }
            default -> throw new GameException("no_card");
        }
        p.dev.remove(card);
        devPlayed = true;
        log("playedDev", "player", seat, "card", card);
    }

    // =====================================================================================
    // Cities & Knights
    // =====================================================================================

    private void advanceBarbarians() {
        barbarian++;
        if (barbarian >= BARBARIAN_STEPS) {
            barbarianAttack();
            barbarian = 0;
        }
    }

    private void barbarianAttack() {
        int cities = 0;
        for (int v = 0; v < vType.length; v++) if (vType[v] == CITY) cities++;
        int[] str = new int[n];
        int total = 0;
        for (int v = 0; v < kOwner.length; v++) if (kOwner[v] >= 0 && kActive[v]) { str[kOwner[v]] += kLevel[v]; total += kLevel[v]; }
        boolean won = total >= cities;
        log("barbarians", "strength", cities, "knights", total, "won", won);
        if (won) {
            int max = Arrays.stream(str).max().orElse(0);
            List<Integer> best = new ArrayList<>();
            for (int p = 0; p < n; p++) if (str[p] == max) best.add(p);
            if (max > 0 && best.size() == 1) {
                if (defenderLeft > 0) {
                    defenderLeft--;
                    players[best.get(0)].defenderVP++;
                    log("defender", "player", best.get(0));
                }
            } else if (max > 0) {
                int g = ++groupSeq;
                for (int p : best) addTask("progressPick", p, g);
            }
        } else {
            List<Integer> cand = new ArrayList<>();
            for (int p = 0; p < n; p++) if (!plainCities(p).isEmpty()) cand.add(p);
            int min = cand.stream().mapToInt(p -> str[p]).min().orElse(0);
            int g = ++groupSeq;
            for (int p : cand) {
                if (str[p] != min) continue;
                List<Integer> mine = plainCities(p);
                if (mine.size() == 1) pillage(p, mine.get(0));
                else addTask("pillage", p, g);
            }
        }
        Arrays.fill(kActive, false);
        barbarianAttacks++;
    }

    /** Cities of p that barbarians can pillage (no metropolis). */
    List<Integer> plainCities(int p) {
        List<Integer> out = new ArrayList<>();
        for (int v = 0; v < vOwner.length; v++) if (vOwner[v] == p && vType[v] == CITY && vMetro[v] < 0) out.add(v);
        return out;
    }

    private void pillage(int p, int v) {
        vType[v] = SETTLEMENT;
        vWall[v] = false;
        log("pillaged", "player", p);
        updateHarbormaster();
    }

    private void progressDraws(int track, int red) {
        int g = ++groupSeq;
        for (int i = 0; i < n; i++) {
            int p = (current + i) % n;
            int lvl = players[p].impr[track];
            if (lvl >= 1 && red <= lvl + 1) drawProgress(p, track, g);
        }
    }

    private void drawProgress(int p, int track, int group) {
        List<String> deck = progressDecks.get(track);
        if (deck.isEmpty()) return;
        String card = deck.remove(0);
        Player pl = players[p];
        if (card.equals("printer") || card.equals("constitution")) {
            pl.progressVP++;
            log("progressVP", "player", p, "card", card);
            note(List.of(p), "card", "kind", "progress", "card", card, "vp", true);
            return;
        }
        pl.progress.add(card);
        log("progressDrawn", "player", p, "track", TRACKS[track]);
        noteCard(p, "progress", card);
        if (pl.progress.size() > 4 && pending.stream().noneMatch(t -> t.player == p && t.type.equals("progressDiscard")))
            addTask("progressDiscard", p, group);
    }

    private void returnProgress(Player p, String card) {
        p.progress.remove(card);
        progressDecks.get(PROGRESS_TRACK.get(card)).add(card);
    }

    private void improve(int seat, int track) {
        need(ck && canBuild(seat), "not_now");
        need(track >= 0 && track < 3, "bad_param");
        need(count(seat, CITY) > 0, "need_city");
        Player p = players[seat];
        int lvl = p.impr[track];
        need(lvl < 5, "max_level");
        boolean useCrane = crane && mainTurn(seat);
        int cost = lvl + 1 - (useCrane ? 1 : 0);
        pay(p, Bag.of(TRACK_COMMODITY[track], cost));
        if (useCrane) crane = false;
        p.impr[track] = lvl + 1;
        log("improved", "player", seat, "track", TRACKS[track], "level", lvl + 1);
        metropolis(seat, track);
    }

    private void metropolis(int seat, int t) {
        int lvl = players[seat].impr[t], owner = metroOwner[t];
        if (lvl < 4 || owner == seat) return;
        if (owner >= 0 && !(lvl == 5 && players[owner].impr[t] < 5)) return;
        List<Integer> cities = plainCities(seat);
        if (cities.isEmpty()) return;
        for (int v = 0; v < vMetro.length; v++) if (vMetro[v] == t) vMetro[v] = -1;
        metroOwner[t] = seat;
        log("metropolis", "player", seat, "track", TRACKS[t]);
        if (cities.size() == 1) vMetro[cities.get(0)] = t;
        else addTask("metropolis", seat, ++groupSeq, "track", t);
    }

    boolean knightReady(int v) { return kActive[v] && kActivated[v] != turnNo; }

    boolean canPromote(int p, int v) {
        int lvl = kLevel[v];
        if (kOwner[v] != p || lvl >= 3 || kPromoted[v] == turnNo) return false;
        if (lvl == 2 && players[p].impr[POLITICS] < 3) return false;
        return knightsAt(p, lvl + 1) < 2;
    }

    record KnightMoves(List<Integer> move, List<Integer> displace) {}

    KnightMoves knightMoves(int p, int from) {
        List<Integer> move = new ArrayList<>(), displace = new ArrayList<>();
        Set<Integer> seen = new HashSet<>(List.of(from));
        Deque<Integer> q = new ArrayDeque<>(List.of(from));
        while (!q.isEmpty()) {
            int u = q.poll();
            for (int e : b.vertex(u).edges) {
                if (eOwner[e] != p) continue;
                int w = b.edge(e).other(u);
                if (!seen.add(w)) continue;
                if (vOwner[w] != -1 && vOwner[w] != p) continue;
                if (kOwner[w] == -1) {
                    if (vOwner[w] == -1) move.add(w);
                    q.add(w);
                } else if (kOwner[w] == p) q.add(w);
                else if (kLevel[w] < kLevel[from]) displace.add(w);
            }
        }
        return new KnightMoves(move, displace);
    }

    private void knight(int seat, String op, Map<String, Object> a) {
        need(ck, "not_now");
        int v = num(a, "vertex");
        need(v >= 0 && v < kOwner.length && kOwner[v] == seat, "bad_spot");
        Player p = players[seat];
        switch (op) {
            case "activate" -> {
                need(canBuild(seat) && !kActive[v], "not_now");
                pay(p, Bag.ACTIVATE);
                kActive[v] = true;
                kActivated[v] = turnNo;
            }
            case "promote" -> {
                need(canBuild(seat) && canPromote(seat, v), "not_now");
                pay(p, Bag.KNIGHT);
                kLevel[v]++;
                kPromoted[v] = turnNo;
            }
            case "move" -> {
                need(mainTurn(seat) && knightReady(v), "not_now");
                int to = num(a, "to");
                KnightMoves m = knightMoves(seat, v);
                need(m.move().contains(to) || m.displace().contains(to), "bad_spot");
                boolean displacing = m.displace().contains(to);
                int oLevel = kLevel[to], oOwner = kOwner[to];
                boolean oActive = kActive[to];
                if (displacing) clearKnight(to);
                kOwner[to] = seat;
                kLevel[to] = kLevel[v];
                kActive[to] = false;
                kPromoted[to] = kPromoted[v];
                clearKnight(v);
                if (displacing) retreat(oOwner, to, oLevel, oActive);
                updateLongest();
            }
            case "chase" -> {
                need(mainTurn(seat) && knightReady(v), "not_now");
                need(barbarianAttacks > 0 && robber >= 0 && b.vertex(v).hexes.contains(robber), "bad_spot");
                kActive[v] = false;
                addTask("robber", seat, ++groupSeq, "source", "chase", "robber", true, "pirate", false);
            }
            default -> throw new GameException("bad_action");
        }
        log("knight", "player", seat, "op", op);
    }

    private void clearKnight(int v) {
        kOwner[v] = -1;
        kLevel[v] = 0;
        kActive[v] = false;
        kActivated[v] = -1;
        kPromoted[v] = -1;
    }

    /** Free spots a knight pushed off v can retreat to along its owner's roads. */
    List<Integer> retreatSpots(int o, int v) {
        List<Integer> out = new ArrayList<>();
        Set<Integer> seen = new HashSet<>(List.of(v));
        Deque<Integer> q = new ArrayDeque<>(List.of(v));
        while (!q.isEmpty()) {
            int u = q.poll();
            for (int e : b.vertex(u).edges) {
                if (eOwner[e] != o) continue;
                int w = b.edge(e).other(u);
                if (!seen.add(w) || (vOwner[w] != -1 && vOwner[w] != o)) continue;
                if (kOwner[w] == -1 && vOwner[w] == -1) out.add(w);
                if (kOwner[w] == -1 || kOwner[w] == o) q.add(w);
            }
        }
        return out;
    }

    /** The owner of a displaced knight chooses where it retreats; with nowhere to go it is lost. */
    private void retreat(int owner, int from, int level, boolean active) {
        List<Integer> spots = retreatSpots(owner, from);
        if (spots.isEmpty()) {
            log("knightLost", "player", owner);
            return;
        }
        addTask("retreat", owner, ++groupSeq, "level", level, "active", active, "options", spots);
    }

    boolean inventorOk(int h) {
        int num = b.hex(h).number;
        return num > 0 && num != 2 && num != 12 && num != 6 && num != 8;
    }

    boolean merchantOk(int seat, int h) {
        if (Board.resource(b.hex(h).terrain) < 0) return false;
        for (int v : b.hex(h).v) if (vOwner[v] == seat) return true;
        return false;
    }

    boolean openRoad(int e) {
        int o = eOwner[e];
        if (o < 0 || eType[e] != ROAD) return false;
        Board.Edge ed = b.edge(e);
        return deadEnd(o, e, ed.a) || deadEnd(o, e, ed.b);
    }

    /** Rulebook: an open road has no road, knight, city or settlement of its own color at one end. */
    private boolean deadEnd(int o, int e, int v) {
        if (vOwner[v] == o || kOwner[v] == o) return false;
        for (int x : b.vertex(v).edges) if (x != e && eOwner[x] == o) return false;
        return true;
    }

    boolean touchesOwnRoad(int seat, int v) {
        for (int e : b.vertex(v).edges) if (eOwner[e] == seat) return true;
        return false;
    }

    private void playProgress(int seat, String card, Map<String, Object> a) {
        need(ck, "not_now");
        Player p = players[seat];
        need(p.progress.contains(card), "no_card");
        if (card.equals("alchemist")) {
            need(phase.equals("roll") && seat == current && pending.isEmpty(), "not_now");
            int r = num(a, "red"), y = num(a, "yellow");
            need(r >= 1 && r <= 6 && y >= 1 && y <= 6, "bad_param");
            returnProgress(p, card);
            log("playedProgress", "player", seat, "card", card);
            roll(seat, new int[]{r, y});
            return;
        }
        need(mainTurn(seat), "not_now");
        String why = progressBlock(seat, card);
        need(why == null, why);
        int my = publicVP(seat);
        switch (card) {
            case "inventor" -> {
                int h1 = num(a, "hex"), h2 = num(a, "hex2");
                need(h1 != h2 && validHex(h1) && validHex(h2) && inventorOk(h1) && inventorOk(h2), "bad_spot");
                int t = b.hex(h1).number;
                b.hex(h1).number = b.hex(h2).number;
                b.hex(h2).number = t;
            }
            case "crane" -> crane = true;
            case "engineer" -> {
                int v = num(a, "vertex");
                need(validVertex(v) && vOwner[v] == seat && vType[v] == CITY && !vWall[v] && walls(seat) < MAX_WALLS, "bad_spot");
                vWall[v] = true;
            }
            case "irrigation" -> harvest(seat, "fields", Bag.GRAIN);
            case "mining" -> harvest(seat, "mountains", Bag.ORE);
            case "medicine" -> {
                int v = num(a, "vertex");
                need(validVertex(v) && vOwner[v] == seat && vType[v] == SETTLEMENT, "bad_spot");
                need(count(seat, CITY) < MAX_CITIES, "no_pieces");
                pay(p, Bag.MEDICINE);
                vType[v] = CITY;
                updateHarbormaster();
            }
            case "roadBuilding" -> freeRoads = 2;
            case "smith" -> {
                List<Integer> vs = intList(a, "vertices");
                need(!vs.isEmpty() && vs.size() <= 2 && new HashSet<>(vs).size() == vs.size(), "bad_param");
                List<Integer> done = new ArrayList<>();
                for (int v : vs) {
                    if (!validVertex(v) || !canPromote(seat, v)) {
                        for (int d : done) { kLevel[d]--; kPromoted[d] = -1; }
                        throw new GameException("bad_spot");
                    }
                    kLevel[v]++;
                    kPromoted[v] = turnNo;
                    done.add(v);
                }
            }
            case "commercialHarbor" -> {
                int r = num(a, "res");
                need(r >= 0 && r < Bag.RESOURCES, "bad_param");
                int g = ++groupSeq;
                for (Player o : others(seat)) {
                    if (p.hand.get(r) == 0) break;
                    if (o.hand.commodities() == 0) continue;
                    p.hand.add(r, -1);
                    o.hand.add(r, 1);
                    noteMoved(seat, o.seat, Map.of(Bag.NAMES[r], 1), "give");
                    addTask("give", o.seat, g, "to", seat, "count", 1, "commodities", true);
                }
            }
            case "masterMerchant" -> {
                int t = num(a, "player");
                need(t >= 0 && t < n && t != seat && publicVP(t) > my && players[t].hand.total() > 0, "bad_target");
                addTask("take", seat, ++groupSeq, "from", t, "count", Math.min(2, players[t].hand.total()));
            }
            case "merchant" -> {
                int h = num(a, "hex");
                need(validHex(h) && merchantOk(seat, h), "bad_spot");
                merchantHex = h;
                merchantOwner = seat;
            }
            case "merchantFleet" -> {
                int r = num(a, "res");
                need(r >= 0 && r < Bag.SIZE, "bad_param");
                fleetRes = r;
            }
            case "resourceMonopoly" -> {
                int r = num(a, "res");
                need(r >= 0 && r < Bag.RESOURCES, "bad_param");
                for (Player o : others(seat)) transfer(o, p, r, 2);
            }
            case "tradeMonopoly" -> {
                int r = num(a, "res");
                need(r >= Bag.RESOURCES && r < Bag.SIZE, "bad_param");
                for (Player o : others(seat)) transfer(o, p, r, 1);
            }
            case "bishop" -> {
                need(barbarianAttacks > 0, "robber_asleep");
                addTask("robber", seat, ++groupSeq, "source", "bishop", "robber", true, "pirate", false);
            }
            case "deserter" -> {
                int t = num(a, "player");
                need(t >= 0 && t < n && t != seat && knightsOf(t) > 0, "bad_target");
                addTask("removeKnight", t, ++groupSeq, "by", seat);
            }
            case "diplomat" -> {
                int e = num(a, "edge");
                need(validEdge(e) && openRoad(e), "bad_spot");
                int owner = eOwner[e];
                Integer e2 = optNum(a, "edge2");
                eOwner[e] = -1;
                eType[e] = 0;
                if (e2 != null && owner == seat) {
                    if (!validEdge(e2) || e2 == e || !roadOk(seat, e2)) {
                        placeEdge(owner, e, ROAD);
                        throw new GameException("bad_spot");
                    }
                    placeEdge(seat, e2, ROAD);
                }
                updateLongest();
            }
            case "intrigue" -> {
                int v = num(a, "vertex");
                need(validVertex(v) && kOwner[v] >= 0 && kOwner[v] != seat && touchesOwnRoad(seat, v), "bad_spot");
                int owner = kOwner[v], lvl = kLevel[v];
                boolean wasActive = kActive[v];
                clearKnight(v);
                retreat(owner, v, lvl, wasActive);
                updateLongest();
            }
            case "saboteur" -> {
                int g = ++groupSeq;
                for (Player o : others(seat))
                    if (publicVP(o.seat) >= my && o.hand.total() >= 2) addTask("discard", o.seat, g, "count", o.hand.total() / 2);
            }
            case "spy" -> {
                int t = num(a, "player");
                need(t >= 0 && t < n && t != seat && !players[t].progress.isEmpty(), "bad_target");
                addTask("takeProgress", seat, ++groupSeq, "from", t);
            }
            case "warlord" -> {
                for (int v = 0; v < kOwner.length; v++)
                    if (kOwner[v] == seat && !kActive[v]) { kActive[v] = true; kActivated[v] = turnNo; }
            }
            case "wedding" -> {
                int g = ++groupSeq;
                for (Player o : others(seat))
                    if (publicVP(o.seat) > my && o.hand.total() > 0) addTask("give", o.seat, g, "to", seat, "count", Math.min(2, o.hand.total()));
            }
            default -> throw new GameException("no_card");
        }
        returnProgress(p, card);
        log("playedProgress", "player", seat, "card", card);
        if (p.progress.size() > 4) addTask("progressDiscard", seat, ++groupSeq);
    }

    /**
     * Why a progress card would do nothing if played now (an error code the client shows), or null when
     * it can be played. It looks only at what every player can see (hand sizes, never their contents),
     * so the answer gives nothing away. The turn and phase are checked separately.
     */
    public String progressBlock(int seat, String card) {
        Player p = players[seat];
        int my = publicVP(seat);
        return switch (card) {
            case "inventor" -> anyIndex(b.hexes.size(), this::inventorOk, 2) ? null : "no_spot";
            case "crane" -> count(seat, CITY) == 0 ? "need_city"
                    : Arrays.stream(p.impr).allMatch(l -> l >= 5) ? "max_level" : null;
            case "engineer" -> walls(seat) >= MAX_WALLS ? "no_pieces"
                    : anyIndex(vOwner.length, v -> vOwner[v] == seat && vType[v] == CITY && !vWall[v], 1) ? null : "no_wall_spot";
            case "irrigation" -> harvestBlock(seat, "fields", Bag.GRAIN);
            case "mining" -> harvestBlock(seat, "mountains", Bag.ORE);
            case "medicine" -> count(seat, SETTLEMENT) == 0 ? "no_settlement"
                    : count(seat, CITY) >= MAX_CITIES ? "no_pieces"
                    : !p.hand.has(Bag.MEDICINE) ? "cant_afford" : null;
            case "roadBuilding" -> {
                boolean road = edgeCount(seat, ROAD) < MAX_ROADS && anyIndex(eOwner.length, e -> roadOk(seat, e), 1);
                boolean ship = sea && edgeCount(seat, SHIP) < MAX_SHIPS && anyIndex(eOwner.length, e -> shipOk(seat, e), 1);
                yield road || ship ? null : "no_road_spot";
            }
            case "smith" -> anyIndex(kOwner.length, v -> canPromote(seat, v), 1) ? null : "no_promote";
            case "commercialHarbor" -> p.hand.resources() == 0 ? "no_resources" : null;
            case "masterMerchant", "wedding" -> others(seat).stream()
                    .anyMatch(o -> publicVP(o.seat) > my && o.hand.total() > 0) ? null : "no_richer";
            case "saboteur" -> others(seat).stream()
                    .anyMatch(o -> publicVP(o.seat) >= my && o.hand.total() >= 2) ? null : "no_saboteur";
            case "merchant" -> anyIndex(b.hexes.size(), h -> merchantOk(seat, h), 1) ? null : "no_spot";
            case "bishop" -> barbarianAttacks == 0 ? "robber_asleep" : null;
            case "deserter" -> others(seat).stream().anyMatch(o -> knightsOf(o.seat) > 0) ? null : "no_enemy_knight";
            case "diplomat" -> anyIndex(eOwner.length, this::openRoad, 1) ? null : "no_open_road";
            case "intrigue" -> anyIndex(kOwner.length, v -> kOwner[v] >= 0 && kOwner[v] != seat && touchesOwnRoad(seat, v), 1)
                    ? null : "no_intrigue";
            case "spy" -> others(seat).stream().anyMatch(o -> !o.progress.isEmpty()) ? null : "no_progress";
            case "warlord" -> anyIndex(kOwner.length, v -> kOwner[v] == seat && !kActive[v], 1) ? null : "no_inactive";
            default -> null;
        };
    }

    /** Irrigation and Mining: nothing to take without a building on that terrain, or with the bank out of it. */
    private String harvestBlock(int seat, String terrain, int res) {
        boolean next = false;
        for (Board.Hex h : b.hexes) {
            if (!h.terrain.equals(terrain)) continue;
            for (int v : h.v) next |= vOwner[v] == seat;
        }
        if (!next) return "no_" + terrain;
        return bank.get(res) == 0 ? "bank_empty" : null;
    }

    /** Whether at least `atLeast` indices below size pass the test. */
    private static boolean anyIndex(int size, java.util.function.IntPredicate f, int atLeast) {
        int found = 0;
        for (int i = 0; i < size && found < atLeast; i++) if (f.test(i)) found++;
        return found >= atLeast;
    }

    private void harvest(int seat, String terrain, int res) {
        int got = 0;
        for (Board.Hex h : b.hexes) {
            if (!h.terrain.equals(terrain)) continue;
            boolean mine = false;
            for (int v : h.v) mine |= vOwner[v] == seat;
            if (mine) got += takeFromBank(players[seat], res, 2);
        }
        log("harvest", "player", seat, "res", Bag.NAMES[res], "count", got);
    }

    // =====================================================================================
    // Choices made by the affected player
    // =====================================================================================

    /** Card types a give task allows. */
    private static int[] giveRange(Task t) { return t.flag("commodities") ? new int[]{Bag.RESOURCES, Bag.SIZE} : new int[]{0, Bag.SIZE}; }

    int giveCount(Task t) {
        int[] r = giveRange(t);
        int have = 0;
        for (int c = r[0]; c < r[1]; c++) have += players[t.player].hand.get(c);
        return Math.min(t.num("count"), have);
    }

    private void giveCards(int seat, Bag cards) {
        Task t = activeTask(seat, "give");
        need(t != null, "not_now");
        int[] r = giveRange(t);
        for (int c = 0; c < Bag.SIZE; c++) need(cards.get(c) == 0 || (c >= r[0] && c < r[1]), "bad_pick");
        need(cards.total() == giveCount(t) && players[seat].hand.has(cards), "bad_pick");
        players[seat].hand.sub(cards);
        players[t.num("to")].hand.add(cards);
        pending.remove(t);
        log("gave", "player", seat, "to", t.num("to"), "count", cards.total());
        noteMoved(seat, t.num("to"), cards.toJson(), "give");
    }

    private void takeCards(int seat, Bag cards) {
        Task t = activeTask(seat, "take");
        need(t != null, "not_now");
        Player from = players[t.num("from")];
        need(cards.total() == Math.min(t.num("count"), from.hand.total()) && from.hand.has(cards), "bad_pick");
        from.hand.sub(cards);
        players[seat].hand.add(cards);
        pending.remove(t);
        log("took", "player", seat, "from", from.seat, "count", cards.total());
        noteMoved(from.seat, seat, cards.toJson(), "take");
    }

    private void takeProgress(int seat, String card) {
        Task t = activeTask(seat, "takeProgress");
        need(t != null, "not_now");
        Player from = players[t.num("from")];
        need(from.progress.contains(card), "no_card");
        from.progress.remove(card);
        players[seat].progress.add(card);
        pending.remove(t);
        log("tookProgress", "player", seat, "from", from.seat);
        note(List.of(seat), "card", "kind", "progress", "card", card, "from", from.seat);
        note(List.of(from.seat), "cardLost", "kind", "progress", "card", card, "to", seat);
        if (players[seat].progress.size() > 4) addTask("progressDiscard", seat, ++groupSeq);
    }

    /** Vertices the player may pick for a board-choice task; null when the task is not one. */
    public List<Integer> taskSpots(Task t) {
        int p = t.player;
        List<Integer> out = new ArrayList<>();
        switch (t.type) {
            case "removeKnight" -> { for (int v = 0; v < kOwner.length; v++) if (kOwner[v] == p) out.add(v); }
            case "placeKnight" -> { for (int v = 0; v < kOwner.length; v++) if (knightSpot(p, v)) out.add(v); }
            case "retreat" -> {
                for (Object o : (List<?>) t.data.get("options")) {
                    int v = ((Number) o).intValue();
                    if (kOwner[v] == -1 && vOwner[v] == -1) out.add(v);
                }
            }
            case "pillage", "metropolis" -> out.addAll(plainCities(p));
            default -> { return null; }
        }
        return out;
    }

    /**
     * Skipping is allowed where the rules make the move optional: placing a deserted knight is. A
     * displaced knight must retreat if it can (rulebook: "The owner ... must move this knight").
     */
    public static boolean canSkip(String type) { return type.equals("placeKnight"); }

    private void chooseSpot(int seat, String type, Integer v) {
        Task t = activeTask(seat, type);
        need(t != null, "not_now");
        List<Integer> spots = taskSpots(t);
        if (v == null) need(canSkip(type) || spots.isEmpty(), "bad_spot");
        else need(spots.contains(v), "bad_spot");
        pending.remove(t);
        if (v == null) { // skipped, or nothing left to choose from
            if (type.equals("retreat")) log("knightLost", "player", seat);
            return;
        }
        switch (type) {
            case "removeKnight" -> {
                int lvl = kLevel[v], by = t.num("by");
                boolean active = kActive[v];
                clearKnight(v);
                log("knightLost", "player", seat);
                updateLongest();
                // Rulebook (Deserter): same strength, or a basic knight when none of that strength is
                // left; it keeps the removed knight's status, so an active one may act at once.
                int lvlPlaced = knightsAt(by, lvl) < 2 ? lvl : knightsAt(by, 1) < 2 ? 1 : 0;
                if (lvlPlaced > 0) addTask("placeKnight", by, ++groupSeq, "level", lvlPlaced, "active", active);
            }
            case "placeKnight" -> {
                kOwner[v] = seat;
                kLevel[v] = t.num("level");
                kActive[v] = t.flag("active");
                updateLongest();
            }
            case "retreat" -> {
                kOwner[v] = seat;
                kLevel[v] = t.num("level");
                kActive[v] = t.flag("active");
                log("knightRetreated", "player", seat);
                updateLongest();
            }
            case "pillage" -> pillage(seat, v);
            case "metropolis" -> vMetro[v] = t.num("track");
            default -> throw new GameException("bad_action");
        }
    }

    int knightsOf(int p) {
        int c = 0;
        for (int o : kOwner) if (o == p) c++;
        return c;
    }

    /**
     * Takes a player out of the game. Their pieces and cards stay where they are, their open offers
     * close, and they can no longer win; the server plays their turns from now on.
     */
    public void retire(int seat) {
        if (out[seat]) return;
        out[seat] = true;
        offers.removeIf(o -> o.from == seat);
        log("left", "player", seat);
    }

    /** Whose move it is when no choice is pending: the special build player in that phase, else the current player. */
    public int turnHolder() {
        return phase.equals("specialBuild") && !sbQueue.isEmpty() ? sbQueue.get(0) : current;
    }

    /**
     * The plainest legal move for the turn holder when no choice is pending: place an opening piece,
     * roll, end the turn or pass the special build. Null when the phase needs no turn action.
     */
    public Map<String, Object> autoTurn(Random r) {
        Map<String, Object> a = new LinkedHashMap<>();
        switch (phase) {
            case "setup" -> {
                a.put("type", "build");
                if (setupStep.equals("settlement")) {
                    List<Integer> spots = new ArrayList<>();
                    for (int v = 0; v < b.vertices.size(); v++) if (setupSpot(v)) spots.add(v);
                    if (spots.isEmpty()) return null;
                    a.put("what", setupCity() && setupIdx >= n ? "city" : "settlement");
                    a.put("vertex", spots.get(r.nextInt(spots.size())));
                } else {
                    List<Integer> edges = new ArrayList<>();
                    for (int e = 0; e < b.edges.size(); e++) {
                        Board.Edge ed = b.edge(e);
                        if (eOwner[e] != -1 || (ed.a != setupVertex && ed.b != setupVertex)) continue;
                        if (b.edgeLand(e) || (sea && b.edgeSea(e) && !b.edgeTouchesHex(e, pirate))) edges.add(e);
                    }
                    if (edges.isEmpty()) return null;
                    int e = edges.get(r.nextInt(edges.size()));
                    a.put("what", b.edgeLand(e) ? "road" : "ship");
                    a.put("edge", e);
                }
            }
            case "roll" -> a.put("type", "roll");
            case "main" -> a.put("type", "endTurn");
            case "specialBuild" -> a.put("type", "sbPass");
            default -> { return null; }
        }
        return a;
    }

    /**
     * A legal action that resolves the task, chosen with the given random source. The server uses it
     * for players who are away or out of time; it never touches the game's own random generator.
     */
    public Map<String, Object> autoAction(Task t, Random r) {
        Player p = players[t.player];
        Map<String, Object> a = new LinkedHashMap<>();
        a.put("type", t.type);
        switch (t.type) {
            case "discard" -> a.put("cards", randomCards(p.hand, t.num("count"), 0, Bag.SIZE, r).toJson());
            case "pick" -> a.put("cards", randomCards(bank, Math.min(t.num("count"), bank.resources()), 0, Bag.RESOURCES, r).toJson());
            case "give" -> {
                int[] range = giveRange(t);
                a.put("cards", randomCards(p.hand, giveCount(t), range[0], range[1], r).toJson());
            }
            case "take" -> {
                Bag from = players[t.num("from")].hand;
                a.put("cards", randomCards(from, Math.min(t.num("count"), from.total()), 0, Bag.SIZE, r).toJson());
            }
            case "takeProgress" -> {
                List<String> cards = players[t.num("from")].progress;
                a.put("card", cards.get(r.nextInt(cards.size())));
            }
            case "progressDiscard" -> a.put("card", p.progress.get(r.nextInt(p.progress.size())));
            case "progressPick" -> {
                List<Integer> tracks = new ArrayList<>();
                for (int i = 0; i < 3; i++) if (!progressDecks.get(i).isEmpty()) tracks.add(i);
                a.put("track", tracks.isEmpty() ? 0 : tracks.get(r.nextInt(tracks.size())));
            }
            case "robber" -> {
                List<Integer> hexes = new ArrayList<>();
                if (t.flag("robber")) hexes.addAll(robberHexes(t.player));
                if (t.flag("pirate")) hexes.addAll(pirateHexes());
                int hex = hexes.get(r.nextInt(hexes.size()));
                a.put("hex", hex);
                List<Integer> vs = victims(hex, t.player);
                if (!vs.isEmpty()) a.put("victim", vs.get(r.nextInt(vs.size())));
            }
            case "caravanBid" -> a.put("cards", Map.of());
            case "caravanPlace" -> {
                List<Integer> o = caravanOptions();
                a.put("edge", o.get(r.nextInt(o.size())));
            }
            case "placePathKnight" -> {
                List<Integer> o = pathKnightSpots(t.flag("castle"));
                a.put("edge", o.get(r.nextInt(o.size())));
            }
            case "moveBarbarian" -> {
                List<Integer> from = barbarianSources();
                int f = from.get(r.nextInt(from.size()));
                List<Integer> to = new ArrayList<>(barbarianTargets());
                to.remove(Integer.valueOf(f));
                a.put("from", f);
                a.put("to", to.get(r.nextInt(to.size())));
            }
            case "captureBarbarian" -> {
                List<Integer> hexes = new ArrayList<>();
                for (int h = 0; h < barb.length; h++) if (barb[h] > 0) hexes.add(h);
                a.put("hex", hexes.get(r.nextInt(hexes.size())));
            }
            case "steal" -> {
                List<Integer> v = stealTargets(t.player);
                a.put("victim", v.isEmpty() ? -1 : v.get(r.nextInt(v.size())));
            }
            default -> {
                List<Integer> spots = taskSpots(t);
                if (spots == null) throw new IllegalStateException("No automatic choice for " + t.type);
                if (!spots.isEmpty() && !(canSkip(t.type) && t.type.equals("placeKnight")))
                    a.put("vertex", spots.get(r.nextInt(spots.size())));
            }
        }
        return a;
    }

    private static Bag randomCards(Bag from, int count, int lo, int hi, Random r) {
        Bag pool = from.copy(), out = new Bag();
        for (int i = 0; i < count; i++) {
            int c = pool.random(r, lo, hi);
            if (c < 0) break;
            pool.add(c, -1);
            out.add(c, 1);
        }
        return out;
    }

    // =====================================================================================
    // Traders & Barbarians scenarios: gold, Rivers, Caravans, Barbarian Attack
    // =====================================================================================

    boolean usesGold() { return rivers || ba; }

    private void addGold(Player p, int g) {
        if (g <= 0) return;
        p.gold += g;
        log("gold", "player", p.seat, "count", g);
        updateWealth();
    }

    /** Up to twice a turn, 2 gold buys any resource from the bank. */
    private void goldBuy(int seat, int res) {
        need(usesGold() && mainTurn(seat) && goldBuys < 2, "not_now");
        need(res >= 0 && res < Bag.RESOURCES && bank.get(res) > 0, "bad_param");
        Player p = players[seat];
        need(p.gold >= 2, "cant_afford");
        p.gold -= 2;
        goldBuys++;
        takeFromBank(p, res, 1);
        updateWealth();
        log("goldBuy", "player", seat, "res", Bag.NAMES[res]);
    }

    /** Rivers: the single richest player is the wealthiest settler; a tie for the lead removes the title. */
    void updateWealth() {
        if (!rivers) return;
        int max = -1, lead = -1, count = 0;
        for (Player p : players) {
            if (p.gold > max) { max = p.gold; lead = p.seat; count = 1; } else if (p.gold == max) count++;
        }
        wealthiest = count == 1 && max > 0 ? lead : -1;
    }

    /** Rivers: everyone tied for the fewest coins (zero included) is a poor settler. */
    public boolean poor(int p) {
        int min = Integer.MAX_VALUE;
        for (Player x : players) min = Math.min(min, x.gold);
        return players[p].gold == min;
    }

    void riverGoldForVertex(Player p, int v) {
        if (!rivers) return;
        for (int h : b.vertex(v).hexes) if (b.riverHex(h)) { addGold(p, 1); return; }
    }

    void riverGoldForEdge(Player p, int e) {
        if (!rivers || b.bridgeSites.contains(e)) return;
        for (int h : b.edge(e).hexes) if (b.riverHex(h)) { addGold(p, 1); return; }
    }

    // ---- Caravans ----

    int weight(int e) { return caravans && camel[e] ? 2 : 1; }

    int camelsAt(int v) {
        int c = 0;
        for (int e : b.vertex(v).edges) if (camel[e]) c++;
        return c;
    }

    /** Edges where the next camel may go: the first camel of a caravan points away from the oasis. */
    public List<Integer> caravanOptions() {
        List<Integer> out = new ArrayList<>();
        Board.Hex oasis = b.hex(b.center);
        Set<Integer> oasisEdges = new HashSet<>();
        for (int e : oasis.e) oasisEdges.add(e);
        for (int[] c : caravanList) {
            if (c[2] == 1) continue;
            for (int e : b.vertex(c[0]).edges)
                if (!camel[e] && !oasisEdges.contains(e) && b.edgeLand(e) && !out.contains(e)) out.add(e);
        }
        return out;
    }

    private void afterHomeBuilt(int seat) {
        if (caravans && seat == current && phase.equals("main")) builtHome = true;
        if (ba) landBarbarians();
    }

    private void caravanBid(int seat, Bag cards) {
        Task t = activeTask(seat, "caravanBid");
        need(t != null, "not_now");
        for (int c = 0; c < Bag.SIZE; c++) need(cards.get(c) == 0 || c == Bag.WOOL || c == Bag.GRAIN, "bad_pick");
        need(players[seat].hand.has(cards), "cant_afford");
        players[seat].hand.sub(cards);
        bank.add(cards);
        bids.put(seat, cards.total());
        pending.remove(t);
        log("bid", "player", seat, "count", cards.total());
        if (pending.stream().noneMatch(x -> x.type.equals("caravanBid"))) {
            int max = bids.values().stream().mapToInt(Integer::intValue).max().orElse(0);
            List<Integer> top = bids.entrySet().stream().filter(x -> x.getValue() == max).map(Map.Entry::getKey).toList();
            int decider = max > 0 && top.size() == 1 ? top.get(0) : current;
            addTask("caravanPlace", decider, ++groupSeq);
        }
    }

    private void caravanPlace(int seat, int e) {
        Task t = activeTask(seat, "caravanPlace");
        need(t != null, "not_now");
        need(caravanOptions().contains(e), "bad_spot");
        for (int[] c : caravanList) {
            if (c[2] == 1 || !b.vertex(c[0]).edges.contains(e)) continue;
            camel[e] = true;
            camelsLeft--;
            c[1]++;
            int head = b.edge(e).other(c[0]);
            c[0] = head;
            // Reaching another caravan's camels merges the two: both stop there.
            if (camelsAt(head) > 1) for (int[] o : caravanList) if (o[0] == head || o == c) o[2] = 1;
            break;
        }
        for (int[] c : caravanList) {
            boolean open = false;
            for (int x : b.vertex(c[0]).edges) open |= !camel[x] && b.edgeLand(x);
            if (!open) c[2] = 1;
        }
        pending.remove(t);
        log("camel", "player", seat);
        updateLongest();
        afterTurn();
    }

    // ---- Barbarian Attack ----

    /** A building with only conquered hexes (and sea) around it gives no points and no harbor. */
    boolean conqueredBuilding(int v) {
        if (!ba || vOwner[v] < 0) return false;
        boolean any = false;
        for (int h : b.vertex(v).hexes) {
            if (!b.land(h)) continue;
            if (!conquered[h]) return false;
            any = true;
        }
        return any;
    }

    /** After each settlement or city: three different rolls (7s ignored) each land a barbarian on that coast. */
    private void landBarbarians() {
        List<Integer> coast = b.coastal();
        Set<Integer> rolled = new HashSet<>();
        for (int tries = 0; rolled.size() < 3 && tries < 60; tries++) {
            int roll = !rigLanding.isEmpty() ? rigLanding.poll() : 2 + rng.nextInt(6) + rng.nextInt(6);
            if (roll == 7 || !rolled.add(roll)) continue;
            if (barbSupply <= 0) continue;
            Integer target = null;
            for (int h : coast) {
                Board.Hex x = b.hex(h);
                if (x.number != roll || conquered[h] || barb[h] >= 3) continue;
                if (target == null || barb[h] < barb[target]) target = h;
            }
            if (target == null) continue;
            barb[target]++;
            barbSupply--;
            if (barb[target] >= 3) {
                conquered[target] = true;
                log("conquered", "number", b.hex(target).number);
            }
        }
        log("barbariansLanded");
        updateHarbormaster();
    }

    private void baCard(int seat, String card) {
        log("baCard", "player", seat, "card", card);
        switch (card) {
            case "baKnighthood", "baBlackKnight" -> {
                if (pathKnightsOf(seat) < PATH_KNIGHTS && !pathKnightSpots(card.equals("baKnighthood")).isEmpty())
                    addTask("placePathKnight", seat, ++groupSeq, "castle", card.equals("baKnighthood"));
            }
            case "baTreason" -> {
                addGold(players[seat], 2);
                int g = ++groupSeq;
                addTask("moveBarbarian", seat, g);
                addTask("moveBarbarian", seat, ++groupSeq);
            }
            case "baIntrigue" -> {
                boolean any = false;
                for (int h : b.coastal()) any |= barb[h] > 0;
                if (any) addTask("captureBarbarian", seat, ++groupSeq);
                else if (!devDeck.isEmpty()) baCard(seat, devDeck.remove(devDeck.size() - 1));
            }
            default -> throw new GameException("no_card");
        }
    }

    int pathKnightsOf(int p) {
        int c = 0;
        for (int o : pk) if (o == p) c++;
        return c;
    }

    List<Integer> castleEdges() {
        List<Integer> out = new ArrayList<>();
        if (b.center >= 0) for (int e : b.hex(b.center).e) out.add(e);
        return out;
    }

    List<Integer> pathKnightSpots(boolean castle) {
        List<Integer> out = new ArrayList<>();
        if (castle) {
            for (int e : castleEdges()) if (pk[e] == -1) out.add(e);
        } else {
            for (int e = 0; e < pk.length; e++) if (pk[e] == -1 && b.edgeLand(e) && !castleEdges().contains(e)) out.add(e);
        }
        return out;
    }

    private void placePathKnight(int seat, int e) {
        Task t = activeTask(seat, "placePathKnight");
        need(t != null, "not_now");
        need(pathKnightSpots(t.flag("castle")).contains(e), "bad_spot");
        pk[e] = seat;
        pending.remove(t);
        log("pathKnightPlaced", "player", seat);
    }

    /** Paths a knight on edge `from` can reach this turn: up to 3 steps, or 5 for one grain. */
    public Map<Integer, Integer> pathKnightMoves(int from) {
        Map<Integer, Integer> dist = new LinkedHashMap<>();
        Deque<Integer> q = new ArrayDeque<>(List.of(from));
        Map<Integer, Integer> d = new HashMap<>(Map.of(from, 0));
        List<Integer> castle = castleEdges();
        while (!q.isEmpty()) {
            int e = q.poll();
            int de = d.get(e);
            if (de >= 5) continue;
            Board.Edge ed = b.edge(e);
            for (int v : new int[]{ed.a, ed.b})
                for (int x : b.vertex(v).edges) {
                    if (d.containsKey(x) || !b.edgeLand(x)) continue;
                    d.put(x, de + 1);
                    q.add(x);
                    if (pk[x] == -1 && !castle.contains(x)) dist.put(x, de + 1);
                }
        }
        return dist;
    }

    private void movePathKnight(int seat, int from, int to) {
        need(ba && mainTurn(seat), "not_now");
        need(from >= 0 && from < pk.length && pk[from] == seat && !pkMoved[from], "bad_spot");
        Integer dist = pathKnightMoves(from).get(to);
        need(dist != null, "bad_spot");
        if (dist > 3) pay(players[seat], Bag.of(Bag.GRAIN, 1));
        pk[from] = -1;
        pkMoved[from] = false;
        pk[to] = seat;
        pkMoved[to] = true;
        log("pathKnightMoved", "player", seat);
    }

    /** Knights may not stay on the castle at the end of a turn: they step to the nearest free path. */
    private void knightsLeaveCastle(int seat) {
        for (int e : castleEdges()) {
            if (pk[e] != seat) continue;
            Optional<Map.Entry<Integer, Integer>> best = pathKnightMoves(e).entrySet().stream().min(Map.Entry.comparingByValue());
            pk[e] = -1;
            best.ifPresent(x -> pk[x.getKey()] = seat);
        }
    }

    /** End of turn: a coastal hex is freed when its paths hold more knights than it has barbarians. */
    private void battles() {
        List<Integer> coast = new ArrayList<>(b.coastal());
        Board.Hex c = b.hex(b.center);
        coast.sort(Comparator.comparingDouble(h -> Math.atan2(b.hex(h).y - c.y, b.hex(h).x - c.x)));
        for (int h : coast) {
            int barbarians = barb[h];
            if (barbarians == 0) continue;
            Board.Hex hex = b.hex(h);
            int[] knights = new int[n];
            int total = 0;
            for (int e : hex.e) if (pk[e] >= 0) { knights[pk[e]]++; total++; }
            if (total <= barbarians) continue;
            List<Integer> involved = new ArrayList<>();
            for (int p = 0; p < n; p++) if (knights[p] > 0) involved.add(p);
            Map<Integer, Integer> dice = new HashMap<>();
            for (int p : involved) dice.put(p, rng.nextInt(6));
            if (barbarians < involved.size()) {
                // Not one for everybody: the highest rolls take a prisoner each, the others get 3 gold.
                List<Integer> order = byDice(involved, dice);
                for (int i = 0; i < order.size(); i++) {
                    if (i < barbarians) players[order.get(i)].prisoners++;
                    else addGold(players[order.get(i)], 3);
                }
            } else {
                // One each; any left over go to the most involved knights, a tie rolled off for 3 gold.
                for (int p : involved) players[p].prisoners++;
                int left = barbarians - involved.size();
                if (left > 0) {
                    int most = involved.stream().mapToInt(p -> knights[p]).max().orElse(0);
                    List<Integer> top = byDice(involved.stream().filter(p -> knights[p] == most).toList(), dice);
                    players[top.get(0)].prisoners += left;
                    for (int i = 1; i < top.size(); i++) addGold(players[top.get(i)], 3);
                }
            }
            barb[h] = 0;
            conquered[h] = false;
            log("barbariansDefeated", "number", hex.number, "count", barbarians);
            // Losses: a die picks a pair of opposite paths; knights there go home and pay out 3 gold.
            int pair = rng.nextInt(3);
            for (int e : new int[]{hex.e[pair], hex.e[pair + 3]}) {
                if (pk[e] < 0) continue;
                addGold(players[pk[e]], 3);
                log("pathKnightLost", "player", pk[e]);
                pk[e] = -1;
            }
        }
        updateHarbormaster();
    }

    /** Players ordered by their die, highest first; players who tie roll again among themselves. */
    private List<Integer> byDice(List<Integer> players, Map<Integer, Integer> dice) {
        List<Integer> sorted = new ArrayList<>(players);
        sorted.sort((x, y) -> dice.get(y) - dice.get(x));
        List<Integer> out = new ArrayList<>();
        for (int i = 0; i < sorted.size(); ) {
            int j = i;
            while (j < sorted.size() && dice.get(sorted.get(j)).equals(dice.get(sorted.get(i)))) j++;
            List<Integer> tied = sorted.subList(i, j);
            if (tied.size() == 1) out.add(tied.get(0));
            else {
                Map<Integer, Integer> again = new HashMap<>();
                for (int p : tied) again.put(p, rng.nextInt(6));
                out.addAll(byDice(tied, again));
            }
            i = j;
        }
        return out;
    }

    List<Integer> barbarianSources() {
        List<Integer> out = new ArrayList<>();
        for (int h : b.coastal()) if (barb[h] > 0) out.add(h);
        if (out.isEmpty() && barbSupply > 0) out.add(-1);
        return out;
    }

    List<Integer> barbarianTargets() {
        List<Integer> out = new ArrayList<>();
        for (int h : b.coastal()) if (!conquered[h] && barb[h] < 3) out.add(h);
        return out;
    }

    private void moveBarbarian(int seat, int from, int to) {
        Task t = activeTask(seat, "moveBarbarian");
        need(t != null, "not_now");
        need(barbarianSources().contains(from) && barbarianTargets().contains(to) && from != to, "bad_spot");
        if (from >= 0) {
            barb[from]--;
            if (barb[from] < 3) conquered[from] = false;
        } else barbSupply--;
        barb[to]++;
        if (barb[to] >= 3) conquered[to] = true;
        pending.remove(t);
        log("barbarianMoved", "player", seat);
    }

    private void captureBarbarian(int seat, int h) {
        Task t = activeTask(seat, "captureBarbarian");
        need(t != null, "not_now");
        need(h >= 0 && h < barb.length && barb[h] > 0, "bad_spot");
        barb[h]--;
        conquered[h] = false;
        players[seat].prisoners++;
        pending.remove(t);
        log("barbarianCaptured", "player", seat);
    }

    /** Barbarian Attack has no robber: on a 7 the roller takes a random resource from a player of their choice. */
    List<Integer> stealTargets(int seat) {
        List<Integer> out = new ArrayList<>();
        for (Player p : players) if (p.seat != seat && p.hand.resources() > 0) out.add(p.seat);
        return out;
    }

    private void stealTask(int seat, int victim) {
        Task t = activeTask(seat, "steal");
        need(t != null, "not_now");
        List<Integer> targets = stealTargets(seat);
        need(targets.isEmpty() || targets.contains(victim), "bad_target");
        pending.remove(t);
        if (targets.isEmpty()) return;
        int c = players[victim].hand.random(rng, 0, Bag.RESOURCES);
        players[victim].hand.add(c, -1);
        players[seat].hand.add(c, 1);
        log("stole", "player", seat, "from", victim);
        noteMoved(victim, seat, Map.of(Bag.NAMES[c], 1), "steal");
    }

    // =====================================================================================
    // Traders & Barbarians
    // =====================================================================================

    private void fishProduction(int sum) {
        int[] draws = new int[n];
        if (sum == 2 || sum == 3 || sum == 11 || sum == 12)
            for (Board.Hex h : b.hexes)
                if (h.terrain.equals("lake")) for (int v : h.v) if (vOwner[v] >= 0) draws[vOwner[v]] += vType[v];
        for (Board.Fishing f : b.fishing) {
            if (f.number() != sum) continue;
            Board.Edge ed = b.edge(f.edge());
            for (int v : new int[]{ed.a, ed.b}) if (vOwner[v] >= 0) draws[vOwner[v]] += vType[v];
        }
        for (int p = 0; p < n; p++) {
            if (draws[p] == 0) continue;
            for (int i = 0; i < draws[p]; i++) drawFish(p);
            log("fished", "player", p, "count", draws[p]);
        }
    }

    private void drawFish(int p) {
        if (fishDeck.isEmpty()) {
            fishDeck.addAll(fishDiscard);
            fishDiscard.clear();
            Collections.shuffle(fishDeck, rng);
        }
        if (fishDeck.isEmpty()) return;
        int f = fishDeck.remove(fishDeck.size() - 1);
        if (f == 0) {
            oldBoot = p;
            log("oldBoot", "player", p);
        } else players[p].fish.add(f);
    }

    /** Cheapest set of fish tokens worth at least cost, or null. */
    static List<Integer> fishPayment(List<Integer> fish, int cost) {
        int[] c = new int[4];
        for (int f : fish) c[f]++;
        int[] best = null;
        for (int x = 0; x <= c[1]; x++)
            for (int y = 0; y <= c[2]; y++)
                for (int z = 0; z <= c[3]; z++) {
                    int sum = x + 2 * y + 3 * z;
                    if (sum < cost) continue;
                    if (best == null || sum < best[3] || (sum == best[3] && x + y + z < best[0] + best[1] + best[2]))
                        best = new int[]{x, y, z, sum};
                }
        if (best == null) return null;
        List<Integer> out = new ArrayList<>();
        for (int k = 0; k < 3; k++) for (int i = 0; i < best[k]; i++) out.add(k + 1);
        return out;
    }

    private void spendFish(int seat, int cost, Map<String, Object> a) {
        need(s.fishermen && mainTurn(seat), "not_now");
        need(List.of(2, 3, 4, 5, 7).contains(cost), "bad_param");
        Player p = players[seat];
        List<Integer> payment = fishPayment(p.fish, cost);
        need(payment != null, "not_enough_fish");
        int target = -1, res = -1, track = -1;
        switch (cost) {
            case 2 -> need(robber >= 0, "bad_param");
            case 3 -> {
                target = num(a, "player");
                need(target >= 0 && target < n && target != seat && players[target].hand.resources() > 0, "bad_target");
            }
            case 4 -> {
                res = num(a, "res");
                need(res >= 0 && res < Bag.RESOURCES && bank.get(res) > 0, "bad_param");
            }
            case 5 -> need(edgeCount(seat, ROAD) < MAX_ROADS, "no_pieces");
            case 7 -> {
                if (ck) {
                    track = num(a, "track");
                    need(track >= 0 && track < 3 && !progressDecks.get(track).isEmpty(), "deck_empty");
                } else need(!devDeck.isEmpty(), "deck_empty");
            }
        }
        for (int f : payment) p.fish.remove(Integer.valueOf(f));
        fishDiscard.addAll(payment);
        log("fishSpent", "player", seat, "cost", cost);
        switch (cost) {
            case 2 -> robber = -1;
            case 3 -> {
                int c = players[target].hand.random(rng, 0, Bag.RESOURCES);
                players[target].hand.add(c, -1);
                p.hand.add(c, 1);
                noteMoved(target, seat, Map.of(Bag.NAMES[c], 1), "steal");
            }
            case 4 -> takeFromBank(p, res, 1);
            case 5 -> freeRoads++;
            case 7 -> {
                if (ck) drawProgress(seat, track, ++groupSeq);
                else {
                    String card = devDeck.remove(devDeck.size() - 1);
                    p.devNew.add(card);
                    noteCard(seat, "dev", card);
                }
            }
        }
    }

    private void giveBoot(int seat, int to) {
        need(oldBoot == seat && mainTurn(seat), "not_now");
        need(to >= 0 && to < n && to != seat && publicVP(to) >= publicVP(seat), "bad_target");
        oldBoot = to;
        log("bootGiven", "player", seat, "to", to);
    }

    private void applyEvent(String ev) {
        log("event", "card", ev);
        int g = ++groupSeq;
        switch (ev) {
            case "plentiful" -> { for (int p = 0; p < n; p++) addTask("pick", p, g, "count", 1, "reason", "event"); }
            case "goodNeighbors" -> {
                for (int p = 0; p < n; p++)
                    if (players[p].hand.total() > 0) addTask("give", p, g, "to", (p + 1) % n, "count", 1);
            }
            case "tournament" -> {
                int[] str = new int[n];
                for (int p = 0; p < n; p++) str[p] = knightStrength(p);
                rewardMax(str, g);
            }
            case "calmSea" -> {
                int[] h = new int[n];
                for (Board.Vertex v : b.vertices) if (v.harbor >= 0 && vOwner[v.id] >= 0) h[vOwner[v.id]]++;
                rewardMax(h, g);
            }
            case "tradeAdvantage" -> {
                if (longestRoad >= 0) {
                    int victim = mostCards(longestRoad);
                    if (victim >= 0) steal(victim, longestRoad);
                }
            }
            case "neighborly" -> {
                int hi = uniqueExtreme(true), lo = uniqueExtreme(false);
                if (hi >= 0 && lo >= 0 && hi != lo) steal(hi, lo);
            }
            case "conflict" -> {
                int holder = ck ? uniqueMax(this::knightStrength) : largestArmy;
                if (holder >= 0) {
                    int victim = mostCards(holder);
                    if (victim >= 0) steal(victim, holder);
                }
            }
            default -> {}
        }
    }

    private int knightStrength(int p) {
        if (!ck) return players[p].knightsPlayed;
        int s = 0;
        for (int v = 0; v < kOwner.length; v++) if (kOwner[v] == p && kActive[v]) s += kLevel[v];
        return s;
    }

    private void rewardMax(int[] score, int g) {
        int max = Arrays.stream(score).max().orElse(0);
        if (max <= 0) return;
        for (int p = 0; p < n; p++) if (score[p] == max) addTask("pick", p, g, "count", 1, "reason", "event");
    }

    private int uniqueMax(java.util.function.IntUnaryOperator f) {
        int best = -1, max = 0;
        boolean tie = false;
        for (int p = 0; p < n; p++) {
            int v = f.applyAsInt(p);
            if (v > max) { max = v; best = p; tie = false; } else if (v == max && v > 0) tie = true;
        }
        return tie ? -1 : best;
    }

    private int uniqueExtreme(boolean high) {
        return uniqueMax(p -> high ? publicVP(p) : 100 - publicVP(p));
    }

    private int mostCards(int except) {
        int best = -1, max = 0;
        for (int p = 0; p < n; p++)
            if (p != except && players[p].hand.total() > max) { max = players[p].hand.total(); best = p; }
        return best;
    }

    // =====================================================================================
    // Scoring
    // =====================================================================================

    public int publicVP(int p) {
        int vp = 0;
        for (int v = 0; v < vOwner.length; v++) {
            if (vOwner[v] != p || conqueredBuilding(v)) continue;
            vp += vType[v];
            if (caravans && camelsAt(v) >= 2) vp++;
        }
        if (rivers && wealthiest == p) vp++;
        if (rivers && poor(p)) vp -= 2;
        if (ba) vp += players[p].prisoners / 2;
        for (int t = 0; t < 3; t++) if (metroOwner[t] == p) vp += 2;
        if (largestArmy == p) vp += 2;
        if (longestRoad == p) vp += 2;
        if (harbormaster == p) vp += 2;
        if (merchantOwner == p) vp += 1;
        Player pl = players[p];
        return vp + pl.defenderVP + pl.progressVP + pl.islandVP;
    }

    public int totalVP(int p) { return publicVP(p) + players[p].hiddenVP(); }

    public int target(int p) { return s.target() + (oldBoot == p ? 1 : 0); }

    private void checkWin(int p) {
        if (winner >= 0 || phase.equals("setup") || out[p]) return;
        if (totalVP(p) >= target(p)) {
            winner = p;
            phase = "over";
            pending.clear();
            log("won", "player", p);
        }
    }

    void updateLargestArmy() {
        for (int p = 0; p < n; p++) {
            int k = players[p].knightsPlayed;
            if (k >= 3 && (largestArmy < 0 || k > players[largestArmy].knightsPlayed)) largestArmy = p;
        }
    }

    void updateLongest() {
        for (int p = 0; p < n; p++) roadLen[p] = longestRoute(p);
        longestRoad = award(roadLen, longestRoad, 5);
    }

    void updateHarbormaster() {
        if (!s.harbormaster) return;
        int[] pts = new int[n];
        for (Board.Vertex v : b.vertices) if (v.harbor >= 0 && vOwner[v.id] >= 0) pts[vOwner[v.id]] += vType[v.id];
        harbormaster = award(pts, harbormaster, 3);
    }

    /** Holder keeps a title while still tied for the lead; otherwise a unique leader takes it. */
    private int award(int[] score, int holder, int min) {
        int max = Arrays.stream(score).max().orElse(0);
        if (holder >= 0 && score[holder] >= max && score[holder] >= min) return holder;
        int lead = -1, count = 0;
        for (int p = 0; p < n; p++) if (score[p] == max) { lead = p; count++; }
        return max >= min && count == 1 ? lead : -1;
    }

    public int longestRoute(int p) {
        boolean[] used = new boolean[b.edges.size()];
        int best = 0;
        for (Board.Vertex v : b.vertices) {
            for (int e : v.edges) {
                if (eOwner[e] != p) continue;
                used[e] = true;
                best = Math.max(best, weight(e) + routeFrom(p, b.edge(e).other(v.id), kind(e), used));
                used[e] = false;
            }
        }
        return best;
    }

    private int routeFrom(int p, int v, int fromType, boolean[] used) {
        if ((vOwner[v] != -1 && vOwner[v] != p) || (kOwner[v] != -1 && kOwner[v] != p)) return 0;
        int best = 0;
        for (int e : b.vertex(v).edges) {
            if (used[e] || eOwner[e] != p) continue;
            if (kind(e) != fromType && vOwner[v] != p) continue;
            used[e] = true;
            best = Math.max(best, weight(e) + routeFrom(p, b.edge(e).other(v), kind(e), used));
            used[e] = false;
        }
        return best;
    }

    // =====================================================================================
    // Helpers
    // =====================================================================================

    int count(int p, int type) {
        int c = 0;
        for (int v = 0; v < vOwner.length; v++) if (vOwner[v] == p && vType[v] == type) c++;
        return c;
    }

    int edgeCount(int p, int type) {
        int c = 0;
        for (int e = 0; e < eOwner.length; e++) if (eOwner[e] == p && eType[e] == type) c++;
        return c;
    }

    /** Cards a player may hold when a 7 is rolled without discarding half: 7, plus 2 per city wall. */
    int handLimit(int p) { return 7 + (ck ? 2 * walls(p) : 0); }

    int walls(int p) {
        int c = 0;
        for (int v = 0; v < vOwner.length; v++) if (vOwner[v] == p && vWall[v]) c++;
        return c;
    }

    int knightsAt(int p, int level) {
        int c = 0;
        for (int v = 0; v < kOwner.length; v++) if (kOwner[v] == p && kLevel[v] == level) c++;
        return c;
    }

    List<Player> others(int seat) {
        List<Player> out = new ArrayList<>();
        for (int i = 1; i < n; i++) out.add(players[(seat + i) % n]);
        return out;
    }

    private void pay(Player p, Bag cost) {
        need(p.hand.has(cost), "cant_afford");
        p.hand.sub(cost);
        bank.add(cost);
    }

    int takeFromBank(Player p, int r, int c) {
        int k = Math.min(c, bank.get(r));
        p.hand.add(r, k);
        bank.add(r, -k);
        return k;
    }

    private static int transfer(Player from, Player to, int r, int c) {
        int k = Math.min(c, from.hand.get(r));
        from.hand.add(r, -k);
        to.hand.add(r, k);
        return k;
    }

    private boolean validHex(int h) { return h >= 0 && h < b.hexes.size(); }
    private boolean validVertex(int v) { return v >= 0 && v < vOwner.length; }
    private boolean validEdge(int e) { return e >= 0 && e < eOwner.length; }

    private void note(List<Integer> to, String k, Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", ++noteSeq);
        m.put("k", k);
        for (int i = 0; i < kv.length; i += 2) if (kv[i + 1] != null) m.put((String) kv[i], kv[i + 1]);
        notes.add(new Note(noteSeq, to, m));
        if (notes.size() > 40) notes.remove(0);
    }

    /** Cards that went from one player to another out of sight of the rest. */
    private void noteMoved(int from, int to, Map<String, ?> cards, String how) {
        if (!cards.isEmpty()) note(List.of(from, to), "moved", "from", from, "to", to, "cards", cards, "how", how);
    }

    private void noteCard(int seat, String kind, String card) {
        note(List.of(seat), "card", "kind", kind, "card", card);
    }

    /** The notes one seat may see, oldest first. */
    public List<Map<String, Object>> notesFor(int seat) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Note n : notes) if (n.to().contains(seat)) out.add(n.data());
        return out;
    }

    void log(String k, Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", ++logSeq);
        m.put("k", k);
        for (int i = 0; i < kv.length; i += 2) if (kv[i + 1] != null) m.put((String) kv[i], kv[i + 1]);
        log.add(m);
        if (log.size() > 150) log.remove(0);
    }

    static void need(boolean ok, String code) { if (!ok) throw new GameException(code); }

    static String str(Map<String, Object> a, String k) {
        Object o = a.get(k);
        if (!(o instanceof String s)) throw new GameException("bad_param");
        return s;
    }

    static int num(Map<String, Object> a, String k) {
        Object o = a.get(k);
        if (!(o instanceof Number x)) throw new GameException("bad_param");
        return x.intValue();
    }

    static Integer optNum(Map<String, Object> a, String k) {
        return a.get(k) instanceof Number x ? x.intValue() : null;
    }

    static List<Integer> intList(Map<String, Object> a, String k) {
        if (!(a.get(k) instanceof List<?> l)) throw new GameException("bad_param");
        List<Integer> out = new ArrayList<>();
        for (Object o : l) {
            if (!(o instanceof Number x)) throw new GameException("bad_param");
            out.add(x.intValue());
        }
        return out;
    }
}
