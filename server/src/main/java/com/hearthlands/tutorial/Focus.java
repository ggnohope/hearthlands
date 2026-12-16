package com.hearthlands.tutorial;

import java.util.*;

/** What the coach highlights: spots on the board and parts of the interface (by data-tut name). */
public final class Focus {
    public final List<Integer> vertices = new ArrayList<>(), edges = new ArrayList<>(), hexes = new ArrayList<>();
    public final List<String> ui = new ArrayList<>();

    public static Focus none() { return new Focus(); }

    public static Focus ui(String... names) { return new Focus().andUi(names); }

    public static Focus v(Collection<Integer> vs) { Focus f = new Focus(); f.vertices.addAll(vs); return f; }

    public static Focus v(int... vs) { Focus f = new Focus(); for (int x : vs) f.vertices.add(x); return f; }

    public static Focus e(Collection<Integer> es) { Focus f = new Focus(); f.edges.addAll(es); return f; }

    public static Focus e(int... es) { Focus f = new Focus(); for (int x : es) f.edges.add(x); return f; }

    public static Focus h(Collection<Integer> hs) { Focus f = new Focus(); f.hexes.addAll(hs); return f; }

    public static Focus h(int... hs) { Focus f = new Focus(); for (int x : hs) f.hexes.add(x); return f; }

    public Focus andUi(String... names) { ui.addAll(List.of(names)); return this; }

    public Focus andV(Collection<Integer> vs) { vertices.addAll(vs); return this; }

    public Focus andE(Collection<Integer> es) { edges.addAll(es); return this; }

    public Focus andH(Collection<Integer> hs) { hexes.addAll(hs); return this; }

    public Map<String, Object> json() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("vertices", vertices);
        m.put("edges", edges);
        m.put("hexes", hexes);
        m.put("ui", ui);
        return m;
    }
}
