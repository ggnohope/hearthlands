package com.hearthlands.lobby;

import com.hearthlands.game.Game;
import com.hearthlands.game.GameView;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

/** Computer players at a room's table: adding and removing them, their pace, restarts and who is host. */
class RoomBotsTest {
    private RoomTest.MemoryStore store;
    private Room room;
    private RoomTest.Fake host;
    private final Random rng = new Random(5);
    private long now = System.currentTimeMillis();

    @BeforeEach
    void setUp() {
        store = new RoomTest.MemoryStore();
        room = Room.create("BOTS1", store);
        host = new RoomTest.Fake();
        room.join(host, "Ash", null);
    }

    private static void send(Room room, RoomTest.Fake conn, Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        room.handle(conn, m);
    }

    private void send(Object... kv) { send(room, host, kv); }

    private List<?> seats() { return (List<?>) host.room().get("seats"); }

    private List<Map<String, Object>> events() { return store.rooms.get("BOTS1"); }

    private int hostSeat() { return ((Number) host.room().get("host")).intValue(); }

    /** Lets time pass and plays the person's own seat plainly until the given turn. */
    private void playUntil(Room r, RoomTest.Fake conn, int seat, int turn) {
        Game g = r.game();
        for (int guard = 0; guard < 40_000 && g.turnNo < turn && g.winner < 0; guard++) {
            now += 250;
            r.playBots(now);
            Game.Task t = g.activeTask(seat, null);
            Map<String, Object> a = t != null ? g.autoAction(t, rng) : g.pending.isEmpty() && g.turnHolder() == seat ? g.autoTurn(rng) : null;
            if (a != null) send(r, conn, "t", "act", "a", a);
        }
        assertTrue(g.turnNo >= turn || g.winner >= 0, "the game moved on, now at turn " + g.turnNo + " " + g.phase);
    }

    @Test
    void theHostAddsAndRemovesThem() {
        send("t", "addBot");
        send("t", "addBot", "level", "easy");
        assertEquals("Pip", host.seat(1).get("name"));
        assertEquals("normal", host.seat(1).get("bot"), "Normal unless told otherwise");
        assertEquals("easy", host.seat(2).get("bot"));
        assertEquals("Mossy", host.seat(2).get("name"));
        assertEquals(true, host.seat(1).get("online"));
        assertNull(host.seat(0).get("bot"), "a person's seat has no level");
        assertEquals(3, new HashSet<>(List.of(host.seat(0).get("color"), host.seat(1).get("color"), host.seat(2).get("color"))).size());

        send("t", "botLevel", "seat", 1, "level", "easy");
        assertEquals("easy", host.seat(1).get("bot"));
        send("t", "botLevel", "seat", 0, "level", "easy");
        assertEquals("bad_param", host.error(), "only computers have a level");

        send("t", "kick", "seat", 1);
        assertEquals(2, seats().size());
        send("t", "addBot");
        assertEquals("Pip", host.seat(2).get("name"), "a free name is used again");
    }

    @Test
    void onlyTheHostMayAndOnlyBeforeTheStart() {
        RoomTest.Fake guest = new RoomTest.Fake();
        room.join(guest, "pip", null);
        send(room, guest, "t", "addBot");
        assertEquals("host_only", guest.error());
        send("t", "addBot");
        assertEquals("Mossy", host.seat(2).get("name"), "no two of the same name");
        for (int i = 0; i < 3; i++) send("t", "addBot");
        assertEquals(6, seats().size());
        send("t", "addBot");
        assertEquals("room_full", host.error());
        send("t", "start");
        send("t", "botLevel", "seat", 2, "level", "easy");
        assertEquals("host_only", host.error());
    }

    @Test
    void nobodyIsToldAComputersTokenOrTakesItsSeat() {
        send("t", "addBot");
        String token = (String) events().get(events().size() - 1).get("token");
        assertFalse(Json.write(host.inbox).contains(token));
        RoomTest.Fake thief = new RoomTest.Fake();
        room.join(thief, "Thief", token);
        assertEquals(2, ((Number) thief.last("state").get("you")).intValue(), "it is given a seat of its own");
        assertEquals("normal", thief.seat(1).get("bot"));
    }

    @Test
    void aComputerIsNeverHost() {
        send("t", "addBot");
        RoomTest.Fake guest = new RoomTest.Fake();
        room.join(guest, "Birch", null);
        send("t", "leave");
        assertEquals(1, ((Number) guest.room().get("host")).intValue(), "the next person, not the computer before them");
        assertEquals("Birch", guest.seat(1).get("name"));

        // Everyone leaves; whoever comes in next finds the computers there and runs the room.
        send(room, guest, "t", "leave");
        room.tick(now + 120_000);
        RoomTest.Fake late = new RoomTest.Fake();
        room.join(late, "Late", null);
        assertEquals(1, ((Number) late.room().get("host")).intValue());
        send(room, late, "t", "start");
        assertNotNull(room.game());

        room.disconnect(late);
        room.tick(now + 120_000);
        assertEquals(1, ((Number) late.room().get("host")).intValue(), "an away host does not hand the room to a computer");
    }

    @Test
    void oneAgainstOnePlaysAtAHumanPace() {
        send("t", "addBot");
        send("t", "start");
        Game g = room.game();
        send("t", "act", "a", g.autoTurn(rng));
        send("t", "act", "a", g.autoTurn(rng));
        assertEquals(1, g.current, "the computer opens next");
        int before = events().size();
        room.playBots(now);
        room.playBots(now + Room.BOT_PAUSE_MS - 1);
        assertEquals(before, events().size(), "it takes its time");
        room.playBots(now + 2 * Room.BOT_PAUSE_MS);
        assertEquals(before + 1, events().size(), "one move");
        Map<String, Object> move = events().get(before);
        assertEquals(Set.of("e", "seat", "a"), move.keySet(), "stored like anybody's move");
        room.playBots(now + 2 * Room.BOT_PAUSE_MS + 1);
        assertEquals(before + 1, events().size(), "and not two at once");
        playUntil(room, host, 0, 30);
        assertTrue(events().stream().noneMatch(e -> Boolean.TRUE.equals(e.get("auto"))), "no plain moves were needed");
    }

    @Test
    void theyWaitWhileNobodyWatches() {
        send("t", "addBot");
        send("t", "addBot");
        send("t", "start");
        playUntil(room, host, 0, 3);
        room.disconnect(host);
        int before = events().size();
        for (int i = 0; i < 400; i++) { room.playBots(now += 250); room.tick(now); }
        assertEquals(before, events().size());

        RoomTest.Fake back = new RoomTest.Fake();
        room.join(back, null, host.token());
        playUntil(room, back, 0, 6);
    }

    @Test
    void aRestartInTheMiddleGoesOnFromTheSameGame() {
        send("t", "addBot");
        send("t", "addBot", "level", "easy");
        send("t", "settings", "settings", Map.of("citiesKnights", true));
        send("t", "start");
        playUntil(room, host, 0, 25);
        Room again = Room.load("BOTS1", Json.parseObject(Json.write(Map.of("l", events()))).get("l") instanceof List<?> l ? cast(l) : null, store);
        for (int p = 0; p < 3; p++)
            assertEquals(Json.write(GameView.view(room.game(), p)), Json.write(GameView.view(again.game(), p)));
        RoomTest.Fake back = new RoomTest.Fake();
        again.join(back, null, host.token());
        assertEquals("normal", back.seat(1).get("bot"));
        assertEquals("easy", back.seat(2).get("bot"));
        playUntil(again, back, 0, 40);
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> cast(List<?> l) { return (List<Map<String, Object>>) l; }

    @Test
    void theyAnswerAPersonsOffer() {
        send("t", "addBot");
        send("t", "addBot");
        send("t", "start");
        Game g = room.game();
        for (int turn = 4; turn < 60 && g.winner < 0; turn += 3) {
            playUntil(room, host, 0, turn);
            if (g.winner >= 0) return;
            for (int guard = 0; guard < 400 && !(g.current == 0 && g.phase.equals("main") && g.pending.isEmpty()); guard++) {
                room.playBots(now += 250);
                Game.Task t = g.activeTask(0, null);
                if (t != null) send("t", "act", "a", g.autoAction(t, rng));
                else if (g.current == 0 && g.phase.equals("roll") && g.pending.isEmpty()) send("t", "act", "a", Map.of("type", "roll"));
            }
            int have = -1;
            for (int r = 0; r < 5; r++) if (g.players[0].hand.get(r) > 0) have = r;
            if (have < 0 || g.current != 0) continue;
            int want = (have + 1) % 5;
            send("t", "act", "a", Map.of("type", "offer", "give", Map.of(com.hearthlands.game.Bag.NAMES[have], 1), "get", Map.of(com.hearthlands.game.Bag.NAMES[want], 1)));
            Game.Offer o = g.offers.get(0);
            for (int i = 0; i < 40 && g.offers.contains(o) && o.responses.size() < 2; i++) room.playBots(now += 250);
            assertTrue(!g.offers.contains(o) || o.responses.size() == 2, "both answered within ten seconds");
            return;
        }
        fail("the person never had a card to offer");
    }

    @Test
    void aRemovedComputerIsPlayedLikeAnyRemovedPlayer() {
        send("t", "addBot");
        send("t", "addBot");
        send("t", "start");
        send("t", "kick", "seat", 1);
        assertEquals(true, host.seat(1).get("out"));
        Game g = room.game();
        for (int guard = 0; guard < 4000 && g.turnNo < 8; guard++) {
            now += 1000;
            room.playBots(now);
            room.tick(now);
            Game.Task t = g.activeTask(0, null);
            Map<String, Object> a = t != null ? g.autoAction(t, rng) : g.pending.isEmpty() && g.turnHolder() == 0 ? g.autoTurn(rng) : null;
            if (a != null) send("t", "act", "a", a);
        }
        assertTrue(g.turnNo >= 8);
        g.winner = 0;
        send("t", "restart");
        assertEquals(2, seats().size());
        assertEquals("Mossy", host.seat(1).get("name"), "the other one stays for the next game");
        send("t", "start");
        playUntil(room, host, 0, 5);
    }

    /** Rooms stored before there were computer players, with the look the host once chose. */
    @Test
    void olderRoomsStillLoad() {
        List<Map<String, Object>> old = new ArrayList<>();
        for (String line : List.of("{\"e\":\"room\",\"v\":1,\"code\":\"OLD11\"}",
                "{\"e\":\"join\",\"name\":\"Ash\",\"color\":\"red\",\"token\":\"t1\"}",
                "{\"e\":\"join\",\"name\":\"Birch\",\"color\":\"blue\",\"token\":\"t2\"}",
                "{\"e\":\"settings\",\"settings\":{\"seafarers\":true,\"scenario\":\"fourIslands\",\"theme\":\"flat\",\"taskTimeout\":60}}",
                "{\"e\":\"start\",\"seed\":42}")) old.add(Json.parseObject(line));
        Room r = Room.load("OLD11", old, store);
        RoomTest.Fake back = new RoomTest.Fake();
        r.join(back, null, "t2");
        assertEquals(true, back.room().get("started"));
        assertEquals(60, ((Number) ((Map<?, ?>) back.room().get("settings")).get("taskTimeout")).intValue());
        assertFalse(((Map<?, ?>) back.room().get("settings")).containsKey("theme"));
        assertNull(back.seat(0).get("bot"));
    }
}
