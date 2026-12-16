package com.hearthlands.tutorial;

import com.hearthlands.game.Board;
import com.hearthlands.game.Stage;

import java.util.*;

import static com.hearthlands.game.Bag.*;
import static com.hearthlands.tutorial.K.*;

/** Traders &amp; barbarians: the variants (fishermen, harbormaster, friendly robber, event cards) and the scenarios. */
final class TraderLessons {
    private TraderLessons() {}

    static List<Lesson> all() { return List.of(fish(), variants(), rivers(), caravans(), barbarians()); }

    // ------------------------------------------------------------------------------------------

    static Lesson fish() {
        return new Lesson("tb-fish", "tbv")
                .title("Ngư dân", "Fishermen")
                .summary("Ngư trường, hồ nước, đổi cá lấy lợi ích và chiếc ủng cũ.",
                        "Fishing grounds, the lake, spending fish and the old boot.")
                .players(3).seed(3101)
                .settings(s -> s.fishermen = true)
                .setup(st -> {
                    st.autoSetup();
                    Board.Fishing found = null;
                    for (Board.Fishing f : st.b.fishing) {
                        Board.Edge ed = st.b.edge(f.edge());
                        if (st.g.vOwner[ed.a] == LEARNER || st.g.vOwner[ed.b] == LEARNER) { found = f; break; }
                    }
                    for (Board.Fishing f : st.b.fishing) {
                        if (found != null) break;
                        Board.Edge ed = st.b.edge(f.edge());
                        for (int v : new int[]{ed.a, ed.b})
                            if (found == null && st.freeSpot(v)) { st.settlement(LEARNER, v); found = f; }
                    }
                    st.mem.put("ground", found.hex());
                    st.mem.put("number", found.number());
                    st.city(1, st.settlements(1).get(0));
                    st.topFish(3);
                    st.fish(LEARNER, 1);
                    st.turn(LEARNER, "roll");
                    st.hand(1, ORE, 1, GRAIN, 1);
                })
                .info("Ngư dân: quanh bờ có các ngư trường mang số như ô đất. Làng chạm ngư trường được câu 1 thẻ cá khi số đó ra (thành phố câu 2). "
                                + "Sa mạc biến thành hồ: công trình quanh hồ câu cá khi ra 2, 3, 11 hoặc 12.",
                        "Fishermen: fishing grounds along the coast carry numbers like land tiles. A settlement touching one catches 1 fish token when its number rolls (a city 2). "
                                + "The desert becomes a lake: buildings around it fish on 2, 3, 11 and 12.")
                .focus(st -> {
                    List<Integer> hs = new ArrayList<>();
                    for (Board.Fishing f : st.b.fishing) hs.add(f.hex());
                    hs.addAll(hexesOf(st, "lake"));
                    return Focus.h(hs);
                })
                .act("Bạn có làng cạnh một ngư trường. Tung xúc xắc.", "You have a settlement on a fishing ground. Roll the dice.", Want.of("roll"))
                .enter(st -> {
                    int[] d = Stage.diceFor(intMem(st, "number"));
                    st.dice(d[0], d[1]);
                })
                .focus(st -> Focus.h(intMem(st, "ground")).andUi("roll"))
                .info("Câu được cá! Mỗi thẻ cá có 1 đến 3 con. Cá không phải lá bài nên không bị trộm lấy và không tính khi bỏ bài.",
                        "A catch! Each fish token shows 1 to 3 fish. Fish aren't cards, so the robber can't take them and they don't count for discards.")
                .focus(st -> Focus.ui("fish"))
                .info("Trong lượt của mình, đổi cá lấy lợi ích: 2 cá đuổi trộm khỏi đảo, 3 cá lấy 1 tài nguyên của người khác, 4 cá lấy 1 tài nguyên từ ngân hàng, "
                                + "5 cá xây 1 đường miễn phí, 7 cá lấy 1 thẻ phát triển.",
                        "On your turn, spend fish for favours: 2 fish remove the robber from the island, 3 steal a resource, 4 take a resource from the bank, "
                                + "5 build a free road, 7 take a development card.")
                .act("Đổi 4 cá lấy 1 tài nguyên từ ngân hàng.", "Spend 4 fish to take a resource from the bank.", Want.of("fish").with("cost", 4))
                .focus(st -> Focus.ui("fish"))
                .solve(st -> a("type", "fish", "cost", 4, "res", ORE))
                .info("Trong túi cá còn có một chiếc ủng cũ. Ai câu phải nó cần thêm 1 điểm mới thắng. Giả sử bạn vừa câu phải (nó đang ở trước mặt bạn).",
                        "The fish bag also hides an old boot. Whoever catches it needs one extra point to win. Let's say you just caught it (it's in front of you now).")
                .enter(st -> st.g.oldBoot = LEARNER)
                .focus(st -> Focus.ui("players"))
                .act("Muốn bỏ ủng, trong lượt của mình bạn có thể tặng nó cho người có điểm công khai bằng hoặc cao hơn bạn. Bấm Tặng chiếc ủng và chọn Bramble.",
                        "To get rid of it, on your turn you may hand the boot to someone with as many public points as you or more. Press Give the boot and pick Bramble.", Want.of("giveBoot"))
                .focus(st -> Focus.ui("boot"))
                .solve(st -> a("type", "giveBoot", "to", 1))
                .quiz("Cần bao nhiêu cá để xây 1 đường miễn phí?", "How many fish build a free road?")
                .right("5", "5").opt("2", "2").opt("3", "3").opt("7", "7")
                .explain("2 đuổi trộm, 3 cướp 1 lá, 4 lấy 1 lá ngân hàng, 5 làm đường, 7 thẻ phát triển.", "2 robber, 3 steal, 4 bank card, 5 road, 7 development card.")
                .quiz("Chiếc ủng cũ có tác dụng gì?", "What does the old boot do?")
                .right("Người giữ cần thêm 1 điểm để thắng", "Its holder needs one more point to win")
                .opt("+1 điểm", "+1 point").opt("Chặn tên trộm", "Blocks the robber").opt("Đổi được 3 cá", "Worth 3 fish")
                .explain("Nó là gánh nặng, nên hãy tặng nó cho người dẫn đầu khi có thể.", "It's a burden, so pass it to the leader when you can.");
    }

    // ------------------------------------------------------------------------------------------

    static int harborPoints(Stage st, int seat) {
        int pts = 0;
        for (int v : st.harborVertices()) if (st.g.vOwner[v] == seat) pts += st.g.vType[v];
        return pts;
    }

    static List<Integer> harborSettlements(Stage st) {
        List<Integer> out = new ArrayList<>();
        for (int v : st.harborVertices()) if (st.g.vOwner[v] == LEARNER && st.g.vType[v] == 1) out.add(v);
        return out;
    }

    static Lesson variants() {
        return new Lesson("tb-variants", "tbv")
                .title("Trưởng cảng, trộm tử tế, thẻ sự kiện", "Harbormaster, friendly robber, event cards")
                .summary("Ba biến thể nhỏ có thể bật riêng ở sảnh chờ.", "Three small variants you can switch on in the lobby.")
                .players(3).seed(3202)
                .settings(s -> { s.harbormaster = true; s.friendlyRobber = true; s.eventCards = true; })
                .setup(st -> {
                    st.autoSetup();
                    for (int v : st.harborVertices()) {
                        if (harborPoints(st, LEARNER) >= 2) break;
                        if (st.freeSpot(v)) st.settlement(LEARNER, v);
                    }
                    st.city(2, st.settlements(2).get(0));
                    st.turn(LEARNER, "main");
                    st.hand(LEARNER, GRAIN, 2, ORE, 3);
                    st.hand(1, WOOL, 1, BRICK, 1);
                    st.hand(2, LUMBER, 1, ORE, 1, GRAIN, 1);
                })
                .info("Trưởng cảng: mỗi làng ở cảng là 1 điểm cảng, thành phố ở cảng là 2. Người đầu tiên có từ 3 điểm cảng nhận +2 điểm, ai vượt lên sẽ giành lấy. "
                                + "Bạn đang có 2 điểm cảng.",
                        "Harbormaster: each settlement on a harbor is 1 harbor point, a city on a harbor is 2. The first to reach 3 harbor points gets +2 points, and anyone who passes them takes it. "
                                + "You have 2 harbor points.")
                .focus(st -> Focus.v(harborSettlements(st)))
                .act("Nâng một làng ở cảng lên thành phố.", "Upgrade a harbor settlement to a city.", Want.build("city").onFocus("vertex", 'v'))
                .focus(st -> Focus.v(harborSettlements(st)).andUi("build-city"))
                .solve(st -> a("type", "build", "what", "city", "vertex", harborSettlements(st).get(0)))
                .info("3 điểm cảng: bạn là Trưởng cảng, +2 điểm! Khi chơi với biến thể này, điểm thắng tăng thêm 1.",
                        "3 harbor points: you're the Harbormaster, +2 points! With this variant the winning score goes up by 1.")
                .focus(st -> Focus.ui("players"))
                .info("Tên trộm tử tế: không được đặt trộm cạnh người chỉ có 2 điểm trở xuống, để người đang chậm chân không bị bắt nạt. Bramble đang có 2 điểm.",
                        "Friendly robber: the robber may not be placed next to anyone with 2 points or fewer, so players who are behind aren't bullied. Bramble has 2 points.")
                .focus(st -> Focus.v(st.buildings(1)))
                .act("Kết thúc lượt.", "End your turn.", Want.of("endTurn"))
                .focus(st -> Focus.ui("end"))
                .act("Lượt mới của bạn, và sẽ ra 7. Bấm Tung xúc xắc.", "Your new turn, and it's a 7. Press Roll dice.", Want.of("roll"))
                .enter(st -> st.dice(3, 4))
                .focus(st -> Focus.ui("roll"))
                .act("Các ô sáng là nơi được đặt trộm; ô cạnh Bramble bị khoá. Đặt trộm lên ô của Juniper và lấy 1 lá.",
                        "The glowing tiles are where the robber may go; tiles next to Bramble are locked. Put the robber on Juniper's tile and steal a card.",
                        Want.of("robber").check((a, st) -> st.robberTargets(LEARNER).contains(num(a, "hex"))))
                .focus(st -> Focus.h(st.robberTargets(LEARNER)))
                .solve(st -> st.robberMove(LEARNER, st.robberTargets(LEARNER)))
                .info("Thẻ sự kiện: thay vì tung xúc xắc, bạn rút một thẻ trong bộ 36 thẻ chứa đủ mọi cặp xúc xắc, nên các số ra đều hơn. "
                                + "Một số thẻ kèm sự kiện. Còn 5 thẻ thì cả bộ được xào lại.",
                        "Event cards: instead of rolling you draw from a 36-card deck holding every dice pair, so numbers come up more evenly. "
                                + "Some cards carry an event. With 5 cards left the deck is reshuffled.")
                .focus(st -> Focus.ui("dice"))
                .act("Kết thúc lượt.", "End your turn.", Want.of("endTurn"))
                .focus(st -> Focus.ui("end"))
                .act("Tới lượt bạn. Bấm Tung xúc xắc để rút thẻ sự kiện.", "Your turn. Press Roll dice to draw an event card.", Want.of("roll"))
                .enter(st -> st.topEvent(2, 4, "plentiful"))
                .focus(st -> Focus.ui("roll"))
                .act("Sự kiện Năm bội thu: mọi người được chọn 1 tài nguyên. Chọn một lá!", "Plentiful year: everyone picks a resource. Choose one!",
                        Want.of("pick"))
                .quiz("Thành phố ở cảng đáng bao nhiêu điểm cảng?", "How many harbor points is a city on a harbor worth?")
                .right("2", "2").opt("1", "1").opt("3", "3").opt("0", "0")
                .explain("Làng 1, thành phố 2. Cần từ 3 điểm cảng để làm Trưởng cảng.", "Settlement 1, city 2. You need 3 harbor points for the title.")
                .quiz("Với Tên trộm tử tế, không được đặt trộm cạnh ai?", "With the friendly robber, who can't the robber be placed next to?")
                .right("Người có từ 2 điểm trở xuống", "Anyone with 2 points or fewer").opt("Người dẫn đầu", "The leader")
                .opt("Người vừa đặt trộm lượt trước", "Whoever moved it last").opt("Không ai cả", "Nobody")
                .explain("Người mới chỉ có 2 làng ban đầu được bảo vệ.", "Players still on their two starting settlements are protected.")
                .quiz("Thẻ sự kiện khác tung xúc xắc ở điểm nào?", "How do event cards differ from dice?")
                .right("Các số ra đều hơn vì bộ thẻ có đủ mọi cặp", "Numbers come up more evenly because the deck holds every pair")
                .opt("Không bao giờ ra 7", "There are no 7s").opt("Chỉ ra số đỏ", "Only red numbers come up")
                .opt("Mỗi người rút một thẻ mỗi lượt", "Everyone draws each turn")
                .explain("36 thẻ là 36 cặp xúc xắc, nên trước khi xào lại, mỗi tổng ra đúng tỉ lệ của nó.",
                        "36 cards are the 36 dice pairs, so until the reshuffle each total appears in its true proportion.");
    }

    // ------------------------------------------------------------------------------------------

    static Lesson rivers() {
        return new Lesson("tb-rivers", "tbs")
                .title("Sông ngòi", "Rivers")
                .summary("Bắc cầu, kiếm vàng, đổi vàng lấy tài nguyên; người giàu nhất và người nghèo nhất.",
                        "Bridges, earning gold, buying with gold; the wealthiest and the poorest.")
                .players(3).seed(3303)
                .settings(s -> s.tbScenario = "rivers")
                .setup(st -> {
                    st.autoSetup();
                    st.turn(LEARNER, "main");
                    st.place(LEARNER, Stage.ROAD, st.pathUntil(LEARNER, Stage.ROAD, 4, s -> !s.legalBridges(LEARNER).isEmpty()));
                    st.hand(LEARNER, BRICK, 2, LUMBER, 1);
                })
                .info("Sông ngòi: hai dòng sông chảy từ bờ vào giữa đảo, mỗi dòng kết thúc ở một đầm lầy. Tên trộm bắt đầu ở đầm lầy.",
                        "Rivers: two rivers run from the coast into the island, each ending in a swamp. The robber starts in a swamp.")
                .focus(st -> {
                    List<Integer> hs = new ArrayList<>();
                    for (List<Integer> r : st.b.rivers) hs.addAll(r);
                    return Focus.h(hs);
                })
                .info("Sông mang lại vàng: xây đường hoặc làng ven sông được 1 vàng, bắc cầu qua sông (2 Gạch + 1 Gỗ) được 3 vàng.",
                        "Rivers bring gold: a road or settlement along a river earns 1 gold, and a bridge across it (2 Brick + 1 Lumber) earns 3.")
                .act("Bắc một cây cầu ở chỗ đang sáng: bấm Cầu rồi chạm vào cạnh.", "Build a bridge on the glowing edge: press Bridge, then tap the edge.",
                        Want.build("bridge"))
                .focus(st -> Focus.e(st.legalBridges(LEARNER)).andUi("build-bridge"))
                .solve(st -> a("type", "build", "what", "bridge", "edge", st.legalBridges(LEARNER).get(0)))
                .info("+3 vàng! Vàng không phải lá bài: tên trộm không lấy được và nó không tính khi bỏ bài.",
                        "+3 gold! Gold isn't a card: the robber can't take it and it doesn't count for discards.")
                .focus(st -> Focus.ui("gold"))
                .act("Trong lượt của mình, đổi 2 vàng lấy 1 tài nguyên bất kỳ (tối đa 2 lần mỗi lượt). Thử ngay: chạm vào ô Vàng.",
                        "On your turn, 2 gold buys any resource (at most twice a turn). Try it: tap your Gold.", Want.of("goldBuy"))
                .focus(st -> Focus.ui("gold"))
                .solve(st -> a("type", "goldBuy", "res", ORE))
                .info("Người giàu nhất (nhiều vàng nhất, không hoà) được +1 điểm. Còn những người ít vàng nhất, kể cả khi hoà, bị −2 điểm. Đừng tiêu sạch vàng!",
                        "The wealthiest settler (most gold, no tie) gets +1 point. The poorest, ties included, lose 2 points. Don't spend all your gold!")
                .focus(st -> Focus.ui("players"))
                .quiz("Bắc một cây cầu được bao nhiêu vàng?", "How much gold does a bridge earn?")
                .right("3", "3").opt("1", "1").opt("2", "2").opt("5", "5")
                .explain("Cầu 3 vàng; đường hoặc làng ven sông 1 vàng.", "A bridge 3 gold; a riverside road or settlement 1.")
                .quiz("Ai bị trừ 2 điểm?", "Who loses 2 points?")
                .right("Những người có ít vàng nhất", "Whoever has the least gold").opt("Người nhiều vàng nhất", "Whoever has the most gold")
                .opt("Người không có cầu", "Anyone without a bridge").opt("Người giữ trộm", "Whoever moved the robber")
                .explain("Người nghèo nhất bị −2, kể cả khi nhiều người cùng ít nhất.", "The poorest lose 2, even when several tie for least.");
    }

    // ------------------------------------------------------------------------------------------

    static Lesson caravans() {
        return new Lesson("tb-caravans", "tbs")
                .title("Đoàn lữ hành", "Caravans")
                .summary("Ốc đảo, bỏ phiếu bằng Len và Lúa, dẫn lạc đà và điểm thưởng.",
                        "The oasis, voting with Wool and Grain, leading camels and the bonus point.")
                .players(3).seed(3404)
                .settings(s -> s.tbScenario = "caravans")
                .setup(st -> {
                    st.autoSetup();
                    st.turn(LEARNER, "main");
                    int[] path = st.pathToSettlement(LEARNER, Stage.ROAD, 3, v -> true);
                    List<Integer> roads = new ArrayList<>();
                    for (int i = 0; i < path.length - 1; i++) roads.add(path[i]);
                    st.place(LEARNER, Stage.ROAD, roads);
                    st.mem.put("spot", path[path.length - 1]);
                    st.hand(LEARNER, BRICK, 1, LUMBER, 1, WOOL, 2, GRAIN, 2);
                })
                .info("Đoàn lữ hành: giữa đảo là ốc đảo (không cho tài nguyên). Từ ba góc của nó, ba đoàn lạc đà sẽ đi ra theo các cạnh.",
                        "Caravans: an oasis sits in the middle (it produces nothing). Three camel caravans set out along the edges from three of its corners.")
                .focus(st -> Focus.h(st.b.center))
                .act("Xây một làng ở góc đang sáng.", "Build a settlement on the glowing corner.", Want.build("settlement"))
                .focus(st -> Focus.v(intMem(st, "spot")).andUi("build-settlement"))
                .solve(st -> a("type", "build", "what", "settlement", "vertex", intMem(st, "spot")))
                .info("Lượt nào người chơi xây làng hoặc thành phố, cuối lượt đó mọi người bỏ phiếu: mỗi lá Len hoặc Lúa là 1 phiếu, lá đã bỏ là mất. "
                                + "Ai nhiều phiếu nhất chọn chỗ đặt con lạc đà tiếp theo; hoà thì người vừa hết lượt chọn.",
                        "On any turn where the player built a settlement or city, everyone votes at the end of it: each Wool or Grain card is 1 vote and is spent. "
                                + "The top bidder chooses where the next camel goes; on a tie the player whose turn ended chooses.")
                .act("Kết thúc lượt để bắt đầu bỏ phiếu.", "End your turn to start the vote.", Want.of("endTurn"))
                .focus(st -> Focus.ui("end"))
                .act("Bỏ ít nhất 1 phiếu (Len hoặc Lúa).", "Bid at least 1 vote (Wool or Grain).",
                        Want.of("caravanBid").check((a, st) -> a.get("cards") instanceof Map<?, ?> m
                                && m.values().stream().mapToInt(x -> ((Number) x).intValue()).sum() >= 1))
                .hint("Chọn ít nhất 1 lá Len hoặc Lúa để bỏ phiếu.", "Choose at least one Wool or Grain to bid.")
                .solve(st -> a("type", "caravanBid", "cards", cards(WOOL, 1)))
                .act("Bạn thắng phiếu! Chọn một cạnh đang sáng để dẫn lạc đà tới.", "You won the vote! Choose a glowing edge for the next camel.",
                        Want.of("caravanPlace"))
                .focus(st -> Focus.e(st.caravanOptions()))
                .solve(st -> a("type", "caravanPlace", "edge", st.caravanOptions().get(0)))
                .info("Đoạn đường có lạc đà đi dọc tính gấp đôi cho Con đường dài nhất. Làng hay thành phố có ít nhất 2 lạc đà kề bên được +1 điểm. "
                                + "Khi chơi kịch bản này, cần 12 điểm để thắng.",
                        "A road with a camel along it counts double for the Longest Road. A settlement or city with at least 2 camels next to it scores +1 point. "
                                + "This scenario plays to 12 points.")
                .quiz("Bỏ phiếu lạc đà bằng gì?", "What do you vote with?")
                .right("Lá Len và Lúa", "Wool and Grain cards").opt("Vàng", "Gold").opt("Gạch và Gỗ", "Brick and Lumber").opt("Điểm", "Points")
                .explain("Mỗi lá Len hoặc Lúa là một phiếu, và lá đã bỏ trả về ngân hàng.", "Each Wool or Grain is a vote, and spent cards go back to the bank.")
                .quiz("Làng được +1 điểm khi nào?", "When does a settlement earn +1 point?")
                .right("Khi có ít nhất 2 lạc đà kề bên", "When at least 2 camels are next to it").opt("Khi cạnh ốc đảo", "When it touches the oasis")
                .opt("Khi bạn thắng phiếu", "When you win a vote").opt("Khi có cầu", "When it has a bridge")
                .explain("Đoàn lạc đà đi qua làng mang lại khách và +1 điểm.", "Caravans passing your settlement bring visitors and +1 point.");
    }

    // ------------------------------------------------------------------------------------------

    static Lesson barbarians() {
        return new Lesson("tb-barbarian", "tbs")
                .title("Man rợ tấn công", "Barbarian attack")
                .summary("Man rợ đổ bộ, hiệp sĩ từ lâu đài, trận đánh cuối lượt và tù binh.",
                        "Barbarian landings, knights from the castle, battles at the end of a turn and prisoners.")
                .players(3).seed(3505)
                .settings(s -> s.tbScenario = "barbarianAttack")
                .setup(st -> {
                    st.autoSetup();
                    int bestCastle = -1, bestHex = -1, bestEdge = -1, bestDist = 99;
                    for (int c : st.castleEdges()) {
                        Map<Integer, Integer> moves = st.g.pathKnightMoves(c);
                        for (int h : st.b.coastal()) {
                            if (st.g.conquered[h]) continue;
                            for (int x : st.b.hex(h).e) {
                                Integer d = moves.get(x);
                                if (d != null && d < bestDist) { bestDist = d; bestCastle = c; bestHex = h; bestEdge = x; }
                            }
                        }
                    }
                    if (st.g.barb[bestHex] == 0) { st.g.barb[bestHex] = 1; st.g.barbSupply--; }
                    for (int y : st.b.hex(bestHex).e)
                        if (y != bestEdge && st.b.edgeLand(y) && st.g.pk[y] == -1) { st.g.pk[y] = LEARNER; break; }
                    st.mem.put("castle", bestCastle);
                    st.mem.put("hex", bestHex);
                    st.mem.put("edge", bestEdge);
                    st.topDev("baKnighthood");
                    st.turn(LEARNER, "main");
                    st.hand(LEARNER, WOOL, 1, GRAIN, 2, ORE, 1);
                })
                .info("Man rợ tấn công: không có trộm, giữa đảo là lâu đài. Man rợ đổ bộ lên các ô ven biển; ô có 3 man rợ bị chiếm: không cho tài nguyên, "
                                + "không được xây cạnh nó, và công trình chỉ chạm ô bị chiếm thì mất điểm.",
                        "Barbarian attack: there's no robber, and a castle stands in the middle. Barbarians land on coastal tiles; a tile with 3 is conquered: it produces nothing, "
                                + "nothing can be built next to it, and buildings touching only conquered tiles score nothing.")
                .focus(st -> {
                    List<Integer> hs = new ArrayList<>();
                    for (int h = 0; h < st.g.barb.length; h++) if (st.g.barb[h] > 0) hs.add(h);
                    hs.add(st.b.center);
                    return Focus.h(hs);
                })
                .info("Mỗi khi ai xây làng hoặc thành phố, tung 3 lần (các số khác nhau, bỏ qua 7): mỗi lần một man rợ đổ bộ lên ô ven biển mang số đó.",
                        "Whenever anyone builds a settlement or city, three different numbers are rolled (7s ignored): each lands a barbarian on the coastal tile with that number.")
                .info("Chồng thẻ phát triển chỉ có: Phong tước (hiệp sĩ mới đứng ở lâu đài), Hiệp sĩ đen (hiệp sĩ đặt ở bất kỳ con đường nào), "
                                + "Phản bội (+2 vàng và lùa 2 man rợ đi chỗ khác), Âm mưu (bắt 1 man rợ làm tù binh).",
                        "The development deck holds only: Knighthood (a new knight at the castle), Black knight (a knight on any path), "
                                + "Treason (+2 gold and move 2 barbarians), Intrigue (capture a barbarian as a prisoner).")
                .act("Mua một thẻ phát triển.", "Buy a development card.", Want.of("buyDev"))
                .focus(st -> Focus.ui("build-dev"))
                .act("Phong tước! Đặt hiệp sĩ mới lên cạnh đang sáng của lâu đài.", "Knighthood! Put your new knight on the glowing castle edge.",
                        Want.of("placePathKnight").onFocus("edge", 'e'))
                .focus(st -> Focus.e(intMem(st, "castle")))
                .solve(st -> a("type", "placePathKnight", "edge", intMem(st, "castle")))
                .info("Hiệp sĩ đi trên các cạnh (lối đi), không cần đường: tới 3 bước miễn phí, hoặc 5 bước nếu trả 1 Lúa. Hiệp sĩ không được đứng lại ở lâu đài khi hết lượt.",
                        "Knights walk along edges (paths); they don't need roads: up to 3 steps free, or 5 for 1 Grain. A knight can't stay on the castle when the turn ends.")
                .focus(st -> Focus.h(intMem(st, "hex")))
                .act("Đưa hiệp sĩ tới cạnh đang sáng của ô có man rợ: chạm vào hiệp sĩ rồi chạm vào cạnh đích.",
                        "Walk the knight to the glowing edge of the barbarian tile: tap the knight, then the destination.",
                        Want.of("pathKnight").onFocus("to", 'e'))
                .focus(st -> Focus.e(intMem(st, "castle"), intMem(st, "edge")).andH(List.of(intMem(st, "hex"))))
                .solve(st -> a("type", "pathKnight", "from", intMem(st, "castle"), "to", intMem(st, "edge")))
                .info("Cuối lượt của mỗi người, các trận đánh diễn ra: ô nào có nhiều hiệp sĩ quanh nó hơn số man rợ trên nó thì được giải phóng. "
                                + "Ô này có 1 man rợ, còn bạn có 2 hiệp sĩ.",
                        "At the end of every turn battles happen: a tile with more knights around it than barbarians on it is freed. "
                                + "This tile has 1 barbarian, and you have 2 knights there.")
                .focus(st -> Focus.h(intMem(st, "hex")))
                .act("Kết thúc lượt để giao chiến.", "End your turn to fight.", Want.of("endTurn"))
                .focus(st -> Focus.ui("end"))
                .info("Thắng rồi! Man rợ thành tù binh của bạn: cứ 2 tù binh là 1 điểm. Sau trận, có thể một cặp hiệp sĩ hy sinh — họ về nhà và chủ nhận 3 vàng.",
                        "Victory! The barbarian is now your prisoner: every 2 prisoners are worth 1 point. After a battle a pair of knights may fall; they go home and their owner gets 3 gold.")
                .focus(st -> Focus.ui("players"))
                .info("Không có trộm nên khi tung 7, người tung chọn một người và lấy ngẫu nhiên 1 tài nguyên của họ. Kịch bản này dùng vàng như Sông ngòi (2 vàng = 1 tài nguyên) và chơi tới 12 điểm.",
                        "With no robber, a 7 lets the roller pick a player and take a random resource. This scenario uses gold like Rivers (2 gold = 1 resource) and plays to 12 points.")
                .quiz("Bao nhiêu man rợ thì ô bị chiếm?", "How many barbarians conquer a tile?")
                .right("3", "3").opt("1", "1").opt("2", "2").opt("5", "5")
                .explain("Từ 3 man rợ ô bị chiếm; giải phóng nó thì nó cho tài nguyên trở lại.", "Three conquer it; freeing it makes it produce again.")
                .quiz("Cần gì để thắng một ô có man rợ?", "What wins a battle for a barbarian tile?")
                .right("Số hiệp sĩ quanh ô nhiều hơn số man rợ", "More knights around it than barbarians on it")
                .opt("Số hiệp sĩ bằng số man rợ", "As many knights as barbarians").opt("Một thành phố cạnh ô", "A city next to it")
                .opt("Tung ra 7", "Rolling a 7")
                .explain("Phải nhiều hơn hẳn; bằng nhau thì man rợ trụ lại.", "It must be more; on a tie the barbarians hold.")
                .quiz("2 tù binh đổi được gì?", "What are 2 prisoners worth?")
                .right("1 điểm", "1 point").opt("1 vàng", "1 gold").opt("1 hiệp sĩ", "1 knight").opt("Không gì", "Nothing")
                .explain("Tù binh tính điểm: 2 tù binh = 1 điểm.", "Prisoners score: 2 prisoners = 1 point.");
    }
}
