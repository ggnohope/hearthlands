package com.hearthlands.game;

import java.util.*;

/** Per-player state inside a game. */
public class Player {
    public final int seat;
    public final Bag hand = new Bag();
    /** Base-game development cards: playable ones, and ones bought this turn. */
    public final List<String> dev = new ArrayList<>(), devNew = new ArrayList<>();
    public int knightsPlayed;
    /** Cities &amp; Knights improvement levels: trade, politics, science. */
    public final int[] impr = new int[3];
    public final List<String> progress = new ArrayList<>();
    public int defenderVP, progressVP, islandVP;
    public final Set<Integer> islands = new HashSet<>(), setupIslands = new HashSet<>();
    /** Fishermen fish tokens (values 1–3). */
    public final List<Integer> fish = new ArrayList<>();
    /** Traders & Barbarians: gold coins (never stolen, not part of the hand) and captured barbarians. */
    public int gold, prisoners;

    public Player(int seat) { this.seat = seat; }

    public int fishTotal() { return fish.stream().mapToInt(Integer::intValue).sum(); }

    public int hiddenVP() {
        int n = 0;
        for (String d : dev) if (d.equals("vp")) n++;
        for (String d : devNew) if (d.equals("vp")) n++;
        return n;
    }
}
