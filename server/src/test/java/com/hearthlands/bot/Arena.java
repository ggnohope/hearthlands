package com.hearthlands.bot;

import com.hearthlands.game.Game;
import com.hearthlands.game.GameException;
import com.hearthlands.game.GameView;
import com.hearthlands.game.Settings;

import java.util.*;

/** Plays whole games between bots, as the room would, and keeps count of anything a bot did wrong. */
final class Arena {
    final Game g;
    final Settings s;
    /** One per seat; null for a seat played by the server's plainest moves. */
    final Brain[] brains;
    final List<String> refused = new ArrayList<>();
    final List<Object[]> actions = new ArrayList<>();
    final Map<String, Integer> used = new TreeMap<>();
    private final Random rng;
    private long now;

    Arena(Settings s, long seed, Brain... brains) {
        this.s = s;
        this.brains = brains;
        g = new Game(s, brains.length, seed);
        rng = new Random(seed);
    }

    /** Plays until someone wins or the turn limit; false when nobody could move any more. */
    boolean play(int turns) {
        while (g.winner < 0 && g.turnNo < turns) {
            now += 1500;
            boolean moved = false;
            for (int p = 0; p < g.n && g.winner < 0; p++) {
                if (!wanted(p)) continue;
                Map<String, Object> a = choose(p);
                if (a == null) continue;
                act(p, a);
                moved = true;
            }
            // Only an open offer is worth waiting for, and not for ever.
            if (!moved && g.offers.isEmpty()) return false;
            if (actions.size() > turns * 60) return false;
        }
        return true;
    }

    private boolean wanted(int p) {
        if (!g.pending.isEmpty()) return g.activeTask(p, null) != null;
        return g.turnHolder() == p || !g.offers.isEmpty();
    }

    private Map<String, Object> choose(int p) {
        if (brains[p] != null) return brains[p].decide(GameView.view(g, p), now);
        Game.Task t = g.activeTask(p, null);
        if (t != null) return g.autoAction(t, rng);
        for (Game.Offer o : g.offers)
            if (o.from != p && !o.expired && (o.to == -1 || o.to == p) && !o.responses.containsKey(p))
                return new LinkedHashMap<>(Map.of("type", "respond", "id", o.id, "accept", false));
        return g.turnHolder() == p ? g.autoTurn(rng) : null;
    }

    private void act(int p, Map<String, Object> a) {
        try {
            g.act(p, a);
            actions.add(new Object[]{p, a});
            used.merge(name(a), 1, Integer::sum);
        } catch (GameException e) {
            refused.add("turn " + g.turnNo + " " + g.phase + " seat " + p + ": " + a + " -> " + e.getMessage());
            Game.Task t = g.activeTask(p, null);
            Map<String, Object> b = t != null ? g.autoAction(t, rng) : g.turnHolder() == p && g.pending.isEmpty() ? g.autoTurn(rng) : null;
            if (b == null) return;
            g.act(p, b);
            actions.add(new Object[]{p, b});
        }
    }

    private static String name(Map<String, Object> a) {
        String t = (String) a.get("type");
        return switch (t) {
            case "build" -> t + " " + a.get("what");
            case "playDev", "progress" -> t + " " + a.get("card");
            case "knight" -> t + " " + a.get("op");
            case "fish" -> t + " " + a.get("cost");
            case "respond" -> t + " " + a.get("accept");
            default -> t;
        };
    }
}
