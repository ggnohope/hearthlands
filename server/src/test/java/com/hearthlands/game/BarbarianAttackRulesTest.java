package com.hearthlands.game;

import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Traders & Barbarians "Barbarian Attack" knights checked against the official rulebook. */
class BarbarianAttackRulesTest {

    private static Stage baGame(long seed) {
        Settings s = new Settings();
        s.tbScenario = "barbarianAttack";
        Game g = new Game(s, 3, seed);
        Stage st = new Stage(g, seed);
        st.autoSetup();
        return st;
    }

    /** Puts the given knight owners on the first paths of a coastal hex holding `barbarians`, then ends red's turn. */
    private static int[] battle(Stage st, int barbarians, int... owners) {
        Game g = st.g;
        int h = g.b.coastal().get(0);
        Arrays.fill(g.pk, -1);
        Arrays.fill(g.barb, 0);
        Arrays.fill(g.conquered, false);
        int[] paths = g.b.hex(h).e;
        for (int i = 0; i < owners.length; i++) g.pk[paths[i]] = owners[i];
        g.barb[h] = barbarians;
        st.turn(0, "main");
        int[] before = new int[g.n];
        for (int p = 0; p < g.n; p++) before[p] = g.players[p].prisoners;
        g.act(0, Map.of("type", "endTurn"));
        int[] got = new int[g.n];
        for (int p = 0; p < g.n; p++) got[p] = g.players[p].prisoners - before[p];
        assertEquals(0, g.barb[h], "the knights win");
        return got;
    }

    @Test
    void withTooFewPrisonersTheDiceDecideNotTheKnightCount() {
        // Rulebook: "If there are not enough prisoners to go around, each involved player rolls the
        // dice. Each of the involved players who rolls highest (re-roll ties) receives a prisoner."
        boolean strongestMissedOut = false;
        for (long seed = 1; seed <= 40; seed++) {
            int[] got = battle(baGame(seed), 2, 0, 0, 1, 2);
            assertEquals(2, Arrays.stream(got).sum());
            assertTrue(Arrays.stream(got).allMatch(x -> x <= 1), "one prisoner each at most");
            strongestMissedOut |= got[0] == 0;
        }
        assertTrue(strongestMissedOut, "red's two knights do not buy a prisoner");
    }

    @Test
    void aSparePrisonerGoesToTheMostKnightsAndATieIsRolledOffForGold() {
        // Rulebook: a prisoner left over goes to "the player who has the most involved knights".
        // On a tie "each involved player rolls the dice ... The high roller gets the prisoner; the
        // loser receives 3 gold."
        int[] got = battle(baGame(3), 3, 0, 0, 0, 1);
        assertEquals(2, got[0]);
        assertEquals(1, got[1]);

        for (long seed = 1; seed <= 10; seed++) {
            Stage st = baGame(seed);
            Game g = st.g;
            int[] gold = {g.players[0].gold, g.players[1].gold};
            int[] tie = battle(st, 3, 0, 1, 0, 1);
            assertEquals(3, tie[0] + tie[1]);
            int loser = tie[0] == 1 ? 0 : 1;
            int lostKnights = 0;
            for (int i = 0; i < 4; i++) if (i % 2 == loser && g.pk[g.b.hex(g.b.coastal().get(0)).e[i]] < 0) lostKnights++;
            assertEquals(gold[loser] + 3 * lostKnights + 3, g.players[loser].gold, "the loser of the roll-off gets 3 gold");
        }
    }
}
