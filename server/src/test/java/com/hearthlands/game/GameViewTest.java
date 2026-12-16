package com.hearthlands.game;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static com.hearthlands.game.Bag.BRICK;
import static com.hearthlands.game.Bag.LUMBER;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.fail;

/** What players are sent about the board. */
class GameViewTest {

    @Test
    @SuppressWarnings("unchecked")
    void aBridgeIsSentAsABridgeNotARoad() {
        // A rivers game where some player can already reach a bridge site from their starting roads.
        for (long seed = 1; seed <= 50; seed++) {
            Settings s = new Settings();
            s.tbScenario = "rivers";
            Game g = new Game(s, 3, seed);
            Stage st = new Stage(g, seed);
            st.autoSetup();
            for (int seat = 0; seat < 3; seat++) {
                List<Integer> sites = st.legalBridges(seat);
                if (sites.isEmpty()) continue;
                st.turn(seat, "main");
                st.hand(seat, BRICK, 2, LUMBER, 1);
                int edge = sites.get(0);
                g.act(seat, Map.of("type", "build", "what", "bridge", "edge", edge));

                var edges = (List<Map<String, Object>>) ((Map<String, Object>) GameView.view(g, seat).get("pieces")).get("edges");
                var bridge = edges.stream().filter(p -> p.get("e").equals(edge)).findFirst().orElseThrow();
                assertEquals("bridge", bridge.get("t"));
                assertEquals(seat, bridge.get("o"));
                return;
            }
        }
        fail("no seed gave a reachable bridge site");
    }
}
