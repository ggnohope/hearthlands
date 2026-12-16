package com.hearthlands.game;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Random;

/** A multiset of cards: 5 resources followed by 3 commodities (Cities &amp; Knights). */
public final class Bag {
    public static final String[] NAMES = {"brick", "lumber", "wool", "grain", "ore", "paper", "cloth", "coin"};
    public static final int BRICK = 0, LUMBER = 1, WOOL = 2, GRAIN = 3, ORE = 4, PAPER = 5, CLOTH = 6, COIN = 7;
    public static final int SIZE = 8, RESOURCES = 5;

    public static final Bag ROAD = of(BRICK, 1, LUMBER, 1);
    public static final Bag SHIP = of(LUMBER, 1, WOOL, 1);
    public static final Bag SETTLEMENT = of(BRICK, 1, LUMBER, 1, WOOL, 1, GRAIN, 1);
    public static final Bag CITY = of(GRAIN, 2, ORE, 3);
    public static final Bag DEV = of(WOOL, 1, GRAIN, 1, ORE, 1);
    public static final Bag KNIGHT = of(WOOL, 1, ORE, 1);
    public static final Bag ACTIVATE = of(GRAIN, 1);
    public static final Bag WALL = of(BRICK, 2);
    public static final Bag MEDICINE = of(GRAIN, 1, ORE, 2);
    public static final Bag BRIDGE = of(BRICK, 2, LUMBER, 1);

    private final int[] n = new int[SIZE];

    public static Bag of(int... pairs) {
        Bag b = new Bag();
        for (int i = 0; i < pairs.length; i += 2) b.n[pairs[i]] += pairs[i + 1];
        return b;
    }

    public static int index(String name) {
        for (int i = 0; i < SIZE; i++) if (NAMES[i].equals(name)) return i;
        throw new GameException("bad_card");
    }

    public int get(int r) { return n[r]; }
    public void add(int r, int c) { n[r] += c; }
    public void add(Bag o) { for (int i = 0; i < SIZE; i++) n[i] += o.n[i]; }
    public void sub(Bag o) { for (int i = 0; i < SIZE; i++) n[i] -= o.n[i]; }

    public boolean has(Bag o) {
        for (int i = 0; i < SIZE; i++) if (n[i] < o.n[i]) return false;
        return true;
    }

    public int total() { return resources() + commodities(); }
    public int resources() { int t = 0; for (int i = 0; i < RESOURCES; i++) t += n[i]; return t; }
    public int commodities() { int t = 0; for (int i = RESOURCES; i < SIZE; i++) t += n[i]; return t; }

    public boolean isEmpty() { return total() == 0; }

    public Bag copy() { Bag b = new Bag(); System.arraycopy(n, 0, b.n, 0, SIZE); return b; }

    /** Index of a uniformly random card in the bag, restricted to [from, to), or -1. */
    public int random(Random rng, int from, int to) {
        int t = 0;
        for (int i = from; i < to; i++) t += n[i];
        if (t == 0) return -1;
        int k = rng.nextInt(t);
        for (int i = from; i < to; i++) { k -= n[i]; if (k < 0) return i; }
        return -1;
    }

    public int random(Random rng) { return random(rng, 0, SIZE); }

    public Map<String, Object> toJson() {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i < SIZE; i++) if (n[i] != 0) m.put(NAMES[i], n[i]);
        return m;
    }

    public static Bag fromJson(Object o) {
        Bag b = new Bag();
        if (!(o instanceof Map<?, ?> m)) return b;
        for (var e : m.entrySet()) {
            int c = ((Number) e.getValue()).intValue();
            if (c < 0 || c > 99) throw new GameException("bad_amount");
            b.n[index(String.valueOf(e.getKey()))] += c;
        }
        return b;
    }
}
