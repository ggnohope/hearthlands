package com.hearthlands.tutorial;

import com.hearthlands.game.Stage;

import java.util.*;
import java.util.function.BiPredicate;

/** The kind of action a lesson step waits for. Anything else is refused with the step's hint. */
public final class Want {
    final String type;
    private final Map<String, Object> eq = new LinkedHashMap<>();
    private final Map<String, Character> focusKeys = new LinkedHashMap<>();
    private BiPredicate<Map<String, Object>, Stage> extra;

    private Want(String type) { this.type = type; }

    public static Want of(String type) { return new Want(type); }

    public static Want build(String what) { return of("build").with("what", what); }

    /** The action's field must equal the value (numbers compare by value). */
    public Want with(String key, Object value) { eq.put(key, value); return this; }

    /** The action's field must be one of the highlighted vertices ('v'), edges ('e') or hexes ('h'). */
    public Want onFocus(String key, char list) { focusKeys.put(key, list); return this; }

    public Want check(BiPredicate<Map<String, Object>, Stage> test) { extra = test; return this; }

    boolean matches(Map<String, Object> a, Focus f, Stage st) {
        if (!type.equals(a.get("type"))) return false;
        for (var e : eq.entrySet()) if (!same(e.getValue(), a.get(e.getKey()))) return false;
        for (var e : focusKeys.entrySet()) {
            if (!(a.get(e.getKey()) instanceof Number n)) return false;
            List<Integer> list = switch (e.getValue()) {
                case 'v' -> f.vertices;
                case 'e' -> f.edges;
                default -> f.hexes;
            };
            if (!list.isEmpty() && !list.contains(n.intValue())) return false;
        }
        return extra == null || extra.test(a, st);
    }

    private static boolean same(Object want, Object got) {
        if (want instanceof Number w && got instanceof Number g) return w.doubleValue() == g.doubleValue();
        return Objects.equals(want, got);
    }
}
