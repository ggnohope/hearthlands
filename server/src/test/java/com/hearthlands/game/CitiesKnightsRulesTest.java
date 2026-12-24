package com.hearthlands.game;

import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Cities & Knights rules checked against the official rulebook. */
class CitiesKnightsRulesTest {

    private static Stage ckGame() {
        Settings s = new Settings();
        s.citiesKnights = true;
        Game g = new Game(s, 3, 7);
        Stage st = new Stage(g, 7);
        st.autoSetup();
        return st;
    }

    /** Two land edges a-b and b-c where a, b, c and every edge around them are empty. */
    private static int[] emptyChain(Game g) {
        Board b = g.b;
        for (Board.Edge e1 : b.edges) {
            if (!onLand(b, e1)) continue;
            for (int e2 : b.vertex(e1.b).edges) {
                Board.Edge ed2 = b.edge(e2);
                if (e2 == e1.id || !onLand(b, ed2)) continue;
                int a = e1.a, mid = e1.b, c = ed2.other(mid);
                if (empty(g, a) && empty(g, mid) && empty(g, c)) return new int[]{e1.id, e2, a, mid, c};
            }
        }
        throw new AssertionError("no empty chain on the board");
    }

    private static boolean onLand(Board b, Board.Edge e) {
        return e.hexes.stream().anyMatch(b::land);
    }

    private static boolean empty(Game g, int v) {
        if (g.vOwner[v] >= 0 || g.kOwner[v] >= 0) return false;
        for (int e : g.b.vertex(v).edges) if (g.eOwner[e] >= 0) return false;
        return true;
    }

    @Test
    void aRoadEndingInItsOwnersKnightIsNotOpen() {
        // Rulebook (Diplomat): an "open" road is one at the end of a chain "that does not have
        // a knight, city, or settlement of the same color attached at one end".
        Stage st = ckGame();
        Game g = st.g;
        int[] c = emptyChain(g);
        int first = c[0], last = c[1], knightSpot = c[4];
        st.road(0, first);
        st.road(0, last);
        st.knight(0, knightSpot, 1, false);

        assertFalse(g.openRoad(last), "the road leading to the knight is held at both ends");
        assertTrue(g.openRoad(first), "the far road still has nothing at its free end");

        st.progressCard(1, "diplomat");
        st.turn(1, "main");
        GameException e = assertThrows(GameException.class,
                () -> g.act(1, Map.of("type", "progress", "card", "diplomat", "edge", last)));
        assertEquals("bad_spot", e.getMessage());
        assertEquals(0, g.eOwner[last]);
    }

    @Test
    void anOpponentsKnightDoesNotHoldARoad() {
        Stage st = ckGame();
        Game g = st.g;
        int[] c = emptyChain(g);
        st.road(0, c[0]);
        st.road(0, c[1]);
        st.knight(1, c[4], 1, false);

        assertTrue(g.openRoad(c[1]));
    }

    @Test
    void aGateGivesACardOnlyWhenTheRedDieFitsTheLevel() {
        // Level 1 shows two red dice (1 and 2), level 2 three (1 to 3), and so on.
        Stage st = ckGame();
        Game g = st.g;
        g.players[0].impr[2] = 1;
        String science = Game.TRACKS[2];

        st.turn(0, "roll");
        st.dice(3, 4);
        st.eventDie(science);
        g.act(0, Map.of("type", "roll"));
        assertEquals(0, g.players[0].progress.size() + g.players[0].progressVP, "red 3 is above level 1");

        st.turn(0, "roll");
        st.dice(2, 3);
        st.eventDie(science);
        g.act(0, Map.of("type", "roll"));
        assertEquals(1, g.players[0].progress.size() + g.players[0].progressVP, "red 2 fits level 1");
    }

    @Test
    void aWeddingWithNobodyAheadCannotBePlayed() {
        Stage st = ckGame();
        Game g = st.g;
        st.progressCard(0, "wedding");
        st.turn(0, "main");
        for (Player o : g.others(0)) assertTrue(g.publicVP(o.seat) <= g.publicVP(0), "the setup leaves everyone level");

        assertEquals("no_richer", g.progressBlock(0, "wedding"));
        @SuppressWarnings("unchecked")
        Map<String, Object> blocked = (Map<String, Object>) ((Map<String, Object>) GameView.view(g, 0).get("legal")).get("progressBlocked");
        assertEquals("no_richer", blocked.get("wedding"));
        GameException e = assertThrows(GameException.class, () -> g.act(0, Map.of("type", "progress", "card", "wedding")));
        assertEquals("no_richer", e.getMessage());
        assertTrue(g.players[0].progress.contains("wedding"), "the card stays in hand");

        // Once someone is ahead (and holds cards), the wedding works.
        st.city(1, st.settlements(1).get(0));
        st.hand(1, Bag.WOOL, 2);
        assertEquals(null, g.progressBlock(0, "wedding"));
        g.act(0, Map.of("type", "progress", "card", "wedding"));
        assertFalse(g.players[0].progress.contains("wedding"));
    }

    @Test
    void warlordNeedsAnInactiveKnightAndBishopAnAwakeRobber() {
        Stage st = ckGame();
        Game g = st.g;
        assertEquals("no_inactive", g.progressBlock(0, "warlord"));
        st.knight(0, st.knightSpots(0).get(0), 1, false);
        assertEquals(null, g.progressBlock(0, "warlord"));
        assertEquals("robber_asleep", g.progressBlock(0, "bishop"));
        assertEquals("no_enemy_knight", g.progressBlock(0, "deserter"));
        assertEquals("no_progress", g.progressBlock(0, "spy"));
    }

    @Test
    void eachCityWallRaisesTheHandLimitByTwo() {
        Stage st = ckGame();
        Game g = st.g;
        assertEquals(7, g.handLimit(0));
        st.wall(st.cities(0).get(0));
        assertEquals(9, g.handLimit(0));
        @SuppressWarnings("unchecked")
        var players = (java.util.List<Map<String, Object>>) GameView.view(g, 1).get("players");
        assertEquals(9, players.get(0).get("handLimit"));
        assertEquals(7, players.get(1).get("handLimit"));
    }
}
