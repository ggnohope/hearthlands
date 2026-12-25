package com.hearthlands.bot;

import com.hearthlands.game.*;
import com.hearthlands.lobby.Json;
import org.junit.jupiter.api.Test;

import java.util.*;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.*;

/** Whole games between computer players. Longer run: ./mvnw test -Dbot.games=20 */
class BotGamesTest {
    private static final int MOST_TURNS = 2500;

    /** Every expansion on its own, then every combination of them with changing scenarios. */
    private static List<Settings> modes(int round) {
        List<Settings> out = new ArrayList<>();
        out.add(new Settings());
        for (String id : MapGen.SCENARIOS.keySet()) {
            Settings s = new Settings();
            s.seafarers = true;
            s.scenario = id;
            out.add(s);
        }
        for (String tb : Settings.TB_SCENARIOS) {
            Settings s = new Settings();
            s.tbScenario = tb;
            out.add(s);
        }
        List<String> scenarios = new ArrayList<>(MapGen.SCENARIOS.keySet());
        for (int mask = 0; mask < 64; mask++) {
            Settings s = new Settings();
            s.seafarers = (mask & 1) != 0;
            s.citiesKnights = (mask & 2) != 0;
            s.fishermen = (mask & 4) != 0;
            s.harbormaster = (mask & 8) != 0;
            s.friendlyRobber = (mask & 16) != 0;
            s.eventCards = (mask & 32) != 0;
            s.tbScenario = Settings.TB_SCENARIOS.get((round + mask / 2) % Settings.TB_SCENARIOS.size());
            s.scenario = scenarios.get((round + mask) % scenarios.size());
            s.specialBuild = mask % 3 != 0;
            out.add(s);
        }
        return out;
    }

    private static Brain[] table(int players, Settings s, long seed) {
        Brain[] b = new Brain[players];
        for (int i = 0; i < players; i++) b[i] = new Brain((seed + i) % 3 == 0 ? Level.EASY : Level.NORMAL, s, seed * 31 + i);
        return b;
    }

    @Test
    void everyModeIsPlayedToTheEnd() {
        for (int round = 0; round < Integer.getInteger("bot.games", 1); round++) {
            List<Settings> modes = modes(round);
            for (int k = 0; k < modes.size(); k++) {
                Settings s = modes.get(k);
                int players = 2 + (k + round) % 5;
                long seed = round * 1000L + k;
                String game = players + " players, seed " + seed + ", " + s.toJson();
                Arena a = new Arena(s, seed, table(players, s, seed));
                assertTrue(a.play(MOST_TURNS), "the table never stands still: " + game);
                assertEquals(List.of(), a.refused, "every move is legal: " + game);
                assertTrue(a.g.winner >= 0, "somebody wins: " + game);
                replays(a, s, players, seed);
            }
        }
    }

    /** The moves alone, as a room stores them, lead to the very same game: no bot is needed to replay it. */
    private static void replays(Arena a, Settings s, int players, long seed) {
        Game again = new Game(s, players, seed);
        for (Object[] move : a.actions) again.act((Integer) move[0], Json.parseObject(Json.write(move[1])));
        for (int p = 0; p < players; p++) assertEquals(Json.write(GameView.view(a.g, p)), Json.write(GameView.view(again, p)));
    }

    /** Games out of `games` won by the first kind, with two seats of each kind taking turns to begin. */
    private static int wins(int games, Settings s, Level one, Level other) {
        return IntStream.range(0, games).map(k -> {
            Brain[] b = new Brain[4];
            for (int i = 0; i < 4; i++) {
                Level l = (i + k) % 2 == 0 ? one : other;
                b[i] = l == null ? null : new Brain(l, s, k * 100L + i);
            }
            Arena a = new Arena(s, k / 2, b);
            a.play(MOST_TURNS);
            return a.g.winner >= 0 && (a.g.winner + k) % 2 == 0 ? 1 : 0;
        }).sum();
    }

    @Test
    void normalBeatsEasy() {
        Settings knights = new Settings();
        knights.citiesKnights = true;
        for (Settings s : List.of(new Settings(), knights)) {
            int won = wins(60, s, Level.NORMAL, Level.EASY);
            assertTrue(won >= 42, "Normal wins most games against Easy: " + won + " of 60");
        }
    }

    @Test
    void easyBeatsTheServersPlainMoves() {
        assertEquals(20, wins(20, new Settings(), Level.EASY, null));
    }

    /**
     * What a bot cannot see does not change what it does: two games that look the same from its seat
     * (the others hold different cards, the decks lie in another order) get the same answer.
     */
    @Test
    void aBotOnlyKnowsWhatItsSeatIsSent() {
        Settings s = new Settings();
        int compared = 0;
        for (long seed = 0; seed < 6; seed++) {
            Arena a = new Arena(s, seed, table(4, s, seed));
            Arena b = new Arena(s, seed, table(4, s, seed));
            for (int turn = 8; turn < 60 && a.g.winner < 0; turn += 4) {
                a.play(turn);
                b.play(turn);
                if (a.g.winner >= 0 || !a.g.pending.isEmpty() || !a.g.offers.isEmpty()) break;
                int me = a.g.turnHolder(), x = (me + 1) % 4, y = (me + 2) % 4;
                Bag hx = b.g.players[x].hand.copy(), hy = b.g.players[y].hand.copy();
                if (hx.total() == 0 || hy.total() == 0) continue;
                int cx = hx.random(new Random(seed)), cy = hy.random(new Random(seed + 1));
                swap(b.g, x, y, cx, cy);
                Collections.reverse(b.g.devDeck);
                assertEquals(Json.write(GameView.view(a.g, me)), Json.write(GameView.view(b.g, me)), "the seat sees no difference");
                assertEquals(new Brain(Level.NORMAL, s, 7).decide(GameView.view(a.g, me), 0), new Brain(Level.NORMAL, s, 7).decide(GameView.view(b.g, me), 0));
                swap(b.g, x, y, cy, cx);
                Collections.reverse(b.g.devDeck);
                compared++;
            }
        }
        assertTrue(compared > 20, "enough positions were compared: " + compared);
    }

    /** Players x and y exchange one card: the hand sizes and the bank stay as they were. */
    private static void swap(Game g, int x, int y, int cx, int cy) {
        g.players[x].hand.add(cx, -1);
        g.players[y].hand.add(cx, 1);
        g.players[y].hand.add(cy, -1);
        g.players[x].hand.add(cy, 1);
    }

    @Test
    void aTurnHasFewOffersAndNoneIsRepeatedAtOnce() {
        Settings s = new Settings();
        for (long seed = 0; seed < 10; seed++) {
            Arena a = new Arena(s, seed, table(4, s, seed));
            a.play(MOST_TURNS);
            int turns = 0, offers = 0;
            boolean asked = false;
            for (Object[] m : a.actions) {
                Object type = ((Map<?, ?>) m[1]).get("type");
                if ("endTurn".equals(type)) { turns++; asked = false; }
                if (!"offer".equals(type)) continue;
                offers++;
                assertFalse(asked, "one offer a turn");
                asked = true;
            }
            assertTrue(offers * 2 < turns, "an offer now and then: " + offers + " in " + turns + " turns");
        }
    }
}
