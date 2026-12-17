package com.hearthlands.tutorial;

import com.hearthlands.game.Game;
import com.hearthlands.game.Settings;
import com.hearthlands.game.Stage;

import java.util.*;
import java.util.function.*;

/**
 * A tutorial lesson: a prepared position on a real game plus a list of steps. Built fluently;
 * hint/focus/solve/until/enter apply to the step added last.
 *
 * <pre>
 * new Lesson("base-build", "base")
 *     .title("Xây dựng", "Building")
 *     .setup(st -> { st.autoSetup(); st.turn(0, "main"); })
 *     .info("…", "…")
 *     .act("…", "…", Want.build("road")).focus(st -> Focus.e(st.legalRoads(0)))
 *     .quiz("…", "…").opt("…", "…").right("…", "…").explain("…", "…");
 * </pre>
 */
public final class Lesson {
    public final String id, mode;
    Text title = Text.of("", ""), summary = Text.of("", "");
    final Settings settings = new Settings();
    int players = 3;
    long seed = 1;
    Consumer<Stage> setup = Stage::autoSetup;
    final List<Step> steps = new ArrayList<>();
    /** Chooses for an opponent's pending task; null falls back to the game's automatic choice. */
    BiFunction<Stage, Game.Task, Map<String, Object>> bot = (st, t) -> null;
    /** Whether opponent `seat` accepts the learner's offer. */
    TriPredicate botAccepts = (st, o, seat) -> false;

    @FunctionalInterface
    public interface TriPredicate { boolean test(Stage st, Game.Offer o, int seat); }

    public Lesson(String id, String mode) {
        this.id = id;
        this.mode = mode;
        settings.taskTimeout = 0;
        settings.offerTimeout = 0;
    }

    public Lesson title(String vi, String en) { title = Text.of(vi, en); return this; }

    public Lesson summary(String vi, String en) { summary = Text.of(vi, en); return this; }

    public Lesson settings(Consumer<Settings> c) { c.accept(settings); return this; }

    public Lesson players(int n) { players = n; return this; }

    public Lesson seed(long s) { seed = s; return this; }

    public Lesson setup(Consumer<Stage> c) { setup = c; return this; }

    public Lesson bot(BiFunction<Stage, Game.Task, Map<String, Object>> f) { bot = f; return this; }

    public Lesson botAccepts(TriPredicate p) { botAccepts = p; return this; }

    // ---------------------------------------------------------------- steps

    public Lesson info(String vi, String en) { steps.add(new Step(Step.Kind.INFO, Text.of(vi, en))); return this; }

    public Lesson quiz(String vi, String en) { steps.add(new Step(Step.Kind.QUIZ, Text.of(vi, en))); return this; }

    /** A wrong answer for the quiz just added. */
    public Lesson opt(String vi, String en) { last().options.add(Text.of(vi, en)); return this; }

    /** The right answer for the quiz just added. */
    public Lesson right(String vi, String en) {
        Step s = last();
        s.answer = s.options.size();
        s.options.add(Text.of(vi, en));
        return this;
    }

    public Lesson explain(String vi, String en) { last().explain = Text.of(vi, en); return this; }

    public Lesson act(String vi, String en, Want want) {
        Step s = new Step(Step.Kind.DO, Text.of(vi, en));
        s.want = want;
        steps.add(s);
        return this;
    }

    public Lesson hint(String vi, String en) { last().hint = Text.of(vi, en); return this; }

    public Lesson focus(Function<Stage, Focus> f) { last().focus = f; return this; }

    public Lesson solve(Function<Stage, Map<String, Object>> f) { last().solve = f; return this; }

    public Lesson until(Predicate<Stage> p) { last().until = p; return this; }

    public Lesson enter(Consumer<Stage> c) { last().enter = c; return this; }

    private Step last() { return steps.get(steps.size() - 1); }

    public Map<String, Object> settingsJson() { return settings.toJson(); }

    public Map<String, Object> catalogEntry() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id);
        m.put("mode", mode);
        m.put("title", title.json());
        m.put("summary", summary.json());
        m.put("steps", steps.size());
        return m;
    }

    /** Checks the lesson is well formed; called when the catalog is built. */
    void validate() {
        for (int i = 0; i < steps.size(); i++) {
            Step s = steps.get(i);
            String where = id + " step " + (i + 1);
            if (s.kind == Step.Kind.QUIZ && (s.answer < 0 || s.options.size() < 2)) throw new IllegalStateException(where + ": quiz needs options and a right answer");
            if (s.kind == Step.Kind.DO && s.want == null) throw new IllegalStateException(where + ": no expected move");
        }
    }
}
