package com.hearthlands.tutorial;

import com.hearthlands.game.Board;
import com.hearthlands.game.Stage;

import java.util.*;
import java.util.function.IntPredicate;
import java.util.function.Predicate;

import static com.hearthlands.game.Bag.*;
import static com.hearthlands.tutorial.K.*;

/** Seas &amp; islands (Seafarers). */
final class SeaLessons {
    private SeaLessons() {}

    static List<Lesson> all() { return List.of(ships(), moving(), scenarios()); }

    static boolean touchesForeign(Stage st, int v) {
        for (int h : st.b.vertex(v).hexes) if (st.b.land(h) && !st.b.hex(h).home) return true;
        return false;
    }

    static boolean coastalHome(Stage st, int v) {
        boolean sea = false, home = false;
        for (int h : st.b.vertex(v).hexes) {
            if (Board.isSea(st.b.hex(h).terrain)) sea = true;
            else if (st.b.land(h) && st.b.hex(h).home) home = true;
        }
        return sea && home;
    }

    /**
     * Finds ships to build so that `goal` holds, starting from the learner's buildings; if none is
     * close enough, gives the learner a coastal settlement on the home island to start from.
     */
    static List<Integer> shipsUntil(Stage st, int max, Predicate<Stage> goal) {
        List<Integer> path = st.pathUntil(LEARNER, Stage.SHIP, max, goal);
        if (path != null) return path;
        List<Integer> spots = new ArrayList<>();
        for (Board.Vertex v : st.b.vertices) if (st.freeSpot(v.id) && coastalHome(st, v.id)) spots.add(v.id);
        spots.sort(Comparator.comparingInt((Integer v) -> -st.vertexValue(LEARNER, v)));
        for (int v : spots) {
            st.settlement(LEARNER, v);
            path = st.pathUntil(LEARNER, Stage.SHIP, max, goal);
            if (path != null) return path;
            st.clearVertex(v);
        }
        throw new IllegalStateException("no ship route for the lesson");
    }

    // ------------------------------------------------------------------------------------------

    static Lesson ships() {
        return new Lesson("sea-ships", "sea")
                .title("Thuyền và đảo mới", "Ships and new islands")
                .summary("Đóng thuyền, vượt biển và lập làng trên đảo mới để được thưởng điểm.",
                        "Building ships, crossing the sea and settling a new island for bonus points.")
                .players(3).seed(1101)
                .settings(s -> { s.seafarers = true; s.scenario = "newShores"; })
                .setup(st -> {
                    st.autoSetup();
                    st.turn(LEARNER, "main");
                    IntPredicate foreign = v -> touchesForeign(st, v);
                    Predicate<Stage> reach = s -> {
                        for (int e : s.legalShips(LEARNER)) {
                            Board.Edge ed = s.b.edge(e);
                            for (int v : new int[]{ed.a, ed.b})
                                if (foreign.test(v) && s.freeSpot(v)) return true;
                        }
                        return false;
                    };
                    List<Integer> before = shipsUntil(st, 3, reach);
                    st.place(LEARNER, Stage.SHIP, before.subList(0, Math.max(0, before.size() - 1)));
                    int[] path = st.pathToSettlement(LEARNER, Stage.SHIP, 2, foreign);
                    List<Integer> ships = new ArrayList<>();
                    for (int i = 0; i < path.length - 1; i++) ships.add(path[i]);
                    st.mem.put("ships", ships);
                    st.mem.put("spot", path[path.length - 1]);
                    st.hand(LEARNER, LUMBER, ships.size() + 1, WOOL, ships.size() + 1, BRICK, 1, GRAIN, 1);
                })
                .info("Với Biển & đảo, ngoài đường bạn còn có thuyền (Gỗ + Len). Thuyền nằm trên cạnh biển và phải nối với làng hoặc một thuyền khác của bạn.",
                        "In Seas & islands you also have ships (Lumber + Wool). A ship sits on a sea edge and must connect to your settlement or another of your ships.")
                .focus(st -> Focus.ui("build-ship"))
                .act("Đóng thuyền ra biển theo các cạnh đang sáng: bấm Thuyền rồi chạm vào cạnh.",
                        "Sail out along the glowing edges: press Ship, then tap the edge.",
                        Want.build("ship").onFocus("edge", 'e'))
                .hint("Hãy đặt thuyền đúng cạnh đang sáng để tới hòn đảo kia.", "Place the ship on the glowing edge to reach that island.")
                .focus(st -> {
                    List<Integer> left = unbuilt(st, "ships", LEARNER);
                    return (left.isEmpty() ? Focus.none() : Focus.e(left.get(0))).andUi("build-ship");
                })
                .until(st -> unbuilt(st, "ships", LEARNER).isEmpty())
                .solve(st -> a("type", "build", "what", "ship", "edge", unbuilt(st, "ships", LEARNER).get(0)))
                .act("Thuyền đã cập bờ một đảo mới. Lập một làng ở góc đang sáng.",
                        "Your ships reached a new island. Build a settlement on the glowing corner.", Want.build("settlement"))
                .focus(st -> Focus.v(intMem(st, "spot")).andUi("build-settlement"))
                .solve(st -> a("type", "build", "what", "settlement", "vertex", intMem(st, "spot")))
                .info("+2 điểm! Làng đầu tiên của bạn trên mỗi hòn đảo mới được thưởng thêm (tuỳ kịch bản). Đảo xa thường có mỏ vàng và số tốt.",
                        "+2 points! Your first settlement on each new island earns a bonus (depending on the scenario). Distant islands often have gold fields and good numbers.")
                .focus(st -> Focus.ui("players"))
                .info("Đường và thuyền chỉ nối với nhau tại làng hoặc thành phố của bạn. Tuyến liên tục gồm cả đường lẫn thuyền được tính chung cho Con đường dài nhất.",
                        "Roads and ships only connect through your settlement or city. An unbroken route of roads and ships together counts for the Longest Road.")
                .focus(st -> Focus.e(st.edges(LEARNER, Stage.SHIP)).andE(st.edges(LEARNER, Stage.ROAD)))
                .quiz("Thuyền tốn bao nhiêu?", "What does a ship cost?")
                .right("Gỗ + Len", "Lumber + Wool").opt("Gạch + Gỗ", "Brick + Lumber").opt("Len + Lúa", "Wool + Grain").opt("Gỗ + Quặng", "Lumber + Ore")
                .explain("Gỗ đóng thân thuyền, Len dệt cánh buồm.", "Lumber for the hull, Wool for the sail.")
                .quiz("Một đoạn đường có nối thẳng vào thuyền được không?", "Can a road connect directly to a ship?")
                .right("Chỉ khi có làng hoặc thành phố của bạn ở chỗ nối", "Only where your settlement or city sits")
                .opt("Được, nối ở đâu cũng được", "Yes, anywhere").opt("Không bao giờ", "Never").opt("Chỉ khi ở cảng", "Only at a harbor")
                .explain("Bến cảng của bạn (làng/thành phố) là nơi hàng hoá chuyển từ đường bộ sang đường biển.",
                        "Your settlement or city is where goods move from land to sea.");
    }

    // ------------------------------------------------------------------------------------------

    /** Makes sure the opponent owns a ship, adding a coastal settlement for it if needed. */
    static void giveShip(Stage st, int seat) {
        if (st.legalShips(seat).isEmpty()) {
            for (Board.Vertex v : st.b.vertices) {
                if (!st.freeSpot(v.id) || !coastalHome(st, v.id)) continue;
                st.settlement(seat, v.id);
                if (!st.legalShips(seat).isEmpty()) break;
                st.clearVertex(v.id);
            }
        }
        st.ship(seat, st.legalShips(seat).get(0));
    }

    static List<Integer> pirateTargets(Stage st) {
        List<Integer> out = new ArrayList<>();
        for (int h : st.pirateHexes())
            for (int o : st.victims(h, LEARNER)) if (st.g.players[o].hand.total() > 0) { out.add(h); break; }
        return out.isEmpty() ? st.pirateHexes() : out;
    }

    static Lesson moving() {
        return new Lesson("sea-move", "sea")
                .title("Mỏ vàng, dời thuyền, cướp biển", "Gold, moving ships, the pirate")
                .summary("Chọn tài nguyên từ mỏ vàng, dời thuyền ở đầu tuyến và dùng cướp biển.",
                        "Picking from gold fields, moving an open ship and using the pirate.")
                .players(3).seed(1202)
                .settings(s -> { s.seafarers = true; s.scenario = "newShores"; })
                .setup(st -> {
                    st.autoSetup();
                    int gv = freeSpotNear(st, "gold", true);
                    st.settlement(LEARNER, gv);
                    int goldHex = -1;
                    for (int h : st.b.vertex(gv).hexes) if (st.b.hex(h).terrain.equals("gold")) goldHex = h;
                    st.mem.put("goldHex", goldHex);
                    int e1 = -1;
                    for (int e : st.legalShips(LEARNER)) {
                        Board.Edge ed = st.b.edge(e);
                        if (st.g.vOwner[ed.a] == LEARNER || st.g.vOwner[ed.b] == LEARNER) { e1 = e; break; }
                    }
                    st.ship(LEARNER, e1);
                    for (int e : st.legalShips(LEARNER)) {
                        Board.Edge ed = st.b.edge(e), first = st.b.edge(e1);
                        boolean extends1 = (ed.a == first.a || ed.a == first.b || ed.b == first.a || ed.b == first.b);
                        if (extends1 && st.g.vOwner[ed.a] != LEARNER && st.g.vOwner[ed.b] != LEARNER) { st.ship(LEARNER, e); break; }
                    }
                    giveShip(st, 1);
                    st.turn(LEARNER, "roll");
                    st.hand(LEARNER, BRICK, 1, WOOL, 1);
                    st.hand(1, GRAIN, 2, ORE, 1);
                    st.hand(2, LUMBER, 2, BRICK, 1);
                })
                .info("Mỏ vàng không cho lá Vàng: khi số của nó ra, bạn tự chọn bất kỳ tài nguyên nào bạn muốn (thành phố chọn 2). Bạn vừa có một làng cạnh mỏ vàng.",
                        "Gold fields don't give gold cards: when their number rolls, you pick any resource you like (a city picks 2). You now have a settlement next to one.")
                .focus(st -> Focus.h(intMem(st, "goldHex")).andV(st.buildings(LEARNER)))
                .act("Tung xúc xắc.", "Roll the dice.", Want.of("roll"))
                .enter(st -> {
                    int[] d = Stage.diceFor(st.b.hex(intMem(st, "goldHex")).number);
                    st.dice(d[0], d[1]);
                })
                .focus(st -> Focus.ui("roll"))
                .act("Số của mỏ vàng đã ra! Chọn tài nguyên bạn muốn.", "The gold field's number came up! Choose the resource you want.",
                        Want.of("pick"))
                .info("Mỗi lượt bạn được dời 1 thuyền nằm ở đầu tuyến (không bị kẹp giữa hai công trình hay hai thuyền khác), và không phải thuyền vừa đóng trong lượt này.",
                        "Once per turn you may move one ship at the open end of a route (not between two buildings or other ships), as long as you didn't build it this turn.")
                .focus(st -> Focus.e(st.movableShips(LEARNER)))
                .act("Chạm vào thuyền đang sáng, rồi chọn một cạnh biển mới cho nó.", "Tap the glowing ship, then choose a new sea edge for it.",
                        Want.of("moveShip").onFocus("from", 'e'))
                .focus(st -> Focus.e(st.movableShips(LEARNER)))
                .solve(st -> {
                    int from = st.movableShips(LEARNER).get(0);
                    return a("type", "moveShip", "from", from, "to", st.shipTargets(LEARNER, from).get(0));
                })
                .info("Cướp biển: khi tung 7 (hoặc dùng Hiệp sĩ), bạn chọn trước sẽ dời trộm hay cướp biển, rồi mới chọn ô. Cướp biển đứng trên ô biển, chặn đóng và dời thuyền quanh đó, "
                                + "và cho bạn lấy 1 lá của một người có thuyền cạnh ô ấy.",
                        "The pirate: on a 7 (or a Knight) you first choose whether to move the robber or the pirate, then pick its tile. The pirate sits on a sea tile, blocks building and moving ships around it, "
                                + "and lets you steal from someone with a ship next to it.")
                .focus(st -> st.g.pirate >= 0 ? Focus.h(st.g.pirate) : Focus.none())
                .act("Kết thúc lượt.", "End your turn.", Want.of("endTurn"))
                .focus(st -> Focus.ui("end"))
                .act("Tới lượt bạn và bạn sẽ tung ra 7. Bấm Tung xúc xắc.", "Your turn, and it's going to be a 7. Press Roll dice.", Want.of("roll"))
                .enter(st -> st.dice(5, 2))
                .focus(st -> Focus.ui("roll"))
                .act("Lần này hãy di chuyển cướp biển: bấm Dời cướp biển, rồi chọn một ô biển cạnh thuyền của đối thủ.",
                        "This time move the pirate: press Move the pirate, then choose a sea tile next to an opponent's ship.",
                        Want.of("robber").check((a, st) -> st.pirateHexes().contains(num(a, "hex"))))
                .hint("Bấm Dời cướp biển rồi chọn một ô biển (không phải ô đất).", "Press Move the pirate, then choose a sea tile (not a land tile).")
                .focus(st -> Focus.h(pirateTargets(st)).andUi("pick-pirate"))
                .solve(st -> st.robberMove(LEARNER, pirateTargets(st)))
                .quiz("Thuyền nào KHÔNG được dời?", "Which ship can NOT be moved?")
                .right("Thuyền nằm giữa làng của bạn và một thuyền khác", "A ship between your settlement and another ship")
                .opt("Thuyền ở đầu tuyến, đóng từ lượt trước", "An open-ended ship built on an earlier turn")
                .opt("Thuyền duy nhất của bạn, không chạm làng ở đầu kia", "Your only ship, with nothing at its far end")
                .explain("Chỉ thuyền ở đầu hở của tuyến mới dời được; thuyền bị kẹp giữ cho tuyến liền mạch.",
                        "Only a ship at the open end of a route may move; a ship in the middle holds the route together.")
                .quiz("Thành phố cạnh mỏ vàng, số của mỏ ra. Bạn nhận gì?", "Your city touches a gold field and its number rolls. What do you get?")
                .right("2 tài nguyên tuỳ chọn", "2 resources of your choice").opt("2 lá Vàng", "2 gold cards")
                .opt("1 tài nguyên tuỳ chọn", "1 resource of your choice").opt("Không gì cả", "Nothing")
                .explain("Thành phố nhận gấp đôi, và với mỏ vàng thì bạn chọn loại.", "Cities collect double, and with gold you choose what.");
    }

    // ------------------------------------------------------------------------------------------

    static List<Integer> fogShips(Stage st) {
        List<Integer> out = new ArrayList<>();
        for (int e : st.legalShips(LEARNER)) {
            Board.Edge ed = st.b.edge(e);
            boolean fog = false;
            for (int v : new int[]{ed.a, ed.b}) for (int h : st.b.vertex(v).hexes) fog |= st.b.hex(h).terrain.equals("fog");
            if (fog) out.add(e);
        }
        return out;
    }

    static Lesson scenarios() {
        return new Lesson("sea-scenarios", "sea")
                .title("Các kịch bản Biển & đảo", "The Seas & islands scenarios")
                .summary("Năm bản đồ, mỗi cái một luật riêng; thử lật sương mù.",
                        "Five maps, each with its own twist; try lifting the fog.")
                .players(3).seed(1303)
                .settings(s -> { s.seafarers = true; s.scenario = "fogIslands"; })
                .setup(st -> {
                    st.autoSetup();
                    st.turn(LEARNER, "main");
                    List<Integer> path = shipsUntil(st, 4, s -> !fogShips(s).isEmpty());
                    st.place(LEARNER, Stage.SHIP, path);
                    st.hand(LEARNER, LUMBER, 2, WOOL, 2);
                })
                .info("Biển & đảo có năm kịch bản, chọn ở sảnh chờ. Mỗi kịch bản có số điểm thắng riêng (12–14 điểm) và một luật đặc biệt.",
                        "Seas & islands has five scenarios, chosen in the lobby. Each has its own winning score (12–14 points) and a twist.")
                .info("Đến vùng đất mới: đảo chính và các đảo nhỏ, làng đầu tiên trên mỗi đảo mới +2 điểm. "
                                + "Bốn hòn đảo: các đảo ngang nhau, bắt đầu ở đảo nào cũng được, mỗi đảo lạ +2 điểm.",
                        "Heading for new shores: a main island with small islands, +2 for your first settlement on each new one. "
                                + "Four islands: even islands, start on any, +2 for each foreign island.")
                .info("Đảo sương mù (bản đồ này): phía đông bị sương che. Khi đường hoặc thuyền của bạn chạm tới ô sương, ô đó được lật lên. "
                                + "Đất mới tặng ngay 1 lá của ô đó (mỏ vàng thì bạn chọn).",
                        "Fog islands (this map): the east is hidden in fog. When your road or ship reaches a fog tile, it turns over. "
                                + "New land gives you one of its cards right away (from gold you choose).")
                .focus(st -> Focus.h(hexesOf(st, "fog")))
                .act("Đóng một thuyền ở cạnh đang sáng, sát màn sương.", "Build a ship on a glowing edge next to the fog.",
                        Want.build("ship").onFocus("edge", 'e'))
                .focus(st -> Focus.e(fogShips(st)).andUi("build-ship"))
                .solve(st -> a("type", "build", "what", "ship", "edge", fogShips(st).get(0)))
                .info("Sương tan! Nếu là đất, lá thưởng đã vào khay của bạn; nếu là biển, bạn có thêm đường để đi thuyền.",
                        "The fog lifts! If it's land, the reward card is in your tray; if it's sea, you have more water to sail.")
                .focus(st -> Focus.ui("hand"))
                .info("Băng qua sa mạc: một dải sa mạc chia đôi đảo chính; vùng bên kia và các đảo nhỏ đều +2 điểm. "
                                + "Thế giới mới: quần đảo sinh ngẫu nhiên mỗi ván, bắt đầu ở đâu cũng được.",
                        "Through the desert: a desert strip splits the main island; the far side and the small islands are worth +2 each. "
                                + "New world: a random archipelago every game, start anywhere.")
                .quiz("Kịch bản nào có bản đồ ngẫu nhiên mỗi ván?", "Which scenario has a random map every game?")
                .right("Thế giới mới", "New world").opt("Bốn hòn đảo", "Four islands").opt("Đảo sương mù", "Fog islands").opt("Băng qua sa mạc", "Through the desert")
                .explain("Thế giới mới tạo quần đảo khác nhau mỗi lần chơi.", "New world builds a different archipelago each time.")
                .quiz("Ở Đảo sương mù, ô đất vừa lật cho bạn gì?", "In Fog islands, what does newly revealed land give you?")
                .right("1 lá tài nguyên của ô đó", "One card of that tile's resource").opt("+2 điểm", "+2 points")
                .opt("Một thẻ phát triển", "A development card").opt("Không gì cả", "Nothing")
                .explain("Người làm tan sương nhận 1 lá; mỏ vàng thì tự chọn loại.", "Whoever lifts the fog takes one card; from gold you choose.");
    }
}
