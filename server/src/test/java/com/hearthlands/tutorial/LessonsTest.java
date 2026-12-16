package com.hearthlands.tutorial;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

import java.util.*;
import java.util.stream.Stream;

/** Plays every lesson to the end with its model answers (and a wrong answer to each quiz first). */
class LessonsTest {
    static Stream<String> lessonIds() {
        return Lessons.all().stream().map(l -> l.id);
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("lessonIds")
    void finishesWithModelAnswers(String id) {
        check(Lessons.get(id));
    }

    static void check(Lesson l) {
        TutorialSession s = new TutorialSession(l);
        for (int guard = 0; guard < 400 && !s.finished(); guard++) {
            Step st = s.current();
            int before = s.stepIndex();
            switch (st.kind) {
                case INFO -> must(s.next(), l, before);
                case QUIZ -> {
                    int right = s.rightPosition(), wrong = right == 0 ? 1 : 0;
                    must(s.answer(wrong), l, before);
                    if (s.next() == null) throw new RuntimeException("step " + (before + 1) + ": quiz advanced on a wrong answer");
                    must(s.answer(right), l, before);
                    must(s.next(), l, before);
                }
                case DO -> {
                    if (st.want.type.equals("roll") || st.want.type.equals("endTurn")) {
                        if (!"tut_wrong".equals(s.act(Map.of("type", "buyDevNope")))) throw new RuntimeException("step " + (before + 1) + ": wrong move accepted");
                    }
                    Map<String, Object> a = s.solution(st);
                    if (a == null) throw new RuntimeException("step " + (before + 1) + ": no model move (" + st.want.type + ")");
                    String err = s.act(a);
                    if (err != null) throw new RuntimeException("step " + (before + 1) + ": model move " + a + " refused: " + err);
                }
            }
            s.state();
        }
        if (!s.finished()) throw new RuntimeException("did not finish (stuck at step " + (s.stepIndex() + 1) + ")");
    }

    private static void must(String err, Lesson l, int step) {
        if (err != null) throw new RuntimeException("step " + (step + 1) + ": " + err);
    }
}
