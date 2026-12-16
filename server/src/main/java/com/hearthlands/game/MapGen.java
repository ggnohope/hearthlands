package com.hearthlands.game;

import java.util.*;

/**
 * Random map generation. Seafarers maps come from scenario templates (odd rows shifted right):
 * '~' sea, 'L' home land, 'I' outer land, 'F' fog, 'D' fixed desert.
 */
public final class MapGen {
    private MapGen() {}

    /**
     * A Seafarers scenario. setupAnywhere: starting settlements may go on any island (otherwise only on
     * 'L' land). islandBonus: 2 VP for the first settlement on each island you did not start on.
     * desertSplits: desert hexes separate regions, so land across the desert counts as a new island.
     */
    public record Scenario(String id, int vp, boolean setupAnywhere, boolean islandBonus, boolean desertSplits,
                           String[] small, String[] large) {}

    public static final Map<String, Scenario> SCENARIOS = new LinkedHashMap<>();

    static {
        add(new Scenario("newShores", 14, false, true, false, new String[]{
                "~~~~~~~~~~",
                "~~LLL~~II~",
                "~~LLLL~~I~",
                "~LLLLL~~~~",
                "~~LLLL~II~",
                "~~LLL~~I~~",
                "~I~~~~~~I~",
                "~~~~~~~~~~",
        }, new String[]{
                "~~~~~~~~~~~~",
                "~~LLL~~~II~~",
                "~~LLLL~~III~",
                "~LLLLL~~~~~~",
                "~LLLLLL~~II~",
                "~LLLLL~~III~",
                "~~LLLL~~~~~~",
                "~~LLL~~II~I~",
                "~I~~~~~~I~~~",
                "~~~~~~~~~~~~",
        }));
        add(new Scenario("fourIslands", 13, true, true, false, new String[]{
                "~~~~~~~~~~",
                "~LL~~~~LL~",
                "~LLL~~LLL~",
                "~~L~~~~L~~",
                "~~~~~~~~~~",
                "~LL~~~~LL~",
                "~LLL~~LLL~",
                "~~L~~~~L~~",
                "~~~~~~~~~~",
        }, new String[]{
                "~~~~~~~~~~~~~~~",
                "~LL~~~LL~~~~LL~",
                "~LLL~~LLL~~LLL~",
                "~~L~~~~L~~~~L~~",
                "~~~~~~~~~~~~~~~",
                "~LL~~~LL~~~~LL~",
                "~LLL~~LLL~~LLL~",
                "~~L~~~~L~~~~L~~",
                "~~~~~~~~~~~~~~~",
        }));
        add(new Scenario("fogIslands", 12, false, false, false, new String[]{
                "~~~~~~~~~~",
                "~~LLL~FFF~",
                "~~LLLL~FF~",
                "~LLLLL~FF~",
                "~~LLLL~FF~",
                "~~LLL~FFF~",
                "~~~~~~FF~~",
                "~~~~~~~~~~",
        }, new String[]{
                "~~~~~~~~~~~~",
                "~~LLL~~FFFF~",
                "~~LLLL~FFFF~",
                "~LLLLL~~FFF~",
                "~LLLLLL~FFF~",
                "~LLLLL~~FFF~",
                "~~LLLL~FFFF~",
                "~~LLL~~FFF~~",
                "~~~~~~FFF~~~",
                "~~~~~~~~~~~~",
        }));
        add(new Scenario("throughDesert", 14, false, true, true, new String[]{
                "~~~~~~~~~~",
                "~~LLLDII~~",
                "~LLLLDIII~",
                "~LLLLDII~~",
                "~~LLLDII~~",
                "~~~LLD~~I~",
                "~I~~~~~~I~",
                "~~~~~~~~~~",
        }, new String[]{
                "~~~~~~~~~~~~",
                "~~LLLLDII~~~",
                "~LLLLLDIII~~",
                "~LLLLLDII~~~",
                "~LLLLLDIII~~",
                "~~LLLLDII~~~",
                "~~LLLLD~~~I~",
                "~~~~~~~~~~I~",
                "~I~~~~~~I~~~",
                "~~~~~~~~~~~~",
        }));
        add(new Scenario("newWorld", 12, true, true, false, null, null));
    }

    private static void add(Scenario s) { SCENARIOS.put(s.id(), s); }

    public static Scenario scenario(String id) { return SCENARIOS.getOrDefault(id, SCENARIOS.get("newShores")); }

    private static final int[] TOKENS_SMALL = {2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12};
    private static final int[] TOKENS_LARGE = {2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12};
    private static final int[] TOKENS_EXTRA = {5, 9, 4, 10, 6, 8, 3, 11, 2, 12};
    private static final int[] TOKENS_ISLAND = {3, 4, 5, 6, 8, 9, 10, 11, 4, 5, 9, 10, 2, 12, 6, 8, 3, 11, 5, 9};
    private static final String[] RES_TERRAINS = {"hills", "forest", "pasture", "fields", "mountains"};
    private static final int[][] ODD_ROW = {{0, -1}, {0, 1}, {-1, 0}, {-1, 1}, {1, 0}, {1, 1}};
    private static final int[][] EVEN_ROW = {{0, -1}, {0, 1}, {-1, -1}, {-1, 0}, {1, -1}, {1, 0}};

    public static Board generate(Settings s, int players, Random rng) {
        boolean large = players > 4;
        Board b = new Board();
        List<Board.Hex> home = new ArrayList<>(), outer = new ArrayList<>();
        Scenario sc = s.seafarers ? scenario(s.scenario) : null;

        if (sc != null) {
            String[] tpl = sc.small() == null ? randomWorld(large, rng) : large ? sc.large() : sc.small();
            for (int row = 0; row < tpl.length; row++) {
                for (int col = 0; col < tpl[row].length(); col++) {
                    char c = tpl[row].charAt(col);
                    if (c == '.') continue;
                    int q = col - (row - (row & 1)) / 2;
                    String terrain = switch (c) {
                        case '~' -> "sea";
                        case 'F' -> "fog";
                        case 'D' -> "desert";
                        default -> "?";
                    };
                    Board.Hex h = b.addHex(q, row, terrain);
                    if (c == 'L') home.add(h);
                    if (c == 'I') outer.add(h);
                    if (c == 'F') b.fogCount++;
                }
            }
        } else {
            int[] rows = large ? new int[]{3, 4, 5, 6, 5, 4, 3} : new int[]{3, 4, 5, 4, 3};
            int qs = 0, r0 = -rows.length / 2;
            for (int i = 0; i < rows.length; i++) {
                if (i > 0 && rows[i] > rows[i - 1]) qs--;
                for (int k = 0; k < rows[i]; k++) home.add(b.addHex(qs + k, r0 + i, "?"));
            }
            List<int[]> frame = new ArrayList<>();
            for (Board.Hex h : home)
                for (int[] d : new int[][]{{1, 0}, {1, -1}, {0, -1}, {-1, 0}, {-1, 1}, {0, 1}})
                    frame.add(new int[]{h.q + d[0], h.r + d[1]});
            for (int[] f : frame) if (!b.has(f[0], f[1])) b.addHex(f[0], f[1], "sea");
        }

        String tb = s.tb();
        Map<Board.Hex, String> fixed = sc == null && !tb.equals("none") ? tbLayout(b, home, tb, large, rng) : Map.of();
        if (!fixed.isEmpty()) {
            fixed.forEach((h, t) -> h.terrain = t);
            home = new ArrayList<>(home);
            home.removeIf(fixed::containsKey);
        }

        // Home land: the classic tile set when the size matches, otherwise a balanced mix.
        List<String> pool;
        if (!fixed.isEmpty()) {
            pool = classic(large);
            pool.removeIf(t -> t.equals("desert"));
            String spare = tb.equals("rivers") ? "pasture" : "forest";
            while (pool.size() > home.size()) pool.remove(spare);
            while (pool.size() < home.size()) pool.add("desert");
        } else if (home.size() == 19 || home.size() == 30) {
            pool = new ArrayList<>();
            boolean big = home.size() == 30;
            addN(pool, "hills", big ? 5 : 3);
            addN(pool, "forest", big ? 6 : 4);
            addN(pool, "pasture", big ? 6 : 4);
            addN(pool, "fields", big ? 6 : 4);
            addN(pool, "mountains", big ? 5 : 3);
            addN(pool, "desert", big ? 2 : 1);
        } else {
            boolean anywhere = sc != null && sc.setupAnywhere();
            pool = balanced(home.size(), anywhere ? (large ? 2 : 1) : 0, anywhere ? (large ? 2 : 1) : 0, rng);
        }
        if (s.fishermen) pool.replaceAll(t -> t.equals("desert") ? "lake" : t);
        Collections.shuffle(pool, rng);
        boolean homeFlag = sc == null || !sc.setupAnywhere();
        for (int i = 0; i < home.size(); i++) {
            home.get(i).terrain = pool.get(i);
            home.get(i).home = homeFlag;
        }
        List<String> op = balanced(outer.size(), Math.max(outer.isEmpty() ? 0 : 2, outer.size() / 5), 0, rng);
        Collections.shuffle(op, rng);
        for (int i = 0; i < outer.size(); i++) outer.get(i).terrain = op.get(i);

        if (b.fogCount > 0) {
            // About a third of the fog hides open sea; the rest is land, with a couple of gold fields.
            int sea = b.fogCount / 3;
            addN(b.fogStack, "sea", sea);
            b.fogStack.addAll(balanced(b.fogCount - sea, 2, 0, rng));
            Collections.shuffle(b.fogStack, rng);
            for (int t : TOKENS_ISLAND) b.fogTokens.add(t);
            Collections.shuffle(b.fogTokens, rng);
        }

        b.build();
        for (List<Integer> river : b.rivers)
            for (int i = 0; i + 1 < river.size(); i++)
                for (int e : b.hex(river.get(i)).e) if (b.edge(e).hexes.contains(river.get(i + 1))) b.bridgeSites.add(e);
        assignNumbers(b, home, outer, rng);
        assignIslands(b, sc != null && sc.desertSplits());
        placeCoastal(b, s, large, sc != null && sc.setupAnywhere(), rng);
        return b;
    }

    private static void addN(List<String> l, String t, int n) { for (int i = 0; i < n; i++) l.add(t); }

    private static List<String> classic(boolean big) {
        List<String> pool = new ArrayList<>();
        addN(pool, "hills", big ? 5 : 3);
        addN(pool, "forest", big ? 6 : 4);
        addN(pool, "pasture", big ? 6 : 4);
        addN(pool, "fields", big ? 6 : 4);
        addN(pool, "mountains", big ? 5 : 3);
        addN(pool, "desert", big ? 2 : 1);
        return pool;
    }

    /**
     * Fixed tiles of a Traders &amp; Barbarians scenario on the classic island: the centre hex becomes the
     * oasis or castle; Rivers lays a 4-hex and a 3-hex river from the coast inward, each ending in a swamp;
     * Barbarian Attack puts the desert(s) next to the castle.
     */
    private static Map<Board.Hex, String> tbLayout(Board b, List<Board.Hex> home, String tb, boolean large, Random rng) {
        double cx = home.stream().mapToDouble(h -> h.x).average().orElse(0), cy = home.stream().mapToDouble(h -> h.y).average().orElse(0);
        Board.Hex center = home.stream().min(Comparator.comparingDouble(h -> Math.hypot(h.x - cx, h.y - cy))).orElseThrow();
        b.center = center.id;
        Map<Board.Hex, String> fixed = new LinkedHashMap<>();
        switch (tb) {
            case "caravans" -> fixed.put(center, "oasis");
            case "barbarianAttack" -> {
                fixed.put(center, "castle");
                List<Board.Hex> inner = new ArrayList<>(home.stream().filter(h -> h != center && Math.hypot(h.x - center.x, h.y - center.y) < 2).toList());
                Collections.shuffle(inner, rng);
                for (int i = 0; i < (large ? 2 : 1) && i < inner.size(); i++) fixed.put(inner.get(i), "desert");
            }
            case "rivers" -> {
                List<Board.Hex> a = home.stream().filter(h -> h.r == center.r + 1).sorted(Comparator.comparingInt(h -> h.q)).limit(4).toList();
                List<Board.Hex> c = home.stream().filter(h -> h.r == center.r - 1).sorted(Comparator.comparingInt((Board.Hex h) -> h.q).reversed()).limit(3).toList();
                for (List<Board.Hex> river : List.of(a, c)) {
                    b.rivers.add(river.stream().map(h -> h.id).toList());
                    fixed.put(river.get(river.size() - 1), "swamp");
                }
            }
            default -> { }
        }
        return fixed;
    }

    /** count terrains: gold and desert as asked, the rest spread evenly over the five resources. */
    private static List<String> balanced(int count, int gold, int desert, Random rng) {
        List<String> out = new ArrayList<>();
        gold = Math.min(gold, count);
        desert = Math.min(desert, count - gold);
        addN(out, "gold", gold);
        addN(out, "desert", desert);
        List<String> res = new ArrayList<>(List.of(RES_TERRAINS));
        Collections.shuffle(res, rng);
        for (int i = 0; out.size() < count; i++) out.add(res.get(i % res.size()));
        return out;
    }

    private static List<Integer> tokens(int count) {
        List<Integer> out = new ArrayList<>();
        if (count == 28) for (int t : TOKENS_LARGE) out.add(t);
        else {
            for (int t : TOKENS_SMALL) out.add(t);
            for (int i = 0; out.size() < count; i++) out.add(TOKENS_EXTRA[i % TOKENS_EXTRA.length]);
        }
        return out;
    }

    private static void assignNumbers(Board b, List<Board.Hex> home, List<Board.Hex> outer, Random rng) {
        List<Board.Hex> homeProd = home.stream().filter(h -> Board.producing(h.terrain)).toList();
        List<Board.Hex> outerProd = outer.stream().filter(h -> Board.producing(h.terrain)).toList();
        List<Integer> ht = tokens(homeProd.size());
        List<Integer> ot = new ArrayList<>();
        for (int t : TOKENS_ISLAND) ot.add(t);
        for (int attempt = 0; attempt < 3000; attempt++) {
            Collections.shuffle(ht, rng);
            Collections.shuffle(ot, rng);
            for (int i = 0; i < homeProd.size(); i++) homeProd.get(i).number = ht.get(i % ht.size());
            for (int i = 0; i < outerProd.size(); i++) outerProd.get(i).number = ot.get(i % ot.size());
            if (redSpread(b)) return;
        }
    }

    /** True when no two 6/8 hexes touch. */
    private static boolean redSpread(Board b) {
        for (Board.Hex h : b.hexes) {
            if (h.number != 6 && h.number != 8) continue;
            for (int o : b.neighbors(h.id)) {
                int n = b.hex(o).number;
                if (n == 6 || n == 8) return false;
            }
        }
        return true;
    }

    /** Numbers connected land into islands (regions); with desertSplits the desert divides them. */
    static void assignIslands(Board b, boolean desertSplits) {
        for (Board.Hex h : b.hexes) h.island = -1;
        int id = 0;
        for (Board.Hex h : b.hexes) {
            if (!counts(b, h, desertSplits) || h.island >= 0) continue;
            Deque<Integer> stack = new ArrayDeque<>(List.of(h.id));
            h.island = id;
            while (!stack.isEmpty()) {
                for (int o : b.neighbors(stack.pop())) {
                    Board.Hex oh = b.hex(o);
                    if (counts(b, oh, desertSplits) && oh.island < 0) {
                        oh.island = id;
                        stack.push(o);
                    }
                }
            }
            id++;
        }
    }

    private static boolean counts(Board b, Board.Hex h, boolean desertSplits) {
        return b.land(h.id) && !(desertSplits && h.terrain.equals("desert"));
    }

    /** Harbors (and Fishermen fishing grounds) spread evenly around the coast where players start. */
    private static void placeCoastal(Board b, Settings s, boolean large, boolean anywhere, Random rng) {
        double cx = 0, cy = 0;
        int cnt = 0;
        for (Board.Hex h : b.hexes) if (start(b, h, anywhere)) { cx += h.x; cy += h.y; cnt++; }
        final double fx = cx / cnt, fy = cy / cnt;
        List<Integer> coast = new ArrayList<>();
        for (Board.Edge e : b.edges) {
            boolean startLand = false, sea = e.hexes.size() < 2;
            for (int h : e.hexes) {
                if (start(b, b.hex(h), anywhere)) startLand = true;
                if (Board.isSea(b.hex(h).terrain)) sea = true;
            }
            if (startLand && sea) coast.add(e.id);
        }
        coast.sort(Comparator.comparingDouble(e -> {
            Board.Edge ed = b.edge(e);
            double mx = (b.vertex(ed.a).x + b.vertex(ed.b).x) / 2, my = (b.vertex(ed.a).y + b.vertex(ed.b).y) / 2;
            return Math.atan2(my - fy, mx - fx);
        }));
        if (coast.isEmpty()) return;

        List<Integer> types = new ArrayList<>(List.of(-1, -1, -1, -1, Bag.BRICK, Bag.LUMBER, Bag.WOOL, Bag.GRAIN, Bag.ORE));
        if (large) types.addAll(List.of(-1, Bag.WOOL));
        Collections.shuffle(types, rng);
        Set<Integer> used = new HashSet<>();
        int offset = rng.nextInt(coast.size());
        List<Integer> spots = spread(b, coast, types.size(), offset, used);
        for (int i = 0; i < spots.size(); i++) {
            int e = spots.get(i);
            b.harbors.add(new Board.Harbor(e, types.get(i), seaHex(b, e)));
            b.vertex(b.edge(e).a).harbor = b.harbors.size() - 1;
            b.vertex(b.edge(e).b).harbor = b.harbors.size() - 1;
        }
        if (s.fishermen) {
            List<Integer> nums = new ArrayList<>(List.of(4, 5, 6, 8, 9, 10));
            if (large) nums.addAll(List.of(5, 9));
            Collections.shuffle(nums, rng);
            int fOffset = offset + coast.size() / (types.size() * 2);
            List<Integer> fs = spread(b, coast, nums.size(), fOffset, used);
            for (int i = 0; i < fs.size(); i++) b.fishing.add(new Board.Fishing(fs.get(i), nums.get(i), seaHex(b, fs.get(i))));
        }
    }

    private static boolean start(Board b, Board.Hex h, boolean anywhere) {
        return b.land(h.id) && (anywhere || h.home);
    }

    private static List<Integer> spread(Board b, List<Integer> coast, int count, int offset, Set<Integer> used) {
        List<Integer> out = new ArrayList<>();
        int size = coast.size();
        for (int i = 0; i < count; i++) {
            int start = (int) Math.round(offset + (double) i * size / count);
            for (int k = 0; k < size; k++) {
                int e = coast.get(Math.floorMod(start + k, size));
                Board.Edge ed = b.edge(e);
                if (used.contains(ed.a) || used.contains(ed.b)) continue;
                used.add(ed.a);
                used.add(ed.b);
                out.add(e);
                break;
            }
        }
        return out;
    }

    private static int seaHex(Board b, int e) {
        for (int h : b.edge(e).hexes) if (Board.isSea(b.hex(h).terrain)) return h;
        return -1;
    }

    // ---------------------------------------------------------------- New World

    /** A fresh archipelago: islands grown from random seeds, never touching each other. */
    static String[] randomWorld(boolean large, Random rng) {
        int w = large ? 13 : 11, h = large ? 10 : 8;
        int[] sizes = large ? new int[]{9, 8, 7, 6, 5, 4} : new int[]{8, 7, 6, 4, 3};
        for (int attempt = 0; ; attempt++) {
            int[][] id = new int[h][w];
            for (int[] row : id) Arrays.fill(row, -1);
            int total = 0;
            for (int k = 0; k < sizes.length; k++) total += grow(id, k, sizes[k], rng);
            if (total >= Arrays.stream(sizes).sum() - 3 || attempt > 200) {
                String[] out = new String[h];
                for (int r = 0; r < h; r++) {
                    StringBuilder sb = new StringBuilder();
                    for (int c = 0; c < w; c++) sb.append(id[r][c] >= 0 ? 'L' : '~');
                    out[r] = sb.toString();
                }
                return out;
            }
        }
    }

    private static int grow(int[][] id, int island, int size, Random rng) {
        int h = id.length, w = id[0].length;
        for (int tries = 0; tries < 60; tries++) {
            int r = 1 + rng.nextInt(h - 2), c = 1 + rng.nextInt(w - 2);
            if (!free(id, r, c, island)) continue;
            List<int[]> cells = new ArrayList<>(List.of(new int[]{r, c}));
            id[r][c] = island;
            while (cells.size() < size) {
                List<int[]> options = new ArrayList<>();
                for (int[] cell : cells)
                    for (int[] d : (cell[0] & 1) == 1 ? ODD_ROW : EVEN_ROW) {
                        int nr = cell[0] + d[0], nc = cell[1] + d[1];
                        if (nr >= 1 && nr < h - 1 && nc >= 1 && nc < w - 1 && free(id, nr, nc, island)) options.add(new int[]{nr, nc});
                    }
                if (options.isEmpty()) break;
                int[] pick = options.get(rng.nextInt(options.size()));
                id[pick[0]][pick[1]] = island;
                cells.add(pick);
            }
            return cells.size();
        }
        return 0;
    }

    /** Sea cell whose neighbours belong to no other island. */
    private static boolean free(int[][] id, int r, int c, int island) {
        if (id[r][c] != -1) return false;
        for (int[] d : (r & 1) == 1 ? ODD_ROW : EVEN_ROW) {
            int nr = r + d[0], nc = c + d[1];
            if (nr < 0 || nr >= id.length || nc < 0 || nc >= id[0].length) continue;
            if (id[nr][nc] != -1 && id[nr][nc] != island) return false;
        }
        return true;
    }
}
