package com.hearthlands.game;

import com.hearthlands.lobby.Json;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** Random games for all 64 expansion combinations. Longer run: ./mvnw test -Dsim.games=5 */
class GameSimulationTest {
    @Test
    void everyExpansionCombinationPlaysWithoutErrors() {
        int games = Integer.getInteger("sim.games", 1);
        int failures = 0, finished = 0, total = 0;
        long turns = 0;
        for (int mask = 0; mask < 64; mask++) {
            for (int k = 0; k < games; k++) {
                Settings s = new Settings();
                s.seafarers = (mask & 1) != 0;
                s.citiesKnights = (mask & 2) != 0;
                s.fishermen = (mask & 4) != 0;
                s.harbormaster = (mask & 8) != 0;
                s.friendlyRobber = (mask & 16) != 0;
                s.eventCards = (mask & 32) != 0;
                s.tbScenario = Settings.TB_SCENARIOS.get((k + mask / 2) % Settings.TB_SCENARIOS.size());
                List<String> scenarios = new ArrayList<>(MapGen.SCENARIOS.keySet());
                s.scenario = scenarios.get((k + mask) % scenarios.size());
                int players = 2 + (k % 5);
                long seed = mask * 1000L + k;
                total++;
                try {
                    Game g = new Game(s, players, seed);
                    Simulate sim = new Simulate(g, seed);
                    sim.play(4000);
                    sim.checkReplay(s, players, seed);
                    for (int p = 0; p < players; p++) Json.write(GameView.view(g, p)); // the view must always serialize
                    if (g.winner >= 0) finished++;
                    turns += g.turnNo;
                    Simulate.sanity(g);
                } catch (RuntimeException e) {
                    failures++;
                    if (failures <= 5) {
                        System.out.println("FAIL mask=" + mask + " players=" + players + " seed=" + seed + " scenario=" + s.scenario + " tb=" + s.tb());
                        e.printStackTrace(System.out);
                    }
                }
            }
        }
        System.out.printf("games=%d finished=%d failures=%d avgTurns=%.1f%n", total, finished, failures, (double) turns / total);
        assertEquals(0, failures, failures + " game(s) failed; the first ones are printed above");
    }
}
