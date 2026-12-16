package com.hearthlands.tutorial;

import java.util.LinkedHashMap;
import java.util.Map;

/** A line of lesson text in both interface languages. */
public record Text(String vi, String en) {
    public static Text of(String vi, String en) { return new Text(vi, en); }

    public Map<String, Object> json() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("vi", vi);
        m.put("en", en);
        return m;
    }
}
