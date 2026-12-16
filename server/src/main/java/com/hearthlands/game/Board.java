package com.hearthlands.game;

import java.util.*;

/**
 * Hex board geometry (pointy-top, axial coordinates, hex radius 1).
 * Vertices and edges are derived from the hexes and deduplicated by position,
 * so any map shape works (base, 5–6 players, Seafarers islands).
 */
public class Board {
    public static final double SQ3 = Math.sqrt(3);
    private static final int[][] DIRS = {{1, 0}, {1, -1}, {0, -1}, {-1, 0}, {-1, 1}, {0, 1}};

    public static final class Hex {
        public int id, q, r, number, island = -1;
        public String terrain;
        public boolean home;
        public double x, y;
        public final int[] v = new int[6];
        public final int[] e = new int[6];
    }

    public static final class Vertex {
        public int id, harbor = -1;
        public double x, y;
        public final List<Integer> hexes = new ArrayList<>(), edges = new ArrayList<>(), adj = new ArrayList<>();
    }

    public static final class Edge {
        public int id, a, b;
        public final List<Integer> hexes = new ArrayList<>();
        public int other(int v) { return v == a ? b : a; }
    }

    /** type: -1 = generic 3:1, otherwise the resource traded 2:1. */
    public record Harbor(int edge, int type, int hex) {}

    /** Fishermen of Catan fishing ground on a coastal edge. */
    public record Fishing(int edge, int number, int hex) {}

    public final List<Hex> hexes = new ArrayList<>();
    public final List<Vertex> vertices = new ArrayList<>();
    public final List<Edge> edges = new ArrayList<>();
    public final List<Harbor> harbors = new ArrayList<>();
    public final List<Fishing> fishing = new ArrayList<>();
    /** Fog Islands: hidden tiles still to be revealed, and their number tokens. */
    public int fogCount;
    /** Traders & Barbarians: centre hex (oasis / castle), river chains (coast inward, ending in a swamp), bridge sites. */
    public int center = -1;
    public final List<List<Integer>> rivers = new ArrayList<>();
    public final List<Integer> bridgeSites = new ArrayList<>();
    public final List<String> fogStack = new ArrayList<>();
    public final List<Integer> fogTokens = new ArrayList<>();
    private final Map<Long, Integer> hexAt = new HashMap<>();

    public Hex addHex(int q, int r, String terrain) {
        Hex h = new Hex();
        h.id = hexes.size();
        h.q = q;
        h.r = r;
        h.terrain = terrain;
        h.x = SQ3 * (q + r / 2.0);
        h.y = 1.5 * r;
        hexes.add(h);
        hexAt.put(key(q, r), h.id);
        return h;
    }

    public boolean has(int q, int r) { return hexAt.containsKey(key(q, r)); }

    private static long key(int q, int r) { return ((long) q << 32) ^ (r & 0xffffffffL); }

    public List<Integer> neighbors(int hex) {
        Hex h = hexes.get(hex);
        List<Integer> out = new ArrayList<>(6);
        for (int[] d : DIRS) {
            Integer o = hexAt.get(key(h.q + d[0], h.r + d[1]));
            if (o != null) out.add(o);
        }
        return out;
    }

    /** Builds vertices and edges once every hex is added. */
    public void build() {
        Map<String, Integer> vAt = new HashMap<>();
        Map<String, Integer> eAt = new HashMap<>();
        for (Hex h : hexes) {
            for (int i = 0; i < 6; i++) {
                double ang = Math.toRadians(60 * i - 30);
                double x = h.x + Math.cos(ang), y = h.y + Math.sin(ang);
                String k = Math.round(x * 100) + "," + Math.round(y * 100);
                Integer id = vAt.get(k);
                if (id == null) {
                    Vertex v = new Vertex();
                    v.id = id = vertices.size();
                    v.x = Math.round(x * 1000) / 1000.0;
                    v.y = Math.round(y * 1000) / 1000.0;
                    vertices.add(v);
                    vAt.put(k, id);
                }
                h.v[i] = id;
                vertices.get(id).hexes.add(h.id);
            }
            for (int i = 0; i < 6; i++) {
                int a = h.v[i], b = h.v[(i + 1) % 6];
                String k = Math.min(a, b) + "-" + Math.max(a, b);
                Integer id = eAt.get(k);
                if (id == null) {
                    Edge e = new Edge();
                    e.id = id = edges.size();
                    e.a = a;
                    e.b = b;
                    edges.add(e);
                    eAt.put(k, id);
                    vertices.get(a).edges.add(id);
                    vertices.get(b).edges.add(id);
                    vertices.get(a).adj.add(b);
                    vertices.get(b).adj.add(a);
                }
                h.e[i] = id;
                edges.get(id).hexes.add(h.id);
            }
        }
    }

    // ---- terrain helpers ----

    public static boolean isSea(String t) { return "sea".equals(t); }

    public static int resource(String t) {
        return switch (t) {
            case "hills" -> Bag.BRICK;
            case "forest" -> Bag.LUMBER;
            case "pasture" -> Bag.WOOL;
            case "fields" -> Bag.GRAIN;
            case "mountains" -> Bag.ORE;
            default -> -1;
        };
    }

    /** Commodity a city produces on this terrain in Cities &amp; Knights. */
    public static int commodity(String t) {
        return switch (t) {
            case "forest" -> Bag.PAPER;
            case "pasture" -> Bag.CLOTH;
            case "mountains" -> Bag.COIN;
            default -> -1;
        };
    }

    public static boolean producing(String t) { return resource(t) >= 0 || "gold".equals(t); }

    public Hex hex(int id) { return hexes.get(id); }
    public Vertex vertex(int id) { return vertices.get(id); }
    public Edge edge(int id) { return edges.get(id); }

    public boolean land(int hex) {
        String t = hexes.get(hex).terrain;
        return !isSea(t) && !t.equals("fog");
    }

    public boolean vertexLand(int v) {
        for (int h : vertices.get(v).hexes) if (land(h)) return true;
        return false;
    }

    public boolean edgeLand(int e) {
        for (int h : edges.get(e).hexes) if (land(h)) return true;
        return false;
    }

    public boolean edgeSea(int e) {
        Edge ed = edges.get(e);
        if (ed.hexes.size() < 2) return true;
        for (int h : ed.hexes) if (isSea(hexes.get(h).terrain)) return true;
        return false;
    }

    public boolean edgeTouchesHex(int e, int hex) { return hex >= 0 && edges.get(e).hexes.contains(hex); }

    public boolean riverHex(int h) {
        for (List<Integer> r : rivers) if (r.contains(h)) return true;
        return false;
    }

    /** Coastal land hexes (touching the sea frame). */
    public List<Integer> coastal() {
        List<Integer> out = new ArrayList<>();
        for (Hex h : hexes) {
            if (!land(h.id)) continue;
            for (int o : neighbors(h.id)) if (isSea(hex(o).terrain)) { out.add(h.id); break; }
        }
        return out;
    }

    public boolean vertexOnHomeIsland(int v) {
        for (int h : vertices.get(v).hexes) if (land(h) && hexes.get(h).home) return true;
        return false;
    }
}
