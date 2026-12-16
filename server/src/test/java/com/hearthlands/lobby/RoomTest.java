package com.hearthlands.lobby;

import com.hearthlands.game.Game;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

/** Seats over flaky connections: reconnecting, a second tab, the host leaving, and the host removing a player. */
class RoomTest {

    /** A socket that keeps what it was sent. */
    static final class Fake implements Connection {
        final List<Map<String, Object>> inbox = new ArrayList<>();
        boolean open = true;

        public void send(String text) { if (open) inbox.add(Json.parseObject(text)); }
        public boolean isOpen() { return open; }
        public void close() { open = false; }

        Map<String, Object> last(String type) {
            for (int i = inbox.size() - 1; i >= 0; i--) if (type.equals(inbox.get(i).get("t"))) return inbox.get(i);
            return null;
        }

        @SuppressWarnings("unchecked")
        Map<String, Object> room() { return (Map<String, Object>) last("state").get("room"); }

        @SuppressWarnings("unchecked")
        Map<String, Object> seat(int i) { return ((List<Map<String, Object>>) room().get("seats")).get(i); }

        String token() { return (String) last("joined").get("token"); }

        String error() { Map<String, Object> e = last("error"); return e == null ? null : (String) e.get("code"); }
    }

    /** Keeps every room's events, like the file store, so a room can be rebuilt as after a restart. */
    static final class MemoryStore implements Store {
        final Map<String, List<Map<String, Object>>> rooms = new LinkedHashMap<>();
        public void append(String code, Map<String, Object> event) { rooms.computeIfAbsent(code, k -> new ArrayList<>()).add(event); }
        public void delete(String code) { rooms.remove(code); }
        public Map<String, List<Map<String, Object>>> loadAll() { return rooms; }
    }

    private MemoryStore store;
    private Room room;
    private Fake a, b, c;
    private final Random rng = new Random(3);

    @BeforeEach
    void setUp() {
        store = new MemoryStore();
        room = Room.create("TEST1", store);
        a = new Fake();
        b = new Fake();
        c = new Fake();
        room.join(a, "Ash", null);
        room.join(b, "Birch", null);
        room.join(c, "Cedar", null);
    }

    private void send(Fake conn, Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        room.handle(conn, m);
    }

    private int events() { return store.rooms.get("TEST1").size(); }

    private Fake connOf(int seat) { return seat == 0 ? a : seat == 1 ? b : c; }

    /**
     * Plays the seats still at the table with the engine's own plain moves, and lets the room's timer
     * play the others, until the turn number reaches the given one.
     */
    private void playUntilTurn(int turnNo, boolean[] out) {
        Game g = room.game();
        long now = System.currentTimeMillis();
        for (int guard = 0; guard < 2000 && g.turnNo < turnNo && g.winner < 0; guard++) {
            int before = events();
            Game.Task task = g.pending.stream().filter(t -> t.group == g.activeGroup()).findFirst().orElse(null);
            int who = task != null ? task.player : g.turnHolder();
            if (out[who]) {
                room.tick(now += 1000);
                assertTrue(events() > before, "the room plays a removed player's " + (task != null ? task.type : g.phase));
            } else {
                Map<String, Object> move = task != null ? g.autoAction(task, rng) : g.autoTurn(rng);
                send(connOf(who), "t", "act", "a", move);
                assertNull(connOf(who).last("error"), () -> "move refused: " + connOf(who).error());
            }
        }
        assertTrue(g.turnNo >= turnNo || g.winner >= 0, "the game moved on");
    }

    @Test
    void aDroppedPlayerComesBackToTheirSeat() {
        send(a, "t", "start");
        room.disconnect(b);
        assertEquals(false, a.seat(1).get("online"));

        Fake again = new Fake();
        room.join(again, null, b.token());
        assertEquals(1, ((Number) again.last("state").get("you")).intValue());
        assertEquals(true, again.room().get("started"));
        assertEquals(true, a.seat(1).get("online"));
    }

    @Test
    void aSecondTabTakesTheSeatAndTheFirstIsTold() {
        Fake tab2 = new Fake();
        room.join(tab2, null, b.token());
        assertNotNull(b.last("replaced"), "the old tab is told it was replaced");
        assertFalse(b.open, "and its socket closed");
        assertEquals(1, ((Number) tab2.last("state").get("you")).intValue());
    }

    @Test
    void onlyTheHostRemovesPlayers() {
        send(b, "t", "kick", "seat", 2);
        assertEquals("host_only", b.error());
        send(a, "t", "kick", "seat", 0);
        assertEquals("bad_param", a.error(), "the host cannot remove themselves");
    }

    @Test
    void inTheLobbyARemovedPlayerLosesTheSeat() {
        send(a, "t", "kick", "seat", 1);
        assertNotNull(b.last("kicked"));
        assertEquals(2, ((List<?>) a.room().get("seats")).size());
        assertEquals("Cedar", a.seat(1).get("name"));
    }

    @Test
    void inAGameTheRemovedPlayersTurnsArePlayedForThem() {
        send(a, "t", "start");
        String token = c.token();
        send(a, "t", "kick", "seat", 2);
        assertNotNull(c.last("kicked"));
        assertEquals(true, a.seat(2).get("out"));
        assertTrue(room.game().out[2]);

        Fake back = new Fake();
        room.join(back, null, token);
        assertEquals("kicked", back.error(), "their token no longer gets them in");

        // Removed during the opening: the room places their pieces, rolls and ends their turns.
        playUntilTurn(7, new boolean[] {false, false, true});
        assertNotEquals("setup", room.game().phase);
    }

    @Test
    void aRemovedPlayerNeverWins() {
        send(a, "t", "start");
        send(a, "t", "kick", "seat", 1);
        Game g = room.game();
        assertTrue(g.out[1]);
        assertEquals(g.s.target(), g.target(1), "the target is unchanged");
        playUntilTurn(5, new boolean[] {false, true, false});
        assertNotEquals(1, g.winner);
    }

    @Test
    void theRoomWaitsWhenNobodyIsLeftToWatch() {
        send(a, "t", "start");
        send(a, "t", "kick", "seat", 1);
        send(a, "t", "kick", "seat", 2);
        room.disconnect(a);
        Game g = room.game();
        // Seat 0 opens and is offline, the others are out: nobody is left online, so nothing is played.
        int before = events();
        room.tick(System.currentTimeMillis() + 60_000);
        assertEquals(before, events());
        assertEquals("setup", g.phase);
    }

    @Test
    void anAwayHostHandsTheRoomOn() {
        room.disconnect(a);
        room.tick(System.currentTimeMillis() + 1000);
        assertEquals(0, ((Number) b.room().get("host")).intValue(), "a short drop keeps the host");
        room.tick(System.currentTimeMillis() + Room.HOST_GRACE_MS + 1000);
        assertEquals(1, ((Number) b.room().get("host")).intValue(), "after the grace the next player is host");

        room.join(new Fake(), null, a.token());
        assertEquals(1, ((Number) b.room().get("host")).intValue(), "coming back does not take it back");
    }

    @Test
    void kicksAndHostChangesSurviveARestart() {
        send(a, "t", "start");
        send(a, "t", "kick", "seat", 2);
        room.disconnect(a);
        room.tick(System.currentTimeMillis() + Room.HOST_GRACE_MS + 1000);

        Room again = Room.load("TEST1", store.rooms.get("TEST1"), store);
        Fake bb = new Fake();
        again.join(bb, null, b.token());
        assertEquals(1, ((Number) bb.room().get("host")).intValue());
        assertEquals(true, bb.seat(2).get("out"));
        assertTrue(again.game().out[2]);
    }

    @Test
    void theNextGameLeavesRemovedPlayersOut() {
        send(a, "t", "start");
        send(a, "t", "kick", "seat", 1);
        room.game().winner = 0;
        send(a, "t", "restart");
        assertEquals(2, ((List<?>) a.room().get("seats")).size());
        assertEquals("Cedar", a.seat(1).get("name"));
        assertEquals(0, ((Number) a.room().get("host")).intValue());
    }

    @Test
    void aSocketNotAtTheTableIsToldToJoin() {
        Fake stranger = new Fake();
        send(stranger, "t", "act", "a", Map.of("type", "roll"));
        assertEquals("not_joined", stranger.error());
    }
}
