package com.hearthlands.lobby;

import com.hearthlands.bot.Brain;
import com.hearthlands.bot.Level;
import com.hearthlands.game.Game;
import com.hearthlands.game.GameException;
import com.hearthlands.game.GameView;
import com.hearthlands.game.MapGen;
import com.hearthlands.game.Settings;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.security.SecureRandom;
import java.util.*;

/**
 * A table of up to 6 players sharing one game. All methods are synchronized on the room.
 * <p>
 * The room is event-sourced: every change is an event that {@link #apply} replays onto the state,
 * and {@link #commit} also appends it to the {@link Store}. Loading a room replays its events,
 * which works because the game engine is deterministic for a given seed and action list.
 */
public final class Room implements Table {
    private static final Logger log = LoggerFactory.getLogger(Room.class);
    public static final int MAX_SEATS = 6;
    static final int VERSION = 1;
    private static final List<String> COLORS = List.of("red", "blue", "orange", "green", "purple", "brown");
    private static final SecureRandom RNG = new SecureRandom();
    private static final long DAY = 24 * 3600_000L;
    /** A player who has been disconnected this long gets their choices made for them. */
    private static final long AWAY_GRACE_MS = 15_000;
    /** A host who has been disconnected this long hands the room to the first player still here. */
    static final long HOST_GRACE_MS = 30_000;
    /** Computer players take these in order, skipping names already at the table. */
    private static final List<String> BOT_NAMES = List.of("Pip", "Mossy", "Tumble", "Bramble", "Juniper", "Fern", "Hazel");
    /** A computer player takes this long over a move, and up to as long again. */
    static final long BOT_PAUSE_MS = 1000;

    static final class Seat {
        String name, color;
        final String token;
        Connection conn;
        long offlineSince = System.currentTimeMillis();
        /** Removed from a game in progress by the host: the seat stays, the server plays it. */
        boolean out;
        /** How well the computer plays this seat, or null for a person's. Nobody is ever sent its token. */
        Level bot;
        /** The computer's head for the current game, and when its next move is due (0 = none is). Not persisted. */
        Brain brain;
        long readyAt;

        Seat(String name, String color, String token, Level bot) {
            this.name = name;
            this.color = color;
            this.token = token;
            this.bot = bot;
        }

        /** Whether a person is here; a computer player never counts as one. */
        boolean online() { return conn != null && conn.isOpen(); }
    }

    final String code;
    private final Store store;
    private final List<Seat> seats = new ArrayList<>();
    private final List<Map<String, Object>> chat = new ArrayList<>();
    private Settings settings = new Settings();
    private Game game;
    private int host;
    private int chatSeq;
    volatile long lastActive = System.currentTimeMillis();
    /** When each pending choice was first seen, for the choice timer. Not persisted. */
    private final Map<Game.Task, Long> taskSeen = new IdentityHashMap<>();
    /** When each open trade offer was first seen, by offer id: its clock (see Settings.offerTimeout). */
    private final Map<Integer, Long> offerSeen = new HashMap<>();
    private final Random autoRng = new Random();
    private String previewKey;
    private Map<String, Object> preview;

    private Room(String code, Store store) {
        this.code = code;
        this.store = store;
    }

    static Room create(String code, Store store) {
        Room r = new Room(code, store);
        r.commit(event("room", "v", VERSION, "code", code));
        return r;
    }

    /** Rebuilds a room from its stored events. Throws if the events no longer replay. */
    static Room load(String code, List<Map<String, Object>> events, Store store) {
        Room r = new Room(code, store);
        for (Map<String, Object> e : events) r.apply(e);
        return r;
    }

    synchronized boolean idle() { return seats.stream().noneMatch(Seat::online); }

    /** The game in progress, or null; for tests in this package. */
    synchronized Game game() { return game; }

    /** How long an idle room is kept: short for lobbies and finished games, longer for games in progress. */
    synchronized long ttl() { return game == null || game.winner >= 0 ? DAY : 7 * DAY; }

    // ---------------------------------------------------------------- events

    private static Map<String, Object> event(String type, Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("e", type);
        for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        return m;
    }

    /** Applies then persists; nothing is stored when the event is rejected. */
    private void commit(Map<String, Object> e) {
        apply(e);
        store.append(code, e);
    }

    @SuppressWarnings("unchecked")
    private void apply(Map<String, Object> e) {
        switch (String.valueOf(e.get("e"))) {
            case "room" -> { }
            case "join" -> {
                Seat s = new Seat((String) e.get("name"), (String) e.get("color"), (String) e.get("token"), Level.of(e.get("bot")));
                seats.add(s);
                // Only computers were left: the first person back runs the room.
                if (s.bot == null && seats.get(host).bot != null) host = seats.size() - 1;
            }
            case "bot" -> byToken((String) e.get("token")).bot = Level.of(e.get("level"));
            case "leave" -> {
                Seat s = byToken((String) e.get("token"));
                int idx = seats.indexOf(s);
                seats.remove(s);
                if (host == idx) host = firstPerson();
                else if (host > idx) host--;
            }
            case "kick" -> {
                Seat s = byToken((String) e.get("token"));
                s.out = true;
                game.retire(seats.indexOf(s));
            }
            case "host" -> host = seats.indexOf(byToken((String) e.get("token")));
            case "color" -> byToken((String) e.get("token")).color = (String) e.get("color");
            case "rename" -> byToken((String) e.get("token")).name = (String) e.get("name");
            case "settings" -> settings = Settings.fromJson((Map<String, Object>) e.get("settings"));
            case "start" -> {
                game = new Game(settings, seats.size(), ((Number) e.get("seed")).longValue());
                offerSeen.clear();
                for (Seat s : seats) s.brain = null;
            }
            case "expire" -> game.expireOffer(((Number) e.get("id")).intValue());
            case "restart" -> {
                game = null;
                offerSeen.clear();
                // Players taken out of the last game are not part of the next one.
                Seat h = seats.get(host);
                seats.removeIf(s -> s.out);
                host = Math.max(0, seats.indexOf(h));
            }
            case "act" -> game.act(((Number) e.get("seat")).intValue(), (Map<String, Object>) e.get("a"));
            case "chat" -> {
                chat.add(Map.of("id", ++chatSeq, "seat", ((Number) e.get("seat")).intValue(), "text", e.get("text")));
                if (chat.size() > 80) chat.remove(0);
            }
            default -> throw new IllegalStateException("Unknown event " + e.get("e"));
        }
    }

    /** The first seat a person has, or 0 when there is none. */
    private int firstPerson() {
        for (int i = 0; i < seats.size(); i++) if (seats.get(i).bot == null) return i;
        return 0;
    }

    private Seat byToken(String token) {
        for (Seat s : seats) if (s.token.equals(token)) return s;
        throw new IllegalStateException("Unknown seat");
    }

    // ---------------------------------------------------------------- connections

    synchronized void join(Connection conn, String name, String token) {
        lastActive = System.currentTimeMillis();
        Seat seat = token == null ? null : seats.stream().filter(s -> s.token.equals(token) && s.bot == null).findFirst().orElse(null);
        if (seat != null && seat.out) { error(conn, "kicked"); return; }
        if (seat == null) {
            if (game != null) { error(conn, "game_started"); return; }
            if (seats.size() >= MAX_SEATS) { error(conn, "room_full"); return; }
            String newToken = newToken();
            commit(event("join", "name", cleanName(name, seats.size()), "color", freeColor(), "token", newToken));
            seat = byToken(newToken);
        } else if (seat.conn != null && seat.conn != conn) {
            // The same seat opened somewhere else (another tab or device): tell the old page, so it
            // stops reconnecting and taking the seat back.
            seat.conn.send("{\"t\":\"replaced\"}");
            seat.conn.close();
        }
        seat.conn = conn;
        seat.offlineSince = 0;
        conn.send(Json.write(Map.of("t", "joined", "code", code, "token", seat.token)));
        broadcast();
    }

    @Override
    public synchronized void leave(Connection conn) {
        Seat s = seatOf(conn);
        if (s == null) return;
        s.conn = null;
        if (game == null) commit(event("leave", "token", s.token));
        broadcast();
    }

    @Override
    public synchronized void disconnect(Connection conn) {
        Seat s = seatOf(conn);
        if (s != null && s.conn == conn) {
            s.conn = null;
            s.offlineSince = System.currentTimeMillis();
            broadcast();
        }
    }

    @SuppressWarnings("unchecked")
    @Override
    public synchronized void handle(Connection conn, Map<String, Object> msg) {
        lastActive = System.currentTimeMillis();
        Seat s = seatOf(conn);
        if (s == null) { error(conn, "not_joined"); return; }
        int idx = seats.indexOf(s);
        boolean isHost = idx == host;
        switch (String.valueOf(msg.get("t"))) {
            case "settings" -> {
                if (!isHost || game != null) { error(conn, "host_only"); return; }
                Settings next = Settings.fromJson((Map<String, Object>) msg.get("settings"));
                commit(event("settings", "settings", next.toJson()));
            }
            case "color" -> {
                String c = String.valueOf(msg.get("color"));
                if (game != null || !COLORS.contains(c) || seats.stream().anyMatch(o -> o.color.equals(c))) return;
                commit(event("color", "token", s.token, "color", c));
            }
            case "rename" -> {
                if (game == null) commit(event("rename", "token", s.token, "name", cleanName(String.valueOf(msg.get("name")), idx)));
            }
            case "addBot" -> {
                if (!isHost || game != null) { error(conn, "host_only"); return; }
                if (seats.size() >= MAX_SEATS) { error(conn, "room_full"); return; }
                Level level = Level.of(msg.get("level"));
                commit(event("join", "name", botName(), "color", freeColor(), "token", newToken(), "bot", (level == null ? Level.NORMAL : level).id));
            }
            case "botLevel" -> {
                if (!isHost || game != null) { error(conn, "host_only"); return; }
                int target = msg.get("seat") instanceof Number n ? n.intValue() : -1;
                Level level = Level.of(msg.get("level"));
                if (target < 0 || target >= seats.size() || seats.get(target).bot == null || level == null) { error(conn, "bad_param"); return; }
                if (seats.get(target).bot == level) return;
                commit(event("bot", "token", seats.get(target).token, "level", level.id));
            }
            case "start" -> {
                if (!isHost || game != null) { error(conn, "host_only"); return; }
                if (seats.size() < 2) { error(conn, "need_players"); return; }
                commit(event("start", "seed", RNG.nextLong()));
            }
            case "restart" -> {
                if (!isHost || game == null || game.winner < 0) { error(conn, "host_only"); return; }
                commit(event("restart"));
            }
            case "act" -> {
                if (game == null) { error(conn, "not_started"); return; }
                if (!(msg.get("a") instanceof Map<?, ?> a)) { error(conn, "bad_param"); return; }
                try {
                    commit(event("act", "seat", idx, "a", a));
                } catch (GameException e) {
                    error(conn, e.getMessage());
                    return;
                } catch (ClassCastException | NullPointerException | IndexOutOfBoundsException e) {
                    error(conn, "bad_param");
                    return;
                }
            }
            case "chat" -> {
                String text = String.valueOf(msg.get("text")).strip();
                if (text.isEmpty()) return;
                if (text.length() > 240) text = text.substring(0, 240);
                commit(event("chat", "seat", idx, "text", text));
            }
            case "kick" -> {
                if (!isHost) { error(conn, "host_only"); return; }
                int target = msg.get("seat") instanceof Number n ? n.intValue() : -1;
                if (target < 0 || target >= seats.size() || target == idx || seats.get(target).out) { error(conn, "bad_param"); return; }
                kick(seats.get(target));
            }
            case "leave" -> { leave(conn); return; }
            default -> { return; }
        }
        broadcast();
    }

    /**
     * The host takes a player off the table. In the lobby the seat simply goes; in a game the seat
     * stays (its pieces and cards are part of the board) and the server plays it from then on.
     * Either way the player's page is told, and their token no longer gets them back in.
     */
    private void kick(Seat target) {
        Connection c = target.conn;
        target.conn = null;
        if (game == null) commit(event("leave", "token", target.token));
        else commit(event("kick", "token", target.token));
        if (c != null) c.send("{\"t\":\"kicked\"}");
    }

    /**
     * Called every second: hands the room on when the host is gone, plays the turns and choices of
     * players taken out of the game, and makes overdue choices (and those of players who are away).
     * Every move is logged like any other action, so a restart replays it.
     */
    synchronized void tick(long now) {
        if (moveHost(now)) broadcast();
        if (game == null || game.winner >= 0) {
            taskSeen.clear();
            return;
        }
        // Nobody left to watch: wait rather than play a table of empty seats.
        if (deserted()) return;
        taskSeen.keySet().removeIf(t -> game.pending.stream().noneMatch(p -> p == t));
        int group = game.activeGroup();
        for (Game.Task t : List.copyOf(game.pending)) {
            if (t.group != group) continue;
            long seen = taskSeen.computeIfAbsent(t, k -> now);
            Seat s = seats.get(t.player);
            boolean away = s.bot == null && !s.online() && now - s.offlineSince > AWAY_GRACE_MS;
            boolean late = game.s.taskTimeout > 0 && now - seen > game.s.taskTimeout * 1000L;
            if (!s.out && !away && !late) continue;
            autoAct(t.player, game.autoAction(t, autoRng));
            return;
        }
        if (expireOffers(now)) return;
        if (game.pending.isEmpty() && seats.get(game.turnHolder()).out) {
            Map<String, Object> a = game.autoTurn(autoRng);
            if (a != null) autoAct(game.turnHolder(), a);
        }
    }

    /** Whether nobody is left to watch: no person online who is still in the game. */
    private boolean deserted() { return seats.stream().noneMatch(s -> s.online() && !s.out); }

    /**
     * Called a few times a second: makes the next move of a computer player whose time has come, at most
     * one per call. The move goes through the same door as a player's and is stored like one, so a
     * restart replays it without thinking again. Like the timers, computers wait while nobody watches.
     */
    synchronized void playBots(long now) {
        if (game == null || game.winner >= 0) return;
        boolean paused = deserted();
        for (int i = 0; i < seats.size(); i++) {
            Seat s = seats.get(i);
            if (s.bot == null || s.out) continue;
            if (paused || !wanted(i)) { s.readyAt = 0; continue; }
            if (s.readyAt == 0) s.readyAt = now + BOT_PAUSE_MS + autoRng.nextInt((int) BOT_PAUSE_MS);
            if (now < s.readyAt) continue;
            s.readyAt = 0;
            if (botMove(i, s, now)) return;
            // Its own offer is on the table: look again soon.
            s.readyAt = now + 500;
        }
    }

    /** Whether the game waits for this seat: a choice to make, its turn, or an offer to answer. */
    private boolean wanted(int seat) {
        if (!game.pending.isEmpty()) return game.activeTask(seat, null) != null;
        if (game.turnHolder() == seat) return true;
        for (Game.Offer o : game.offers)
            if (!o.expired && o.from != seat && (o.to == -1 || o.to == seat) && !o.responses.containsKey(seat)) return true;
        return false;
    }

    /**
     * Lets a computer player move; false when it chose to wait. It is given only what a person in its
     * seat would be sent. Should its move be refused, the seat makes the plainest legal move instead.
     */
    private boolean botMove(int seat, Seat s, long now) {
        try {
            if (s.brain == null) s.brain = new Brain(s.bot, game.s, autoRng.nextLong());
            Map<String, Object> a = s.brain.decide(GameView.view(game, seat), now);
            if (a == null) return false;
            commit(event("act", "seat", seat, "a", a));
            broadcast();
        } catch (RuntimeException e) {
            log.warn("Computer player's move refused in room {} ({}, turn {}): {}", code, game.phase, game.turnNo, e.toString());
            Map<String, Object> a = plainMove(seat);
            if (a != null) autoAct(seat, a);
            else s.readyAt = now + 5 * BOT_PAUSE_MS;
        }
        return true;
    }

    /** The plainest move that keeps the game going for this seat, or null when nothing is asked of it. */
    private Map<String, Object> plainMove(int seat) {
        Game.Task t = game.activeTask(seat, null);
        if (t != null) return game.autoAction(t, autoRng);
        if (!game.pending.isEmpty()) return null;
        for (Game.Offer o : game.offers)
            if (!o.expired && o.from != seat && (o.to == -1 || o.to == seat) && !o.responses.containsKey(seat))
                return new LinkedHashMap<>(Map.of("type", "respond", "id", o.id, "accept", false));
        return game.turnHolder() == seat ? game.autoTurn(autoRng) : null;
    }

    /** An open offer's clock: from when the room first saw it. */
    private long offerStart(Game.Offer o, long now) {
        return offerSeen.computeIfAbsent(o.id, k -> now);
    }

    /** Closes the first trade offer whose time is up. Logged like any move, so a restart replays it. */
    private boolean expireOffers(long now) {
        offerSeen.keySet().removeIf(id -> game.offers.stream().noneMatch(o -> o.id == id && !o.expired));
        if (game.s.offerTimeout <= 0) return false;
        for (Game.Offer o : List.copyOf(game.offers)) {
            if (o.expired || now - offerStart(o, now) < game.s.offerTimeout * 1000L) continue;
            try {
                commit(event("expire", "id", o.id));
            } catch (RuntimeException e) {
                log.warn("Offer expiry failed in room {}: {}", code, e.toString());
            }
            broadcast();
            return true;
        }
        return false;
    }

    private void autoAct(int seat, Map<String, Object> a) {
        try {
            commit(event("act", "seat", seat, "a", a, "auto", true));
        } catch (RuntimeException e) {
            log.warn("Automatic move failed in room {}: {}", code, e.toString());
        }
        broadcast();
    }

    /** When the host has been away for a while (or was taken out), the first player still here becomes host. */
    private boolean moveHost(long now) {
        if (seats.isEmpty()) return false;
        Seat h = seats.get(host);
        if (!h.out && h.bot == null && (h.online() || now - h.offlineSince < HOST_GRACE_MS)) return false;
        for (Seat s : seats) {
            if (s != h && s.online() && !s.out) {
                commit(event("host", "token", s.token));
                return true;
            }
        }
        return false;
    }

    private void broadcast() {
        for (int i = 0; i < seats.size(); i++) {
            Seat s = seats.get(i);
            if (s.online()) s.conn.send(Json.write(state(i)));
        }
    }

    private Map<String, Object> state(int seat) {
        List<Object> list = new ArrayList<>();
        for (Seat s : seats) {
            Map<String, Object> m = new LinkedHashMap<>(Map.of("name", s.name, "color", s.color, "online", s.bot != null || s.online(), "out", s.out));
            if (s.bot != null) m.put("bot", s.bot.id);
            list.add(m);
        }
        Map<String, Object> room = new LinkedHashMap<>();
        room.put("code", code);
        room.put("host", host);
        room.put("seats", list);
        room.put("settings", settings.toJson());
        room.put("started", game != null);
        if (game == null) room.put("preview", preview());
        if (game != null && game.s.taskTimeout > 0 && !game.pending.isEmpty()) {
            long now = System.currentTimeMillis();
            Map<String, Object> timers = new LinkedHashMap<>();
            int group = game.activeGroup();
            for (Game.Task t : game.pending) {
                if (t.group != group) continue;
                long seen = taskSeen.getOrDefault(t, now);
                timers.put(String.valueOf(t.player), Math.max(0, game.s.taskTimeout - (now - seen) / 1000));
            }
            room.put("timers", timers);
        }
        if (game != null && game.s.offerTimeout > 0 && !game.offers.isEmpty()) {
            long now = System.currentTimeMillis();
            Map<String, Object> left = new LinkedHashMap<>();
            for (Game.Offer o : game.offers)
                if (!o.expired) left.put(String.valueOf(o.id), Math.max(0, game.s.offerTimeout * 1000L - (now - offerStart(o, now))));
            room.put("offerTimers", left);
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("t", "state");
        m.put("you", seat);
        m.put("room", room);
        m.put("chat", chat);
        m.put("game", game == null ? null : GameView.view(game, seat));
        return m;
    }

    /** A sample board for the chosen options, so the lobby can show the table people will play on. */
    private Map<String, Object> preview() {
        int n = Math.max(3, seats.size());
        String key = Json.write(settings.toJson()) + n;
        if (!key.equals(previewKey)) {
            preview = GameView.board(MapGen.generate(settings, n, new Random(42)));
            previewKey = key;
        }
        return preview;
    }

    private Seat seatOf(Connection conn) {
        for (Seat s : seats) if (s.conn == conn) return s;
        return null;
    }

    static void error(Connection conn, String code) {
        conn.send(Json.write(Map.of("t", "error", "code", code)));
    }

    private String freeColor() {
        return COLORS.stream().filter(c -> seats.stream().noneMatch(s -> s.color.equals(c))).findFirst().orElse("red");
    }

    private String botName() {
        return BOT_NAMES.stream().filter(n -> seats.stream().noneMatch(s -> s.name.equalsIgnoreCase(n))).findFirst().orElse(BOT_NAMES.get(0));
    }

    private static String cleanName(String name, int idx) {
        String n = name == null ? "" : name.replaceAll("[\\p{Cntrl}<>]", "").strip();
        if (n.length() > 20) n = n.substring(0, 20);
        return n.isEmpty() || n.equals("null") ? "Player " + (idx + 1) : n;
    }

    private static String newToken() {
        byte[] b = new byte[18];
        RNG.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }
}
