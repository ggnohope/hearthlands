package com.hearthlands.tutorial;

import com.hearthlands.game.Stage;

import java.util.*;
import java.util.function.*;

/** One beat of a lesson: something to read, a question to answer, or a move to make. */
public final class Step {
    public enum Kind { INFO, QUIZ, DO }

    final Kind kind;
    final Text text;
    Text hint;
    final List<Text> options = new ArrayList<>();
    int answer = -1;
    Text explain;
    Want want;
    /** Done once this holds after a move; without it, one accepted move finishes the step. */
    Predicate<Stage> until;
    /** A move that completes (or advances) the step, for the "show me" button and the lesson checker. */
    Function<Stage, Map<String, Object>> solve;
    Function<Stage, Focus> focus;
    /** Runs when the step begins: rig the dice, script an opponent's move. */
    Consumer<Stage> enter;

    Step(Kind kind, Text text) {
        this.kind = kind;
        this.text = text;
    }
}
