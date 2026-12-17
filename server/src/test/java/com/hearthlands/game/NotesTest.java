package com.hearthlands.game;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static com.hearthlands.game.Bag.GRAIN;
import static com.hearthlands.game.Bag.LUMBER;
import static com.hearthlands.game.Bag.ORE;
import static com.hearthlands.game.Bag.WOOL;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Private notes: the players involved learn what moved, nobody else does. */
class NotesTest {

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> notes(Game g, int seat) {
        return (List<Map<String, Object>>) ((Map<String, Object>) GameView.view(g, seat).get("me")).get("notes");
    }

    @Test
    void onlyThiefAndVictimLearnWhatWasStolen() {
        Settings s = new Settings();
        s.fishermen = true;
        Game g = new Game(s, 3, 3);
        Stage st = new Stage(g, 3);
        st.autoSetup();
        st.turn(0, "main");
        st.fish(0, 3);
        st.hand(1, LUMBER, 1);

        g.act(0, Map.of("type", "fish", "cost", 3, "player", 1));

        for (int seat : new int[]{0, 1}) {
            List<Map<String, Object>> n = notes(g, seat);
            assertEquals(1, n.size(), "seat " + seat);
            Map<String, Object> moved = n.get(0);
            assertEquals("moved", moved.get("k"));
            assertEquals(1, moved.get("from"));
            assertEquals(0, moved.get("to"));
            assertEquals(Map.of("lumber", 1), moved.get("cards"));
            assertEquals("steal", moved.get("how"));
        }
        assertTrue(notes(g, 2).isEmpty(), "a bystander learns nothing");
    }

    @Test
    void aBoughtCardIsNamedToItsBuyerAlone() {
        Game g = new Game(new Settings(), 3, 5);
        Stage st = new Stage(g, 5);
        st.autoSetup();
        st.turn(0, "main");
        st.topDev("monopoly");
        st.hand(0, ORE, 1, WOOL, 1, GRAIN, 1);

        g.act(0, Map.of("type", "buyDev"));

        List<Map<String, Object>> n = notes(g, 0);
        assertEquals(1, n.size());
        assertEquals(Map.of("id", n.get(0).get("id"), "k", "card", "kind", "dev", "card", "monopoly"), n.get(0));
        assertTrue(notes(g, 1).isEmpty());
        assertTrue(notes(g, 2).isEmpty());
    }

    @Test
    void aDrawnProgressCardIsNamedToItsDrawer() {
        Settings s = new Settings();
        s.citiesKnights = true;
        Game g = new Game(s, 3, 7);
        Stage st = new Stage(g, 7);
        st.autoSetup();
        g.players[1].impr[0] = 5; // trade level 5: every red die draws
        st.topProgress("merchant");
        st.turn(0, "roll");
        st.dice(4, 1);
        st.eventDie(Game.TRACKS[0]);

        g.act(0, Map.of("type", "roll"));

        List<Map<String, Object>> n = notes(g, 1);
        assertEquals("card", n.get(n.size() - 1).get("k"));
        assertEquals("merchant", n.get(n.size() - 1).get("card"));
        assertTrue(notes(g, 0).isEmpty());
        assertTrue(notes(g, 2).isEmpty());
    }
}
