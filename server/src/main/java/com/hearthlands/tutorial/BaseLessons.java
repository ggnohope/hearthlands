package com.hearthlands.tutorial;

import com.hearthlands.game.Game;
import com.hearthlands.game.Stage;

import java.util.*;

import static com.hearthlands.game.Bag.*;
import static com.hearthlands.tutorial.K.*;

/** The base game, and the 5–6 player special building phase. */
final class BaseLessons {
    private BaseLessons() {}

    static List<Lesson> all() {
        return List.of(island(), setup(), build(), robber(), trade(), dev(), win(), big());
    }

    // ------------------------------------------------------------------------------------------

    static Lesson island() {
        return new Lesson("base-island", "base")
                .title("Hòn đảo", "The island")
                .summary("Ô đất, tài nguyên, con số, cảng và mục tiêu của ván chơi.",
                        "Tiles, resources, numbers, harbors and what you play for.")
                .players(3).seed(101)
                .setup(st -> {
                    st.autoSetup();
                    st.turn(LEARNER, "roll");
                })
                .info("Chào mừng tới Hearthlands! Mỗi người là một nhóm dân làng tới khai phá hòn đảo này. "
                                + "Ai đạt 10 điểm trước sẽ thắng. Điểm đến từ làng (1 điểm), thành phố (2 điểm) và vài danh hiệu.",
                        "Welcome to Hearthlands! Each player leads a band of settlers on this island. "
                                + "The first to reach 10 points wins. Points come from settlements (1), cities (2) and a few titles.")
                .info("Mỗi ô đất cho một loại tài nguyên: đồi đất sét cho Gạch, rừng cho Gỗ, đồng cỏ cho Len, ruộng cho Lúa, núi cho Quặng. "
                                + "Sa mạc không cho gì cả. Những ô đang sáng là mỗi loại một ô.",
                        "Each land tile produces one resource: hills give Brick, forest gives Lumber, pasture gives Wool, fields give Grain, mountains give Ore. "
                                + "The desert gives nothing. The glowing tiles show one of each.")
                .focus(st -> Focus.h(oneOfEachTerrain(st)))
                .quiz("Bạn cần Quặng. Làng của bạn nên nằm cạnh ô nào?", "You need Ore. Which tile should your settlement touch?")
                .opt("Rừng", "Forest").right("Núi", "Mountains").opt("Đồi đất sét", "Hills").opt("Đồng cỏ", "Pasture")
                .explain("Núi cho Quặng. Quặng dùng để xây thành phố và mua thẻ phát triển.",
                        "Mountains give Ore, which you need for cities and development cards.")
                .info("Mỗi ô có một số từ 2 đến 12. Đầu lượt, người chơi tung hai xúc xắc: mọi ô có số bằng tổng đều cho tài nguyên. "
                                + "Số chấm dưới con số cho biết số đó hay ra cỡ nào: 6 và 8 (màu đỏ) ra nhiều nhất, 2 và 12 hiếm nhất.",
                        "Each tile has a number from 2 to 12. At the start of a turn, two dice are rolled and every tile showing the total produces. "
                                + "The dots under a number tell how often it comes up: 6 and 8 (in red) are the most common, 2 and 12 the rarest.")
                .focus(st -> Focus.h(hexesWithNumber(st, 6, 8)))
                .quiz("Ô nào sẽ cho tài nguyên thường xuyên hơn?", "Which tile will produce more often?")
                .opt("Ô số 12", "A 12").opt("Ô số 3", "A 3").right("Ô số 8", "An 8").opt("Ô số 10", "A 10")
                .explain("8 có 5 chấm: có 5 cách tung ra 8 bằng hai xúc xắc, nhiều nhất cùng với 6.",
                        "8 has five dots: there are five ways to roll it with two dice, tied with 6 for the most.")
                .info("Đây là hai làng và hai đoạn đường của bạn. Làng nằm ở góc ô và chạm tối đa ba ô. "
                                + "Mỗi khi số của một ô đó được tung ra, bạn nhận 1 lá tài nguyên (thành phố nhận 2).",
                        "These are your two settlements and two roads. A settlement sits on a corner and touches up to three tiles. "
                                + "Whenever one of those tiles' numbers is rolled, you take 1 resource card (a city takes 2).")
                .focus(st -> Focus.v(st.buildings(LEARNER)).andE(st.edges(LEARNER, Stage.ROAD)))
                .act("Tới lượt bạn. Bấm Tung xúc xắc.", "It's your turn. Press Roll dice.", Want.of("roll"))
                .focus(st -> Focus.ui("roll"))
                .info("Bạn vừa nhận tài nguyên! Lá bài của bạn nằm ở khay dưới cùng. Người khác có làng cạnh ô đó cũng nhận, kể cả khi không phải lượt của họ.",
                        "You just collected resources! Your cards are in the tray at the bottom. Anyone else with a settlement on that tile collects too, even on your turn.")
                .focus(st -> Focus.ui("hand", "dice"))
                .info("Quanh bờ biển có các cảng. Làng đặt ở cảng cho bạn đổi bài với ngân hàng rẻ hơn: "
                                + "cảng 3:1 đổi 3 lá giống nhau lấy 1 lá bất kỳ, cảng 2:1 đổi 2 lá đúng loại in trên cảng lấy 1 lá bất kỳ.",
                        "Harbors line the coast. A settlement on a harbor trades with the bank more cheaply: "
                                + "a 3:1 harbor turns 3 matching cards into any 1, a 2:1 harbor turns 2 cards of its pictured resource into any 1.")
                .focus(st -> Focus.v(st.harborVertices()))
                .quiz("Bạn có làng ở cảng 2:1 in hình Len. Bạn được làm gì?", "You have a settlement on a 2:1 Wool harbor. What can you do?")
                .right("Đổi 2 Len lấy 1 lá bất kỳ với ngân hàng", "Trade 2 Wool for any 1 card with the bank")
                .opt("Đổi 2 lá bất kỳ lấy 1 Len", "Trade any 2 cards for 1 Wool")
                .opt("Đổi 1 Len lấy 2 lá bất kỳ", "Trade 1 Wool for any 2 cards")
                .opt("Lấy 2 Len miễn phí mỗi lượt", "Take 2 free Wool each turn")
                .explain("Cảng 2:1 chỉ áp dụng cho đúng loại in trên cảng, và bạn luôn đưa 2 lá để lấy 1.",
                        "A 2:1 harbor works only for its pictured resource, and you always give 2 to get 1.")
                .act("Xong việc thì bấm Kết thúc lượt để người tiếp theo chơi.", "When you're done, press End turn so the next player can go.",
                        Want.of("endTurn"))
                .focus(st -> Focus.ui("end"))
                .info("Các bạn chơi khác vừa đi xong và giờ lại tới bạn. Tóm lại: tung xúc xắc → nhận tài nguyên → giao thương và xây dựng → kết thúc lượt. "
                                + "Bài tiếp theo: chọn chỗ đặt làng đầu ván.",
                        "The others have played and it's your turn again. In short: roll → collect → trade and build → end your turn. "
                                + "Next lesson: choosing where to settle at the start.");
    }

    // ------------------------------------------------------------------------------------------

    static Lesson setup() {
        return new Lesson("base-setup", "base")
                .title("Đặt nhà đầu ván", "Opening placement")
                .summary("Thứ tự đặt vòng đi vòng về, luật khoảng cách và cách chọn chỗ tốt.",
                        "The snake order, the distance rule and how to pick a good spot.")
                .players(3).seed(202)
                .setup(st -> {})
                .info("Đầu ván, mỗi người đặt 2 làng, mỗi làng kèm 1 đoạn đường. Thứ tự đi một vòng rồi quay ngược lại: "
                                + "bạn → Bramble → Juniper → Juniper → Bramble → bạn. Vì thế người đặt cuối ở vòng đầu được đặt liền hai lần.",
                        "At the start everyone places 2 settlements, each with 1 road. The order goes around once and then back: "
                                + "you → Bramble → Juniper → Juniper → Bramble → you. So whoever places last in the first round places twice in a row.")
                .focus(st -> Focus.ui("players"))
                .info("Luật khoảng cách: giữa hai làng bất kỳ phải cách ít nhất 2 cạnh, nên không được đặt sát góc bên cạnh một làng khác. "
                                + "Chỗ tốt thường chạm các số 5, 6, 8, 9 và nhiều loại tài nguyên khác nhau. Các chỗ đang sáng là vài gợi ý.",
                        "The distance rule: two settlements must always be at least 2 edges apart, so you can't settle on a corner right next to another settlement. "
                                + "Good spots usually touch 5, 6, 8 and 9 and several different resources. The glowing corners are a few suggestions.")
                .focus(st -> Focus.v(st.setupSpots(LEARNER).subList(0, 3)))
                .act("Chạm vào một góc còn trống để đặt làng đầu tiên.", "Tap a free corner to place your first settlement.",
                        Want.build("settlement"))
                .focus(st -> Focus.v(st.setupSpots(LEARNER).subList(0, 3)))
                .solve(st -> a("type", "build", "what", "settlement", "vertex", st.bestSetupSpot(LEARNER)))
                .act("Giờ đặt một đoạn đường nối với làng vừa đặt.", "Now place a road touching the settlement you just placed.",
                        Want.build("road"))
                .focus(st -> Focus.e(st.setupEdges()))
                .solve(st -> a("type", "build", "what", "road", "edge", st.bestSetupEdge(LEARNER)))
                .info("Bramble và Juniper đã đặt xong. Vì thứ tự đi ngược lại, giờ lại tới bạn đặt làng thứ hai. "
                                + "Làng thứ hai tặng ngay 1 lá cho mỗi ô nó chạm, nên chọn chỗ cho bạn những thứ đang thiếu.",
                        "Bramble and Juniper have placed. Because the order runs backwards, it's your turn again for the second settlement. "
                                + "Your second settlement gives you 1 card right away for each tile it touches, so pick a spot that covers what you lack.")
                .focus(st -> Focus.v(st.buildings(1)).andV(st.buildings(2)))
                .quiz("Chỗ nào KHÔNG được đặt làng?", "Where can you NOT place a settlement?")
                .right("Ở góc ngay cạnh một làng khác", "On the corner right next to another settlement")
                .opt("Cách làng khác hai cạnh", "Two edges away from another settlement")
                .opt("Trên bờ biển, cạnh một cảng", "On the coast, at a harbor")
                .opt("Ở góc chạm sa mạc", "On a corner touching the desert")
                .explain("Luật khoảng cách cấm đặt sát nhau; cách hai cạnh thì được.",
                        "The distance rule forbids neighbours; two edges apart is fine.")
                .act("Đặt làng thứ hai của bạn.", "Place your second settlement.", Want.build("settlement"))
                .focus(st -> Focus.v(st.setupSpots(LEARNER).subList(0, 3)))
                .solve(st -> a("type", "build", "what", "settlement", "vertex", st.bestSetupSpot(LEARNER)))
                .info("Những lá vừa xuất hiện trong khay là phần thưởng của làng thứ hai.",
                        "The cards that just appeared in your tray are the second settlement's reward.")
                .focus(st -> Focus.ui("hand"))
                .act("Đặt đoạn đường cuối cùng nối với làng thứ hai.", "Place your last road, touching the second settlement.",
                        Want.build("road"))
                .focus(st -> Focus.e(st.setupEdges()))
                .solve(st -> a("type", "build", "what", "road", "edge", st.bestSetupEdge(LEARNER)))
                .quiz("Bàn 3 người. Ai là người đầu tiên đặt làng thứ hai?", "Three players. Who places the first second-settlement?")
                .opt("Người đặt đầu tiên ở vòng một", "Whoever placed first in round one")
                .right("Người đặt cuối cùng ở vòng một", "Whoever placed last in round one")
                .opt("Người có ít tài nguyên nhất", "Whoever has the fewest resources")
                .explain("Vòng hai đi ngược, nên người cuối vòng một mở đầu vòng hai (và được đặt liền hai lần).",
                        "Round two runs backwards, so the last player of round one starts it (placing twice in a row).")
                .info("Xong phần chuẩn bị! Ván chính thức bắt đầu, và người đặt đầu tiên sẽ tung xúc xắc trước.",
                        "Setup is done! The game proper begins, and the first player rolls first.");
    }

    // ------------------------------------------------------------------------------------------

    static Lesson build() {
        return new Lesson("base-build", "base")
                .title("Xây dựng", "Building")
                .summary("Giá của đường, làng, thành phố; nơi được xây và số quân có hạn.",
                        "What roads, settlements and cities cost; where they may go; limited pieces.")
                .players(3).seed(303)
                .setup(st -> {
                    st.autoSetup();
                    st.turn(LEARNER, "main");
                    int[] path = st.pathToSettlement(LEARNER, Stage.ROAD, 3, v -> true);
                    List<Integer> roads = new ArrayList<>();
                    for (int i = 0; i < path.length - 1; i++) roads.add(path[i]);
                    st.mem.put("roads", roads);
                    st.mem.put("spot", path[path.length - 1]);
                    st.hand(LEARNER, BRICK, roads.size() + 1, LUMBER, roads.size() + 1, WOOL, 1, GRAIN, 3, ORE, 3);
                })
                .info("Mỗi công trình có giá riêng, in ngay trên nút xây: Đường = Gạch + Gỗ. Làng = Gạch + Gỗ + Len + Lúa. "
                                + "Thành phố = 3 Quặng + 2 Lúa. Thẻ phát triển = Len + Lúa + Quặng. Nút sáng khi bạn đủ bài.",
                        "Each piece has a price, printed right on its build button: Road = Brick + Lumber. Settlement = Brick + Lumber + Wool + Grain. "
                                + "City = 3 Ore + 2 Grain. Development card = Wool + Grain + Ore. A button lights up when you can afford it.")
                .focus(st -> Focus.ui("builds"))
                .act("Xây đường tới góc trống phía trước: bấm Đường rồi chạm vào cạnh đang sáng.",
                        "Build roads towards the free corner ahead: press Road, then tap the glowing edge.",
                        Want.build("road").onFocus("edge", 'e'))
                .hint("Hãy xây đúng cạnh đang sáng để kịp tới chỗ đặt làng.", "Build on the glowing edge so you reach the settlement spot.")
                .focus(st -> {
                    List<Integer> left = unbuilt(st, "roads", LEARNER);
                    return (left.isEmpty() ? Focus.none() : Focus.e(left.get(0))).andUi("build-road");
                })
                .until(st -> unbuilt(st, "roads", LEARNER).isEmpty())
                .solve(st -> a("type", "build", "what", "road", "edge", unbuilt(st, "roads", LEARNER).get(0)))
                .info("Làng mới phải chạm vào đường của bạn và vẫn giữ luật khoảng cách (cách mọi làng khác ít nhất 2 cạnh).",
                        "A new settlement must touch one of your roads and still follow the distance rule (at least 2 edges from every other settlement).")
                .focus(st -> Focus.v(intMem(st, "spot")))
                .act("Xây một làng ở góc đang sáng.", "Build a settlement on the glowing corner.", Want.build("settlement"))
                .focus(st -> Focus.v(intMem(st, "spot")).andUi("build-settlement"))
                .solve(st -> a("type", "build", "what", "settlement", "vertex",
                        st.legalSettlements(LEARNER).contains(intMem(st, "spot")) ? intMem(st, "spot") : st.legalSettlements(LEARNER).get(0)))
                .act("Nâng một làng lên thành phố: thành phố cho gấp đôi tài nguyên và đáng 2 điểm.",
                        "Upgrade a settlement to a city: a city collects double and is worth 2 points.", Want.build("city"))
                .focus(st -> Focus.v(st.settlements(LEARNER)).andUi("build-city"))
                .solve(st -> a("type", "build", "what", "city", "vertex", st.settlements(LEARNER).get(0)))
                .quiz("Thành phố tốn bao nhiêu?", "What does a city cost?")
                .right("3 Quặng + 2 Lúa", "3 Ore + 2 Grain").opt("2 Quặng + 3 Lúa", "2 Ore + 3 Grain")
                .opt("Gạch + Gỗ + Len + Lúa", "Brick + Lumber + Wool + Grain").opt("4 Quặng", "4 Ore")
                .explain("Thành phố cần 3 Quặng và 2 Lúa, và chỉ được xây đè lên làng của chính bạn.",
                        "A city needs 3 Ore and 2 Grain and can only replace one of your own settlements.")
                .info("Quân có hạn: mỗi người có 15 đường, 5 làng và 4 thành phố. Nâng làng lên thành phố sẽ trả quân làng về cho bạn dùng tiếp.",
                        "Pieces are limited: 15 roads, 5 settlements and 4 cities each. Upgrading returns the settlement piece to you for reuse.")
                .act("Bấm Kết thúc lượt.", "Press End turn.", Want.of("endTurn"))
                .focus(st -> Focus.ui("end"))
                .quiz("Làng mới cần thoả điều kiện nào?", "What must a new settlement satisfy?")
                .right("Chạm đường của bạn và cách mọi làng khác ít nhất 2 cạnh", "Touch your road and be at least 2 edges from every settlement")
                .opt("Chỉ cần cách làng khác 2 cạnh", "Only be 2 edges from other settlements")
                .opt("Chỉ cần chạm đường của bạn", "Only touch your road")
                .opt("Đặt đâu cũng được nếu đủ bài", "Anywhere, as long as you can pay")
                .explain("Cần cả hai: nối với mạng đường của bạn và giữ luật khoảng cách.",
                        "Both: connected to your road network and respecting the distance rule.");
    }

    // ------------------------------------------------------------------------------------------

    /** Hexes touching seat's buildings, most productive first. */
    static List<Integer> hexesOfSeat(Stage st, int seat) {
        Map<Integer, Integer> score = new LinkedHashMap<>();
        for (int v : st.buildings(seat))
            for (int h : st.producingHexes(v)) score.merge(h, Stage.pips(st.b.hex(h).number), Integer::sum);
        List<Integer> out = new ArrayList<>(score.keySet());
        out.sort(Comparator.comparingInt((Integer h) -> -score.get(h)));
        return out;
    }

    /** Opponents aim the robber at the learner's best tile. */
    static Map<String, Object> robTheLearner(Stage st, Game.Task t) {
        if (!t.type.equals("robber")) return null;
        for (int h : hexesOfSeat(st, LEARNER))
            if (st.robberHexes(t.player).contains(h) && st.victims(h, t.player).contains(LEARNER))
                return a("type", "robber", "hex", h, "victim", LEARNER);
        return null;
    }

    static Lesson robber() {
        return new Lesson("base-robber", "base")
                .title("Tên trộm và số 7", "The robber and the 7")
                .summary("Bỏ bài khi giữ quá 7 lá, di chuyển trộm và cướp một lá.",
                        "Discarding above 7 cards, moving the robber and stealing a card.")
                .players(3).seed(404)
                .setup(st -> {
                    st.autoSetup();
                    st.turn(1, "roll");
                    st.hand(LEARNER, BRICK, 2, LUMBER, 2, WOOL, 2, GRAIN, 2, ORE, 1);
                    st.hand(1, BRICK, 1, WOOL, 1, GRAIN, 1);
                    st.hand(2, LUMBER, 1, ORE, 1, GRAIN, 1);
                })
                .bot(BaseLessons::robTheLearner)
                .info("Tung ra tổng 7 thì không ô nào cho tài nguyên. Thay vào đó: ai giữ hơn 7 lá phải bỏ một nửa (làm tròn xuống), "
                                + "rồi người tung di chuyển tên trộm sang ô khác và lấy ngẫu nhiên 1 lá của một người có công trình cạnh ô đó.",
                        "A total of 7 produces nothing. Instead, anyone holding more than 7 cards discards half (rounded down), "
                                + "then the roller moves the robber to another tile and takes a random card from someone with a building there.")
                .focus(st -> Focus.h(st.g.robber))
                .act("Bramble vừa tung ra 7! Bạn đang giữ 9 lá nên phải bỏ 4. Chọn 4 lá để bỏ.",
                        "Bramble just rolled a 7! You hold 9 cards, so you must discard 4. Choose 4 cards to discard.",
                        Want.of("discard"))
                .enter(st -> st.dice(3, 4))
                .focus(st -> Focus.ui("hand"))
                .info("Bramble đã đưa tên trộm tới ô tốt nhất của bạn và lấy 1 lá. Khi trộm còn đứng đó, ô ấy không cho tài nguyên cho bất kỳ ai.",
                        "Bramble moved the robber onto your best tile and took a card. While the robber stays there, that tile produces nothing for anyone.")
                .focus(st -> Focus.h(st.g.robber))
                .act("Tới lượt bạn — lần này bạn cũng tung ra 7. Bấm Tung xúc xắc.", "Your turn, and you roll a 7 too. Press Roll dice.",
                        Want.of("roll"))
                .enter(st -> st.dice(4, 3))
                .focus(st -> Focus.ui("roll"))
                .act("Đưa tên trộm tới một ô có làng của đối thủ (đừng chọn ô của chính mình), rồi chọn người để lấy 1 lá.",
                        "Move the robber to a tile with an opponent's settlement (not one of yours), then pick who to steal from.",
                        Want.of("robber").check((a, st) -> st.robberTargets(LEARNER).contains(num(a, "hex"))))
                .hint("Chọn một ô đang sáng: ô đó có làng của đối thủ và không có làng của bạn.",
                        "Pick a glowing tile: it touches an opponent and none of your buildings.")
                .focus(st -> Focus.h(st.robberTargets(LEARNER)))
                .solve(st -> st.robberMove(LEARNER, st.robberTargets(LEARNER)))
                .info("Mẹo: đặt trộm lên ô số cao của người đang dẫn đầu. Trộm sẽ ở đó tới lần tung 7 tiếp theo (hoặc tới khi ai đó dùng thẻ Hiệp sĩ).",
                        "Tip: put the robber on the leader's best number. It stays until the next 7 (or until someone plays a Knight).")
                .focus(st -> Focus.h(st.g.robber))
                .quiz("Ai đó tung ra 7 khi bạn đang giữ 8 lá. Bạn phải làm gì?", "Someone rolls a 7 while you hold 8 cards. What happens?")
                .right("Bỏ 4 lá", "Discard 4").opt("Bỏ 1 lá", "Discard 1").opt("Không phải bỏ", "Nothing").opt("Bỏ hết bài", "Discard everything")
                .explain("Hơn 7 lá thì bỏ một nửa, làm tròn xuống: 8 lá bỏ 4. Đúng 7 lá thì an toàn.",
                        "Above 7, discard half rounded down: 8 cards means 4. Exactly 7 is safe.")
                .quiz("Tên trộm đứng trên ô số 6. Khi tung ra 6, ai nhận tài nguyên từ ô đó?",
                        "The robber stands on a 6. When a 6 is rolled, who collects from that tile?")
                .right("Không ai cả", "Nobody").opt("Chỉ người đã đặt trộm", "Only whoever placed the robber")
                .opt("Mọi người như bình thường", "Everyone as usual").opt("Chỉ thành phố", "Only cities")
                .explain("Ô có trộm bị chặn hoàn toàn. Các ô khác cùng số 6 vẫn cho bình thường.",
                        "The robber's tile is blocked completely. Other 6 tiles still produce.");
    }

    // ------------------------------------------------------------------------------------------

    static int mostHeld(Stage st, int seat) {
        int best = 0;
        for (int r = 0; r < RESOURCES; r++) if (st.g.players[seat].hand.get(r) > st.g.players[seat].hand.get(best)) best = r;
        return best;
    }

    static int leastHeld(Stage st, int seat, int not) {
        int best = -1;
        for (int r = 0; r < RESOURCES; r++)
            if (r != not && (best < 0 || st.g.players[seat].hand.get(r) < st.g.players[seat].hand.get(best))) best = r;
        return best;
    }

    static Lesson trade() {
        return new Lesson("base-trade", "base")
                .title("Giao thương", "Trading")
                .summary("Đổi với ngân hàng 4:1, dùng cảng, mời người khác và nhận lời đề nghị.",
                        "Bank trades at 4:1, harbors, offers to players and answering their offers.")
                .players(3).seed(505)
                .setup(st -> {
                    st.autoSetup();
                    st.turn(LEARNER, "main");
                    int hv = -1;
                    for (int v : st.harborVertices()) if (st.harborType(v) >= 0 && st.freeSpot(v)) { hv = v; break; }
                    st.settlement(LEARNER, hv);
                    int x = st.harborType(hv);
                    int four = x == BRICK ? LUMBER : BRICK;
                    st.mem.put("harbor", hv);
                    st.mem.put("hres", x);
                    st.mem.put("four", four);
                    st.hand(LEARNER, four, 4, x, 2, GRAIN, 3, WOOL, 1);
                    for (int p = 1; p < 3; p++) st.hand(p, BRICK, 2, LUMBER, 2, WOOL, 2, GRAIN, 2, ORE, 2);
                })
                .botAccepts((st, o, seat) -> o.give.total() >= o.get.total())
                .info("Giao thương giúp đổi thứ thừa lấy thứ thiếu. Có hai cách: với ngân hàng (luôn được, theo tỉ lệ cố định) "
                                + "và với người chơi khác (tuỳ hai bên thoả thuận). Chỉ trao đổi được trong lượt, sau khi đã tung xúc xắc.",
                        "Trading turns what you have into what you need. You can trade with the bank (always possible, fixed rates) "
                                + "or with other players (whatever you both agree on). Trading happens on a turn, after the roll.")
                .focus(st -> Focus.ui("trade"))
                .act("Bạn có 4 lá cùng loại. Đổi chúng lấy 1 lá bất kỳ với ngân hàng (tỉ lệ 4:1): bấm Giao thương → Ngân hàng.",
                        "You hold 4 matching cards. Trade them to the bank for any 1 card (4:1): press Trade → Bank.",
                        Want.of("bankTrade").check((a, st) -> num(a, "give") != intMem(st, "hres") && st.g.rate(LEARNER, num(a, "give")) == 4))
                .hint("Hãy đưa 4 lá cùng loại (không phải loại của cảng) cho ngân hàng.", "Give the bank 4 matching cards (not the harbor's resource).")
                .focus(st -> Focus.ui("trade"))
                .solve(st -> a("type", "bankTrade", "give", intMem(st, "four"), "get", ORE))
                .info("Bạn có một làng ở cảng 2:1. Từ giờ loại tài nguyên in trên cảng đổi được với tỉ lệ 2:1.",
                        "You have a settlement on a 2:1 harbor. From now on its pictured resource trades at 2:1.")
                .focus(st -> Focus.v(intMem(st, "harbor")))
                .act("Dùng cảng: đổi 2 lá đúng loại của cảng lấy 1 lá bất kỳ.", "Use the harbor: trade 2 of its resource for any 1 card.",
                        Want.of("bankTrade").check((a, st) -> num(a, "give") == intMem(st, "hres")))
                .focus(st -> Focus.v(intMem(st, "harbor")).andUi("trade"))
                .solve(st -> a("type", "bankTrade", "give", intMem(st, "hres"), "get", intMem(st, "hres") == ORE ? LUMBER : ORE))
                .act("Giờ thử mời người chơi khác: chọn lá đưa ra và lá muốn nhận rồi gửi cho mọi người. Lời mời công bằng (đưa 1 lấy 1) dễ được nhận hơn.",
                        "Now make an offer to the players: choose what you give and what you want, and send it to everyone. A fair offer (one for one) is easier to accept.",
                        Want.of("offer"))
                .hint("Gửi một lời mời cho mọi người, ví dụ đưa 1 Lúa lấy 1 Quặng.", "Send an offer to everyone, for example 1 Grain for 1 Ore.")
                .focus(st -> Focus.ui("trade"))
                .until(st -> st.g.offers.stream().anyMatch(o -> o.from == LEARNER && o.responses.containsValue(true)))
                .solve(st -> {
                    int give = mostHeld(st, LEARNER);
                    return a("type", "offer", "give", cards(give, 1), "get", cards(give == ORE ? WOOL : ORE, 1));
                })
                .act("Đã có người đồng ý! Trên Bàn giao thương, bấm Đổi với người đó để chốt.",
                        "Someone accepted! On the trading table, press Trade with them to close the deal.", Want.of("confirm"))
                .focus(st -> Focus.ui("offers"))
                .solve(st -> {
                    for (Game.Offer o : st.g.offers)
                        if (o.from == LEARNER)
                            for (var r : o.responses.entrySet()) if (r.getValue()) return a("type", "confirm", "id", o.id, "with", r.getKey());
                    return null;
                })
                .act("Trong lượt của bạn, người khác không tự mở giao thương được, nhưng có thể trả giá lời mời của bạn. Đã có một lời mời được gửi giúp bạn (đưa 1 lấy 2), và Juniper trả giá 1 lấy 1. Bấm Đồng ý trên lời trả giá để nhận.",
                        "On your turn the others can't open a trade, but they can counter your offers. An offer was sent for you (1 card for 2), and Juniper countered with 1 for 1. Press Accept on the counter to take it.",
                        Want.of("respond").with("accept", true))
                .enter(st -> {
                    int want = mostHeld(st, LEARNER), give = leastHeld(st, LEARNER, want);
                    st.g.act(LEARNER, a("type", "offer", "give", cards(want, 1), "get", cards(give, 2)));
                    int asked = st.g.offers.get(st.g.offers.size() - 1).id;
                    st.g.act(2, a("type", "offer", "give", cards(give, 1), "get", cards(want, 1), "replyTo", asked));
                })
                .focus(st -> Focus.ui("offers"))
                .solve(st -> {
                    for (Game.Offer o : st.g.offers) if (o.from == 2) return a("type", "respond", "id", o.id, "accept", true);
                    return null;
                })
                .quiz("Khi không phải lượt mình, bạn đổi bài được với ai?", "When it isn't your turn, who can you trade with?")
                .right("Chỉ với người đang tới lượt", "Only the player whose turn it is").opt("Với bất kỳ ai", "Anyone")
                .opt("Chỉ với ngân hàng", "Only the bank").opt("Không với ai cả", "No one")
                .explain("Mọi cuộc trao đổi đều phải có người đang tới lượt tham gia: ngoài lượt mình, bạn chỉ đồng ý, từ chối hoặc trả giá lời mời của họ. Ngân hàng chỉ đổi trong lượt của bạn.",
                        "Every trade involves the player whose turn it is: off your turn you can only accept, decline or counter their offers. The bank only trades on your own turn.")
                .quiz("Không có cảng, đổi với ngân hàng theo tỉ lệ nào?", "Without a harbor, what rate does the bank give?")
                .right("4:1", "4:1").opt("3:1", "3:1").opt("2:1", "2:1").opt("5:1", "5:1")
                .explain("4 lá giống nhau lấy 1 lá bất kỳ; cảng 3:1 và 2:1 rẻ hơn.", "4 matching cards for any 1; 3:1 and 2:1 harbors are cheaper.");
    }

    // ------------------------------------------------------------------------------------------

    static Lesson dev() {
        return new Lesson("base-dev", "base")
                .title("Thẻ phát triển", "Development cards")
                .summary("Mua thẻ, dùng Hiệp sĩ, Năm sung túc, Làm đường; Độc quyền và thẻ Điểm thưởng.",
                        "Buying cards, Knight, Year of Plenty, Road Building; Monopoly and victory point cards.")
                .players(3).seed(606)
                .setup(st -> {
                    st.autoSetup();
                    st.turn(LEARNER, "roll");
                    st.devCard(LEARNER, "knight");
                    st.devCard(LEARNER, "roadBuilding");
                    st.topDev("yearOfPlenty");
                    st.hand(LEARNER, WOOL, 1, GRAIN, 1, ORE, 1, BRICK, 1);
                    st.hand(1, BRICK, 1, LUMBER, 1, GRAIN, 1);
                    st.hand(2, WOOL, 1, ORE, 1, LUMBER, 1);
                })
                .info("Thẻ phát triển giá Len + Lúa + Quặng, rút ngẫu nhiên từ chồng thẻ. Có 5 loại: Hiệp sĩ, Làm đường, Năm sung túc, Độc quyền và Điểm thưởng. "
                                + "Bạn đang có sẵn hai thẻ trong khay.",
                        "A development card costs Wool + Grain + Ore and is drawn at random. There are five kinds: Knight, Road Building, Year of Plenty, Monopoly and Victory Point. "
                                + "You already hold two in your tray.")
                .focus(st -> Focus.ui("cards"))
                .act("Thẻ Hiệp sĩ là thẻ duy nhất dùng được cả trước khi tung xúc xắc. Dùng thẻ Hiệp sĩ ngay bây giờ.",
                        "The Knight is the only card you may play before rolling. Play your Knight now.",
                        Want.of("playDev").with("card", "knight"))
                .focus(st -> Focus.ui("card-knight"))
                .solve(st -> a("type", "playDev", "card", "knight"))
                .act("Hiệp sĩ cho bạn di chuyển tên trộm như khi tung 7: đặt trộm lên ô của đối thủ và lấy 1 lá.",
                        "A Knight moves the robber just like a 7: put it on an opponent's tile and steal a card.",
                        Want.of("robber").check((a, st) -> st.robberTargets(LEARNER).contains(num(a, "hex"))))
                .focus(st -> Focus.h(st.robberTargets(LEARNER)))
                .solve(st -> st.robberMove(LEARNER, st.robberTargets(LEARNER)))
                .info("Hiệp sĩ đã dùng được giữ lại trước mặt bạn. Người đầu tiên dùng đủ 3 Hiệp sĩ nhận Đạo quân lớn nhất (+2 điểm); ai dùng nhiều hơn sẽ giành lấy.",
                        "Played Knights stay in front of you. The first to play 3 takes the Largest Army (+2 points); anyone who plays more takes it over.")
                .focus(st -> Focus.ui("players"))
                .act("Giờ tung xúc xắc.", "Now roll the dice.", Want.of("roll"))
                .focus(st -> Focus.ui("roll"))
                .act("Mua một thẻ phát triển: bấm nút Thẻ phát triển.", "Buy a development card: press Development card.", Want.of("buyDev"))
                .focus(st -> Focus.ui("build-dev"))
                .info("Thẻ vừa mua phải đợi tới lượt sau mới dùng được (thẻ mờ trong khay). Và mỗi lượt chỉ được dùng 1 thẻ phát triển — bạn đã dùng Hiệp sĩ rồi.",
                        "A card you just bought can't be played until your next turn (it's faded in your tray). And you may play only one development card per turn: you already played the Knight.")
                .focus(st -> Focus.ui("cards"))
                .quiz("Một lượt bạn được dùng bao nhiêu thẻ phát triển?", "How many development cards may you play in a turn?")
                .right("1 thẻ", "One").opt("2 thẻ", "Two").opt("Bao nhiêu cũng được", "As many as you like").opt("Không thẻ nào nếu đã mua thẻ", "None if you bought one")
                .explain("Chỉ một thẻ mỗi lượt (thẻ Điểm thưởng không cần dùng). Mua thẻ không ảnh hưởng chuyện đó.",
                        "Just one per turn (Victory Point cards are never played). Buying doesn't change that.")
                .act("Kết thúc lượt.", "End your turn.", Want.of("endTurn"))
                .focus(st -> Focus.ui("end"))
                .act("Lượt mới của bạn. Tung xúc xắc.", "Your new turn. Roll the dice.", Want.of("roll"))
                .focus(st -> Focus.ui("roll"))
                .act("Thẻ mua lượt trước là Năm sung túc: lấy 2 tài nguyên bất kỳ từ ngân hàng. Dùng nó và chọn 2 thứ bạn muốn.",
                        "The card you bought last turn is Year of Plenty: take any 2 resources from the bank. Play it and choose two.",
                        Want.of("playDev").with("card", "yearOfPlenty"))
                .focus(st -> Focus.ui("card-yearOfPlenty"))
                .solve(st -> a("type", "playDev", "card", "yearOfPlenty", "res", List.of(BRICK, LUMBER)))
                .info("Thẻ Độc quyền: bạn gọi tên một loại tài nguyên và mọi người phải đưa bạn tất cả lá loại đó. Dùng lúc mọi người đang ôm nhiều thì rất đáng.",
                        "Monopoly: name a resource and every other player hands you all their cards of it. Best when everyone is holding lots of it.")
                .act("Kết thúc lượt.", "End your turn.", Want.of("endTurn"))
                .focus(st -> Focus.ui("end"))
                .act("Tung xúc xắc.", "Roll the dice.", Want.of("roll"))
                .focus(st -> Focus.ui("roll"))
                .act("Dùng thẻ Làm đường: bạn được xây miễn phí 2 đoạn đường.", "Play Road Building: you may build 2 roads for free.",
                        Want.of("playDev").with("card", "roadBuilding"))
                .focus(st -> Focus.ui("card-roadBuilding"))
                .solve(st -> a("type", "playDev", "card", "roadBuilding"))
                .act("Xây 2 đoạn đường miễn phí: bấm Đường (giá hiện 0) rồi chạm vào cạnh.", "Build your 2 free roads: press Road (it shows 0) and tap edges.",
                        Want.build("road"))
                .focus(st -> Focus.e(st.legalRoads(LEARNER)).andUi("build-road"))
                .until(st -> st.g.freeRoads == 0)
                .solve(st -> a("type", "build", "what", "road", "edge", st.legalRoads(LEARNER).get(0)))
                .info("Thẻ Điểm thưởng không bao giờ phải dùng: bạn giữ bí mật, và nó tự cộng vào điểm khi bạn đủ điểm thắng. Đối thủ chỉ biết bạn đang cầm bao nhiêu thẻ.",
                        "Victory Point cards are never played: keep them secret, and they count when you reach the winning total. Opponents only see how many cards you hold.")
                .quiz("Bạn dùng Độc quyền và gọi Lúa. Chuyện gì xảy ra?", "You play Monopoly naming Grain. What happens?")
                .right("Mọi người đưa bạn tất cả Lúa họ có", "Everyone gives you all their Grain")
                .opt("Ngân hàng đưa bạn 2 Lúa", "The bank gives you 2 Grain").opt("Mỗi người đưa bạn 1 Lúa", "Each player gives you 1 Grain")
                .opt("Bạn đổi Lúa 2:1 suốt lượt", "You trade Grain at 2:1 this turn")
                .explain("Độc quyền lấy toàn bộ lá loại đó trên tay mọi người khác.", "Monopoly takes every card of that kind from all other hands.");
    }

    // ------------------------------------------------------------------------------------------

    static Lesson win() {
        return new Lesson("base-win", "base")
                .title("Danh hiệu và chiến thắng", "Titles and winning")
                .summary("Con đường dài nhất, Đạo quân lớn nhất và cách kết thúc ván.",
                        "Longest Road, Largest Army and how the game ends.")
                .players(3).seed(707)
                .setup(st -> {
                    st.autoSetup();
                    List<Integer> mine = st.buildings(LEARNER);
                    for (int v : mine) st.city(LEARNER, v);
                    for (int e : st.edges(LEARNER, Stage.ROAD)) st.removeEdge(e);
                    List<Integer> chain = null;
                    for (int v : mine) if (chain == null) chain = st.chain(LEARNER, v, 5);
                    st.place(LEARNER, Stage.ROAD, chain.subList(0, 4));
                    st.mem.put("last", chain.get(4));
                    st.devCard(LEARNER, "vp");
                    st.devCard(LEARNER, "vp");
                    st.devCard(LEARNER, "knight");
                    st.g.players[LEARNER].knightsPlayed = 2;
                    st.turn(LEARNER, "main");
                    st.hand(LEARNER, BRICK, 1, LUMBER, 1);
                    st.hand(1, GRAIN, 1, WOOL, 1);
                    st.hand(2, ORE, 1, BRICK, 1);
                })
                .info("Bạn đang có 6 điểm: 2 thành phố (4 điểm) và 2 thẻ Điểm thưởng bí mật (2 điểm). Cần 10 điểm để thắng.",
                        "You have 6 points: 2 cities (4) and 2 secret Victory Point cards (2). You need 10 to win.")
                .focus(st -> Focus.ui("players", "cards"))
                .info("Con đường dài nhất: người đầu tiên có tuyến đường liên tục ít nhất 5 đoạn được +2 điểm. Nhánh rẽ không được cộng, "
                                + "và làng của đối thủ chắn giữa sẽ cắt đôi tuyến đường.",
                        "Longest Road: the first player with an unbroken road of at least 5 segments gets +2 points. Branches don't add up, "
                                + "and an opponent's settlement in the middle cuts the road in two.")
                .focus(st -> Focus.e(st.edges(LEARNER, Stage.ROAD)))
                .act("Đường của bạn dài 4 đoạn. Xây thêm đoạn đang sáng để có Con đường dài nhất.",
                        "Your road is 4 long. Build the glowing segment to claim the Longest Road.",
                        Want.build("road").onFocus("edge", 'e'))
                .focus(st -> Focus.e(intMem(st, "last")).andUi("build-road"))
                .solve(st -> a("type", "build", "what", "road", "edge", intMem(st, "last")))
                .info("+2 điểm, giờ bạn có 8 điểm! Danh hiệu có thể bị giành mất nếu ai đó xây tuyến dài hơn bạn (bằng nhau thì người đang giữ vẫn giữ).",
                        "+2 points, you're on 8! You can lose the title if someone builds a longer road than yours (a tie keeps it with the holder).")
                .focus(st -> Focus.ui("players"))
                .info("Đạo quân lớn nhất: người đầu tiên dùng 3 thẻ Hiệp sĩ được +2 điểm. Bạn đã dùng 2 Hiệp sĩ và còn một thẻ trong tay.",
                        "Largest Army: the first player to play 3 Knights gets +2 points. You've played 2 and hold one more.")
                .focus(st -> Focus.ui("card-knight"))
                .act("Dùng thẻ Hiệp sĩ thứ ba.", "Play your third Knight.", Want.of("playDev").with("card", "knight"))
                .focus(st -> Focus.ui("card-knight"))
                .solve(st -> a("type", "playDev", "card", "knight"))
                .info("Chiến thắng! Đạo quân lớn nhất đưa bạn lên 10 điểm, và hai thẻ Điểm thưởng được lật ra. "
                                + "Ván kết thúc ngay khi ai đó có đủ điểm trong lượt của chính họ.",
                        "Victory! The Largest Army brings you to 10 points and your two Victory Point cards are revealed. "
                                + "The game ends the moment someone has enough points during their own turn.")
                .quiz("Cần ít nhất bao nhiêu đoạn đường liên tục để có Con đường dài nhất?", "How many connected road segments does the Longest Road need at least?")
                .right("5", "5").opt("3", "3").opt("4", "4").opt("7", "7")
                .explain("Từ 5 đoạn trở lên, và phải dài hơn người đang giữ danh hiệu.", "Five or more, and longer than the current holder's.")
                .quiz("Điều nào KHÔNG cho bạn điểm?", "Which of these does NOT give you points?")
                .right("Giữ thật nhiều bài trên tay", "Holding lots of cards").opt("Xây làng", "Building a settlement")
                .opt("Giữ Đạo quân lớn nhất", "Holding the Largest Army").opt("Thẻ Điểm thưởng", "A Victory Point card")
                .explain("Bài trên tay không phải điểm, mà còn khiến bạn phải bỏ bớt khi có người tung 7.",
                        "Cards in hand aren't points, and they make you discard when someone rolls a 7.")
                .info("Bạn đã nắm toàn bộ luật cơ bản. Thử một ván với bạn bè, hoặc học tiếp các bản mở rộng!",
                        "You know all the basic rules. Try a game with friends, or move on to the expansions!");
    }

    // ------------------------------------------------------------------------------------------

    static Lesson big() {
        return new Lesson("big-special", "big")
                .title("Lượt xây đặc biệt", "Special building phase")
                .summary("Bàn 5–6 người: đảo rộng hơn, thêm bài, và được xây cả khi chưa tới lượt.",
                        "5–6 players: a bigger island, more cards, and building between turns.")
                .players(5).seed(808)
                .setup(st -> {
                    st.autoSetup();
                    st.turn(1, "main");
                    st.hand(LEARNER, BRICK, 2, LUMBER, 2, WOOL, 1, GRAIN, 1, ORE, 1);
                })
                .info("Với 5 hoặc 6 người, đảo được nới rộng, ngân hàng có 24 lá mỗi loại và chồng thẻ phát triển dày hơn. Mọi luật khác giữ nguyên.",
                        "With 5 or 6 players the island grows, the bank holds 24 of each resource and there are more development cards. Every other rule stays the same.")
                .info("Vì phải chờ lâu, sau lượt của mỗi người, những người còn lại lần lượt được xây (hoặc mua thẻ phát triển): đó là lượt xây đặc biệt. "
                                + "Trong lượt này không được giao thương và không được dùng thẻ.",
                        "Because waiting gets long, after each player's turn everyone else may build (or buy a development card) in order: the special building phase. "
                                + "No trading and no playing cards during it.")
                .act("Bramble vừa kết thúc lượt; những người khác đã bỏ qua và giờ tới lượt xây đặc biệt của bạn. Xây một đoạn đường.",
                        "Bramble just ended their turn; the others passed and it's your special build. Build a road.",
                        Want.build("road"))
                .enter(st -> st.g.act(1, a("type", "endTurn")))
                .focus(st -> Focus.e(st.legalRoads(LEARNER)).andUi("build-road"))
                .solve(st -> a("type", "build", "what", "road", "edge", st.legalRoads(LEARNER).get(0)))
                .act("Xây xong thì bấm Xong, nhường lượt.", "When you're done, press Done building.", Want.of("sbPass"))
                .focus(st -> Focus.ui("pass"))
                .act("Sau lượt của mỗi người, bạn lại được hỏi. Lần này không cần xây gì: bấm Xong, nhường lượt mỗi khi được hỏi, cho tới khi tới lượt của bạn.",
                        "After every player's turn you're asked again. You don't need anything now: press Done building each time until your own turn comes.",
                        Want.of("sbPass"))
                .focus(st -> Focus.ui("pass"))
                .until(st -> st.g.current == LEARNER && st.g.phase.equals("roll"))
                .quiz("Trong lượt xây đặc biệt, bạn KHÔNG được làm gì?", "What can you NOT do in a special build?")
                .right("Giao thương", "Trade").opt("Xây đường", "Build a road").opt("Mua thẻ phát triển", "Buy a development card").opt("Xây thành phố", "Build a city")
                .explain("Chỉ được xây và mua thẻ. Giao thương và dùng thẻ phải đợi tới lượt của bạn.",
                        "Only building and buying. Trading and playing cards wait for your own turn.")
                .quiz("Lượt xây đặc biệt diễn ra khi nào?", "When does the special building phase happen?")
                .right("Sau lượt của mỗi người, cho những người còn lại", "After each turn, for everyone else")
                .opt("Chỉ khi có người tung ra 7", "Only when someone rolls a 7")
                .opt("Trước khi tung xúc xắc", "Before the roll")
                .opt("Một lần mỗi vòng cho người ít điểm nhất", "Once a round for the player with fewest points")
                .explain("Mỗi khi một lượt kết thúc, những người còn lại được hỏi lần lượt theo chiều chơi.",
                        "Whenever a turn ends, everyone else is asked in turn order.");
    }
}
