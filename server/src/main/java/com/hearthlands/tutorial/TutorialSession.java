package com.hearthlands.tutorial;

import com.hearthlands.game.*;

import java.util.*;

/**
 * Runs one lesson on a real game: the learner sits in seat 0, everyone else is a simple bot that
 * only rolls quiet dice and ends its turn unless the lesson scripts otherwise. No network here, so
 * the lesson checker can drive it directly.
 */
public final class TutorialSession {
    public static final int LEARNER = 0;
    private static final int[] TRACK_ORDER = {0, 2, 1};

    public final Lesson lesson;
    public final Game game;
    public final Stage st;
    private int step;
    private boolean finished;
    private int matched;
    private final Set<Integer> wrong = new TreeSet<>();
    private Integer answered;
    /** Quiz options in the order shown: display index -> index in the lesson. */
    private int[] order = new int[0];

    public TutorialSession(Lesson lesson) {
        this.lesson = lesson;
        this.game = new Game(lesson.settings, lesson.players, lesson.seed);
        this.st = new Stage(game, lesson.seed * 31 + 7);
        lesson.setup.accept(st);
        enter(0);
    }

    public boolean finished() { return finished; }

    public int stepIndex() { return step; }

    Step current() { return finished ? null : lesson.steps.get(step); }

    // ---------------------------------------------------------------- learner input

    /** Applies a move by the learner. Returns an error code, or null when it was accepted. */
    public String act(Map<String, Object> a) {
        Step s = current();
        if (s == null) return "tut_done";
        boolean incidental = incidental(a);
        if (!incidental && s.kind != Step.Kind.DO) return "tut_read";
        if (!incidental && !s.want.matches(a, focus(), st)) return "tut_wrong";
        prepareRoll(LEARNER, a);
        try {
            game.act(LEARNER, a);
        } catch (GameException e) {
            return e.getMessage();
        } catch (ClassCastException | NullPointerException | IndexOutOfBoundsException e) {
            return "bad_param";
        }
        if (!incidental) matched++;
        runBots();
        checkDone();
        return null;
    }

    /** Answers to choices the game asks of the learner (discard, steal…) are always allowed. */
    private boolean incidental(Map<String, Object> a) {
        Object type = a.get("type");
        int grp = game.activeGroup();
        for (Game.Task t : game.pending)
            if (t.group == grp && t.player == LEARNER && t.type.equals(type)) {
                Step s = current();
                return s == null || s.kind != Step.Kind.DO || !s.want.type.equals(type);
            }
        return false;
    }

    public String next() {
        Step s = current();
        if (s == null) return "tut_done";
        if (s.kind == Step.Kind.DO) return "tut_do";
        if (s.kind == Step.Kind.QUIZ && answered == null) return "tut_answer";
        enter(step + 1);
        return null;
    }

    /** Answers the quiz with the option shown at position i. */
    public String answer(int i) {
        Step s = current();
        if (s == null || s.kind != Step.Kind.QUIZ || answered != null) return "tut_read";
        if (i < 0 || i >= s.options.size()) return "bad_param";
        if (order[i] == s.answer) answered = i;
        else wrong.add(i);
        return null;
    }

    /** Where the right answer of the current quiz is shown. */
    int rightPosition() {
        Step s = current();
        for (int i = 0; i < order.length; i++) if (order[i] == s.answer) return i;
        return -1;
    }

    /** "Show me": plays the step's model move for the learner. */
    public String demo() {
        Step s = current();
        if (s == null) return "tut_done";
        if (s.kind != Step.Kind.DO) return next();
        Map<String, Object> a = solution(s);
        if (a == null) return "tut_wrong";
        return act(a);
    }

    Map<String, Object> solution(Step s) {
        Game.Task t = game.activeTask(LEARNER, null);
        if (t != null && !t.type.equals(s.want.type)) return game.autoAction(t, st.rng());
        if (s.solve != null) return s.solve.apply(st);
        if (t != null) return game.autoAction(t, st.rng());
        return switch (s.want.type) {
            case "roll", "endTurn", "sbPass", "buyDev" -> Map.of("type", s.want.type);
            default -> null;
        };
    }

    // ---------------------------------------------------------------- flow

    private void enter(int idx) {
        step = idx;
        matched = 0;
        wrong.clear();
        answered = null;
        if (idx >= lesson.steps.size()) {
            finished = true;
            return;
        }
        Step s = current();
        order = new int[s.options.size()];
        for (int i = 0; i < order.length; i++) order[i] = i;
        // Shuffle answers (the same way every time) so the right one isn't always in the same place.
        Random r = new Random(lesson.id.hashCode() * 31L + idx);
        for (int i = order.length - 1; i > 0; i--) {
            int j = r.nextInt(i + 1), t = order[i];
            order[i] = order[j];
            order[j] = t;
        }
        if (s.enter != null) s.enter.accept(st);
        if (s.kind == Step.Kind.DO) {
            runBots();
            if (s.until != null && s.until.test(st)) enter(idx + 1);
        }
    }

    private void checkDone() {
        Step s = current();
        if (s == null || s.kind != Step.Kind.DO) return;
        boolean done = s.until != null ? s.until.test(st) : matched > 0;
        if (done) enter(step + 1);
    }

    /** Rigs a roll that has not been rigged: helpful dice for the learner, quiet ones for bots. */
    private void prepareRoll(int seat, Map<String, Object> a) {
        Object type = a.get("type");
        boolean alchemist = "progress".equals(type) && "alchemist".equals(a.get("card"));
        if (!"roll".equals(type) && !alchemist) return;
        // With event cards the learner draws from the real deck (lessons put the card they want on top).
        boolean deck = seat == LEARNER && game.s.eventCards;
        if (!alchemist && !deck && game.rigDice.isEmpty()) game.rigDice.add(seat == LEARNER ? st.friendlyRoll(seat) : st.quietRoll(seat));
        if (game.ck && game.rigEvent.isEmpty()) game.rigEvent.add(quietFace());
    }

    /** An event-die gate that draws as few progress cards as possible; never the barbarian ship. */
    private String quietFace() {
        int best = 0, fewest = Integer.MAX_VALUE;
        for (int t : TRACK_ORDER) {
            int c = 0;
            for (Player p : game.players) if (p.impr[t] >= 1) c++;
            if (c < fewest) { fewest = c; best = t; }
        }
        return Game.TRACKS[best];
    }

    /** Lets opponents play until the game needs the learner (or 300 moves, as a safety net). */
    private void runBots() {
        for (int guard = 0; guard < 300 && game.winner < 0; guard++) {
            if (!botMove()) return;
        }
    }

    private boolean botMove() {
        if (!game.pending.isEmpty()) {
            int grp = game.activeGroup();
            for (Game.Task t : game.pending) {
                if (t.group != grp) continue;
                if (t.player == LEARNER) return false;
            }
            for (Game.Task t : List.copyOf(game.pending)) {
                if (t.group != grp) continue;
                Map<String, Object> a = lesson.bot.apply(st, t);
                try {
                    game.act(t.player, a != null ? a : game.autoAction(t, st.rng()));
                } catch (GameException e) {
                    // A scripted choice that no longer fits: let the game choose instead.
                    game.act(t.player, game.autoAction(t, st.rng()));
                }
                return true;
            }
        }
        for (Game.Offer o : List.copyOf(game.offers)) {
            if (o.from != LEARNER) continue;
            for (int p = 1; p < game.n; p++) {
                if ((o.to != -1 && o.to != p) || o.responses.containsKey(p)) continue;
                boolean yes = game.players[p].hand.has(o.get) && lesson.botAccepts.test(st, o, p);
                game.act(p, Map.of("type", "respond", "id", o.id, "accept", yes));
                return true;
            }
        }
        switch (game.phase) {
            case "setup" -> {
                if (game.current == LEARNER) return false;
                st.setupStep();
                return true;
            }
            case "specialBuild" -> {
                int who = game.sbQueue.isEmpty() ? LEARNER : game.sbQueue.get(0);
                if (who == LEARNER) return false;
                game.act(who, Map.of("type", "sbPass"));
                return true;
            }
            case "roll" -> {
                if (game.current == LEARNER) return false;
                Map<String, Object> roll = Map.of("type", "roll");
                prepareRoll(game.current, roll);
                game.act(game.current, roll);
                return true;
            }
            case "main" -> {
                if (game.current == LEARNER) return false;
                game.act(game.current, Map.of("type", "endTurn"));
                return true;
            }
            default -> { return false; }
        }
    }

    // ---------------------------------------------------------------- view

    public Focus focus() {
        Step s = current();
        if (s == null || s.focus == null) return Focus.none();
        try {
            return s.focus.apply(st);
        } catch (RuntimeException e) {
            return Focus.none();
        }
    }

    public Map<String, Object> state() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("lesson", lesson.id);
        m.put("mode", lesson.mode);
        m.put("title", lesson.title.json());
        m.put("step", step);
        m.put("steps", lesson.steps.size());
        m.put("done", finished);
        m.put("next", Lessons.after(lesson.id));
        Step s = current();
        if (s == null) return m;
        m.put("kind", s.kind.name().toLowerCase());
        m.put("text", s.text.json());
        m.put("hint", (s.hint != null ? s.hint : s.text).json());
        if (s.kind == Step.Kind.QUIZ) {
            List<Object> opts = new ArrayList<>();
            for (int i : order) opts.add(s.options.get(i).json());
            m.put("options", opts);
            m.put("wrong", List.copyOf(wrong));
            m.put("answered", answered);
            if (answered != null && s.explain != null) m.put("explain", s.explain.json());
        }
        m.put("focus", focus().json());
        return m;
    }
}
