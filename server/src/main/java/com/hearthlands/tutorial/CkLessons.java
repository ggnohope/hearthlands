package com.hearthlands.tutorial;

import com.hearthlands.game.Board;
import com.hearthlands.game.Game;
import com.hearthlands.game.Stage;

import java.util.*;

import static com.hearthlands.game.Bag.*;
import static com.hearthlands.tutorial.K.*;

/** Knights &amp; barbarians (Cities &amp; Knights). */
final class CkLessons {
    private CkLessons() {}

    static List<Lesson> all() { return List.of(cities(), knights(), barbarians(), progress()); }

    private static void ck(com.hearthlands.game.Settings s) { s.citiesKnights = true; }

    /** A chain of roads out of one of the learner's buildings, through empty corners; returns its corners. */
    static List<Integer> roadChain(Stage st, int len) {
        for (int v : st.buildings(LEARNER)) {
            List<Integer> chain = st.chain(LEARNER, v, len, true);
            if (chain == null) continue;
            st.place(LEARNER, Stage.ROAD, chain);
            return st.chainVertices(v, chain);
        }
        throw new IllegalStateException("no room for a road chain");
    }

    // ------------------------------------------------------------------------------------------

    static Lesson cities() {
        return new Lesson("ck-cities", "ck")
                .title("Hàng hoá và nâng cấp thành phố", "Commodities and city improvements")
                .summary("Thành phố cho hàng hoá; ba nhánh nâng cấp, năng lực cấp 3 và Đô thị.",
                        "Cities make commodities; three improvement tracks, level-3 abilities and metropolises.")
                .players(3).seed(2101)
                .settings(CkLessons::ck)
                .setup(st -> {
                    st.autoSetup();
                    int city = st.cities(LEARNER).get(0), hex = -1;
                    for (int h : st.producingHexes(city)) if (Board.commodity(st.b.hex(h).terrain) >= 0) { hex = h; break; }
                    if (hex < 0) {
                        city = freeSpotNear(st, "pasture");
                        st.city(LEARNER, city);
                        for (int h : st.b.vertex(city).hexes) if (st.b.hex(h).terrain.equals("pasture")) hex = h;
                    }
                    st.mem.put("city", city);
                    st.mem.put("hex", hex);
                    st.g.players[LEARNER].impr[Game.TRADE] = 2;
                    st.turn(LEARNER, "roll");
                    st.hand(LEARNER, CLOTH, 7);
                })
                .info("Hiệp sĩ & man rợ thay đổi nhiều thứ: cần 13 điểm để thắng, nhà thứ hai đặt đầu ván là thành phố, "
                                + "không còn thẻ phát triển mà thay bằng nâng cấp thành phố, hiệp sĩ và thẻ tiến bộ.",
                        "Knights & barbarians changes a lot: you need 13 points, your second opening building is a city, "
                                + "and development cards are replaced by city improvements, knights and progress cards.")
                .info("Thành phố giờ cho 1 tài nguyên + 1 hàng hoá: rừng → Gỗ + Giấy, đồng cỏ → Len + Vải, núi → Quặng + Tiền xu. "
                                + "Đồi và ruộng vẫn cho 2 tài nguyên như cũ. Làng vẫn chỉ cho 1 tài nguyên.",
                        "A city now yields 1 resource + 1 commodity: forest → Lumber + Paper, pasture → Wool + Cloth, mountains → Ore + Coin. "
                                + "Hills and fields still give 2 resources. Settlements still give 1 resource.")
                .focus(st -> Focus.v(intMem(st, "city")).andH(List.of(intMem(st, "hex"))))
                .act("Tung xúc xắc.", "Roll the dice.", Want.of("roll"))
                .enter(st -> {
                    int[] d = Stage.diceFor(st.b.hex(intMem(st, "hex")).number);
                    st.dice(d[0], d[1]);
                    st.eventDie("science");
                })
                .focus(st -> Focus.ui("roll"))
                .info("Thành phố của bạn vừa cho 1 tài nguyên và 1 hàng hoá. Ngoài hai xúc xắc số còn có xúc xắc sự kiện — bài sau sẽ nói về nó.",
                        "Your city just produced a resource and a commodity. Besides the number dice there's an event die; later lessons cover it.")
                .focus(st -> Focus.ui("hand", "dice"))
                .info("Hàng hoá dùng để nâng cấp thành phố theo 3 nhánh: Thương mại (Vải), Chính trị (Tiền xu), Khoa học (Giấy). "
                                + "Cấp 1 tốn 1 hàng hoá, cấp 2 tốn 2… tới cấp 5. Cần ít nhất một thành phố. Bạn đang ở Thương mại cấp 2.",
                        "Commodities buy city improvements on three tracks: Trade (Cloth), Politics (Coin), Science (Paper). "
                                + "Level 1 costs 1 commodity, level 2 costs 2… up to level 5. You need at least one city. You're on Trade level 2.")
                .focus(st -> Focus.ui("improve"))
                .act("Nâng nhánh Thương mại lên cấp 3 (3 Vải).", "Improve Trade to level 3 (3 Cloth).", Want.of("improve").with("track", 0))
                .focus(st -> Focus.ui("improve-trade"))
                .solve(st -> a("type", "improve", "track", 0))
                .info("Cấp 3 mở khoá năng lực riêng: Thương mại cho đổi hàng hoá 2:1 với ngân hàng; Chính trị cho thăng hiệp sĩ lên hùng mạnh; "
                                + "Khoa học (cống nước) cho chọn 1 tài nguyên mỗi khi xúc xắc không cho bạn gì.",
                        "Level 3 unlocks an ability: Trade lets you trade commodities 2:1 with the bank; Politics lets knights become mighty; "
                                + "Science (aqueduct) gives you a resource of your choice whenever a roll gives you nothing.")
                .focus(st -> Focus.ui("improve"))
                .act("Nâng tiếp Thương mại lên cấp 4 (4 Vải).", "Improve Trade again, to level 4 (4 Cloth).", Want.of("improve").with("track", 0))
                .focus(st -> Focus.ui("improve-trade"))
                .solve(st -> a("type", "improve", "track", 0))
                .info("Bạn là người đầu tiên lên cấp 4 nhánh Thương mại nên một thành phố của bạn thành Đô thị: đáng 4 điểm và không bao giờ bị man rợ cướp phá. "
                                + "Ai lên cấp 5 trước có thể giành Đô thị từ người đang ở cấp 4.",
                        "You're the first to reach Trade level 4, so one of your cities becomes a metropolis: worth 4 points and never pillaged by barbarians. "
                                + "Whoever reaches level 5 first can take a metropolis from someone at level 4.")
                .focus(st -> Focus.v(st.cities(LEARNER)))
                .quiz("Thành phố cạnh đồng cỏ cho gì khi số ra?", "What does a city next to pasture give when its number rolls?")
                .right("1 Len + 1 Vải", "1 Wool + 1 Cloth").opt("2 Len", "2 Wool").opt("1 Len", "1 Wool").opt("2 Vải", "2 Cloth")
                .explain("Đồng cỏ, rừng và núi cho thành phố 1 tài nguyên kèm 1 hàng hoá.", "Pasture, forest and mountains give a city one resource plus one commodity.")
                .quiz("Nhánh Chính trị dùng hàng hoá nào?", "Which commodity pays for Politics?")
                .right("Tiền xu", "Coin").opt("Vải", "Cloth").opt("Giấy", "Paper").opt("Quặng", "Ore")
                .explain("Thương mại–Vải, Chính trị–Tiền xu, Khoa học–Giấy.", "Trade–Cloth, Politics–Coin, Science–Paper.");
    }

    // ------------------------------------------------------------------------------------------

    static Lesson knights() {
        return new Lesson("ck-knights", "ck")
                .title("Hiệp sĩ", "Knights")
                .summary("Xây, kích hoạt, thăng cấp; đuổi trộm và đẩy lùi hiệp sĩ đối thủ.",
                        "Building, activating, promoting; chasing the robber and displacing enemy knights.")
                .players(3).seed(2202)
                .settings(CkLessons::ck)
                .setup(st -> {
                    st.autoSetup();
                    st.turn(LEARNER, "main");
                    st.g.barbarianAttacks = 1;
                    List<Integer> vs = roadChain(st, 4);
                    st.mem.put("spot", vs.get(1));
                    st.mem.put("strong", vs.get(2));
                    st.mem.put("basic", vs.get(3));
                    st.mem.put("enemy", vs.get(4));
                    st.knight(LEARNER, vs.get(2), 2, true);
                    st.knight(LEARNER, vs.get(3), 1, true);
                    st.knight(1, vs.get(4), 1, true);
                    int rob = -1;
                    for (int h : st.b.vertex(vs.get(3)).hexes)
                        if (st.b.land(h) && !st.b.vertex(vs.get(2)).hexes.contains(h) && h != st.g.robber) rob = h;
                    if (rob < 0) for (int h : st.b.vertex(vs.get(3)).hexes) if (st.b.land(h) && h != st.g.robber) rob = h;
                    st.robber(rob);
                    st.hand(LEARNER, WOOL, 2, ORE, 2, GRAIN, 1);
                    st.hand(1, BRICK, 1, GRAIN, 1);
                    st.hand(2, LUMBER, 1, WOOL, 1);
                })
                .info("Hiệp sĩ bảo vệ đảo khỏi man rợ, đuổi trộm và chặn đường đối thủ. Có 3 cấp: thường (1), mạnh (2), hùng mạnh (3). "
                                + "Mỗi người có tối đa 2 hiệp sĩ mỗi cấp. Bạn đã có hai hiệp sĩ trên đường của mình.",
                        "Knights defend the island from barbarians, chase the robber and block opponents' roads. There are three ranks: basic (1), strong (2), mighty (3). "
                                + "You may have at most 2 knights of each rank. You already have two on your roads.")
                .focus(st -> Focus.v(st.knights(LEARNER)))
                .act("Xây một hiệp sĩ mới (Len + Quặng) ở góc đang sáng trên đường của bạn.", "Build a new knight (Wool + Ore) on the glowing corner of your road.",
                        Want.build("knight"))
                .focus(st -> Focus.v(intMem(st, "spot")).andUi("build-knight"))
                .solve(st -> a("type", "build", "what", "knight", "vertex",
                        st.knightSpots(LEARNER).contains(intMem(st, "spot")) ? intMem(st, "spot") : st.knightSpots(LEARNER).get(0)))
                .info("Hiệp sĩ mới đang ngủ (mờ). Phải kích hoạt bằng 1 Lúa thì nó mới tính vào sức chống man rợ và làm được nhiệm vụ.",
                        "A new knight is asleep (faded). Activate it with 1 Grain so it counts against the barbarians and can take actions.")
                .act("Chạm vào hiệp sĩ vừa xây rồi chọn Kích hoạt.", "Tap the knight you just built and choose Activate.",
                        Want.of("knight").with("op", "activate"))
                .focus(st -> {
                    List<Integer> out = new ArrayList<>();
                    for (int v : st.knights(LEARNER)) if (!st.g.kActive[v]) out.add(v);
                    return Focus.v(out);
                })
                .solve(st -> {
                    for (int v : st.knights(LEARNER)) if (!st.g.kActive[v]) return a("type", "knight", "op", "activate", "vertex", v);
                    return null;
                })
                .act("Thăng cấp hiệp sĩ đó lên mạnh (Len + Quặng): chạm vào nó rồi chọn Thăng cấp. Muốn lên hùng mạnh cần nhánh Chính trị cấp 3.",
                        "Promote that knight to strong (Wool + Ore): tap it and choose Promote. Becoming mighty needs Politics level 3.",
                        Want.of("knight").with("op", "promote"))
                .focus(st -> Focus.v(intMem(st, "spot")))
                .solve(st -> a("type", "knight", "op", "promote", "vertex",
                        st.g.kOwner[intMem(st, "spot")] == LEARNER ? intMem(st, "spot") : st.knights(LEARNER).get(0)))
                .info("Hiệp sĩ đang thức (và không phải vừa được kích hoạt trong lượt này) được làm một việc: di chuyển dọc đường của bạn, "
                                + "đẩy lùi hiệp sĩ yếu hơn của đối thủ, hoặc đuổi trộm khỏi ô bên cạnh. Làm xong hiệp sĩ ngủ lại.",
                        "An awake knight (not woken up this turn) may do one thing: move along your roads, push away a weaker enemy knight, "
                                + "or chase the robber off a neighbouring tile. Afterwards it falls asleep.")
                .focus(st -> Focus.v(intMem(st, "basic")).andH(List.of(st.g.robber)))
                .act("Tên trộm đang đứng cạnh hiệp sĩ thường của bạn. Chạm vào hiệp sĩ đó và chọn Đuổi trộm.",
                        "The robber is next to your basic knight. Tap that knight and choose Chase robber.",
                        Want.of("knight").with("op", "chase").onFocus("vertex", 'v'))
                .focus(st -> Focus.v(intMem(st, "basic")).andH(List.of(st.g.robber)))
                .solve(st -> a("type", "knight", "op", "chase", "vertex", intMem(st, "basic")))
                .act("Đuổi được rồi! Giờ đưa tên trộm tới ô của đối thủ và lấy 1 lá.", "Chased off! Now move the robber to an opponent's tile and steal a card.",
                        Want.of("robber").check((a, st) -> st.robberTargets(LEARNER).contains(num(a, "hex"))))
                .focus(st -> Focus.h(st.robberTargets(LEARNER)))
                .solve(st -> st.robberMove(LEARNER, st.robberTargets(LEARNER)))
                .act("Một hiệp sĩ thường của Bramble đang chắn cuối đường của bạn. Chạm vào hiệp sĩ mạnh của bạn, chọn Di chuyển, rồi chạm vào hiệp sĩ của Bramble.",
                        "One of Bramble's basic knights is blocking the end of your road. Tap your strong knight, choose Move, then tap Bramble's knight.",
                        Want.of("knight").with("op", "move").onFocus("vertex", 'v').check((a, st) -> num(a, "to") == intMem(st, "enemy")))
                .focus(st -> Focus.v(intMem(st, "strong"), intMem(st, "enemy")))
                .solve(st -> a("type", "knight", "op", "move", "vertex", intMem(st, "strong"), "to", intMem(st, "enemy")))
                .info("Hiệp sĩ của Bramble phải lùi về chỗ trống khác trên đường của họ (không còn chỗ thì bị loại). Hiệp sĩ đứng trên đường cũng chặn không cho đường đối thủ đi qua.",
                        "Bramble's knight had to retreat to another free spot on their roads (or leave the board if there is none). A knight on a road also stops opponents' roads from passing.")
                .focus(st -> Focus.v(st.knights(LEARNER)))
                .quiz("Cần gì để kích hoạt hiệp sĩ?", "What does activating a knight cost?")
                .right("1 Lúa", "1 Grain").opt("Len + Quặng", "Wool + Ore").opt("1 Quặng", "1 Ore").opt("Không tốn gì", "Nothing")
                .explain("Kích hoạt tốn 1 Lúa; xây và thăng cấp mới tốn Len + Quặng.", "Activating costs 1 Grain; building and promoting cost Wool + Ore.")
                .quiz("Muốn có hiệp sĩ hùng mạnh (cấp 3) cần gì?", "What do you need for a mighty (rank 3) knight?")
                .right("Nhánh Chính trị cấp 3", "Politics at level 3").opt("Đã dùng 3 thẻ Hiệp sĩ", "Three Knight cards played")
                .opt("Một Đô thị", "A metropolis").opt("Tường thành", "A city wall")
                .explain("Pháo đài ở cấp 3 nhánh Chính trị mở khoá hiệp sĩ hùng mạnh.", "The fortress at Politics level 3 unlocks mighty knights.");
    }

    // ------------------------------------------------------------------------------------------

    static Lesson barbarians() {
        return new Lesson("ck-barbarians", "ck")
                .title("Tàu man rợ", "The barbarian ship")
                .summary("Man rợ tấn công, thắng thì được thẻ Người bảo vệ, thua thì mất thành phố; tường thành.",
                        "Barbarian attacks: win for a Defender card, lose a city otherwise; city walls.")
                .players(3).seed(2303)
                .settings(CkLessons::ck)
                .setup(st -> {
                    st.autoSetup();
                    for (int v : st.settlements(LEARNER)) st.city(LEARNER, v);
                    List<Integer> vs = roadChain(st, 2);
                    st.knight(LEARNER, vs.get(1), 2, true);
                    st.knight(LEARNER, vs.get(2), 2, true);
                    st.g.barbarian = 6;
                    st.turn(LEARNER, "roll");
                    st.hand(LEARNER, BRICK, 2, GRAIN, 1);
                })
                .info("Tàu man rợ tiến 1 bước mỗi khi xúc xắc sự kiện ra mặt con tàu. Tới cuối đường (bước 7) man rợ đổ bộ và tấn công. Tàu đang chỉ còn 1 bước.",
                        "The barbarian ship moves one step whenever the event die shows the ship. When it reaches the end (step 7) the barbarians land and attack. It's one step away.")
                .focus(st -> Focus.ui("barbarian"))
                .info("Sức man rợ = số thành phố trên cả đảo (của mọi người). Sức phòng thủ = tổng cấp của mọi hiệp sĩ đang thức. Phòng thủ bằng hoặc lớn hơn thì đảo thắng.",
                        "Barbarian strength = the number of cities on the whole island (everyone's). Defence = the total rank of all awake knights. Equal or more and the island wins.")
                .focus(st -> Focus.v(st.knights(LEARNER)).andV(st.cities(0)).andV(st.cities(1)).andV(st.cities(2)))
                .quiz("Đảo có 4 thành phố. Hiệp sĩ đang thức: của bạn cấp 2 và cấp 2, người khác không có. Chuyện gì xảy ra?",
                        "There are 4 cities. Awake knights: yours, rank 2 and rank 2; nobody else has any. What happens?")
                .right("Đảo thắng và bạn nhận thẻ Người bảo vệ", "The island wins and you get a Defender card")
                .opt("Man rợ thắng", "The barbarians win").opt("Hoà, không ai được gì", "A draw, nothing happens")
                .explain("4 ≥ 4 nên đảo thắng. Người góp nhiều sức nhất (không hoà) nhận Người bảo vệ đảo, +1 điểm.",
                        "4 ≥ 4, so the island wins. The biggest contributor (no tie) receives a Defender of the island card, +1 point.")
                .act("Tung xúc xắc — xúc xắc sự kiện sẽ ra con tàu.", "Roll the dice: the event die will show the ship.", Want.of("roll"))
                .enter(st -> st.eventDie("ship"))
                .focus(st -> Focus.ui("roll"))
                .info("Đảo đã thắng và bạn nhận Người bảo vệ đảo (+1 điểm). Nếu nhiều người hoà sức nhất, mỗi người được chọn 1 thẻ tiến bộ. "
                                + "Sau mỗi trận, mọi hiệp sĩ đều ngủ, và kể từ trận đầu tiên tên trộm bắt đầu hoạt động.",
                        "The island won and you received Defender of the island (+1 point). If several players tie for most, each picks a progress card. "
                                + "After every attack all knights fall asleep, and from the first attack on the robber is in play.")
                .focus(st -> Focus.ui("players", "barbarian"))
                .info("Tường thành (2 Gạch) xây dưới thành phố: mỗi tường cho bạn giữ thêm 2 lá khi có người tung 7, tối đa 3 tường. Thành phố bị cướp phá thì tường cũng mất.",
                        "A city wall (2 Brick) goes under a city: each lets you hold 2 more cards when a 7 is rolled, up to 3 walls. If the city is pillaged, the wall goes too.")
                .act("Xây một tường thành dưới một thành phố của bạn.", "Build a city wall under one of your cities.", Want.build("wall"))
                .focus(st -> Focus.v(st.cities(LEARNER)).andUi("build-wall"))
                .solve(st -> a("type", "build", "what", "wall", "vertex", st.cities(LEARNER).get(0)))
                .act("Kết thúc lượt. Để đỡ phải chờ, tàu man rợ sẽ quay lại sát bờ ngay — và lần này hiệp sĩ của bạn đang ngủ.",
                        "End your turn. To save time, the ship sails right back to the shore, and this time your knights are asleep.",
                        Want.of("endTurn"))
                .enter(st -> st.g.barbarian = 6)
                .focus(st -> Focus.ui("end", "barbarian"))
                .act("Tung xúc xắc.", "Roll the dice.", Want.of("roll"))
                .enter(st -> st.eventDie("ship"))
                .focus(st -> Focus.ui("roll"))
                .act("Man rợ thắng! Ai góp ít sức nhất (ở đây là mọi người) mất một thành phố: nó trở lại thành làng. Chọn thành phố bị cướp phá.",
                        "The barbarians won! Whoever contributed least (here, everyone) loses a city: it goes back to a settlement. Choose which city is pillaged.",
                        Want.of("pillage"))
                .focus(st -> Focus.v(st.plainCities(LEARNER)))
                .solve(st -> a("type", "pillage", "vertex", st.plainCities(LEARNER).get(0)))
                .info("Đô thị không bao giờ bị cướp phá, và người chỉ có làng thì không mất gì. Nhớ đánh thức hiệp sĩ trước khi tàu cập bến!",
                        "A metropolis is never pillaged, and players with only settlements lose nothing. Remember to wake your knights before the ship lands!")
                .quiz("Man rợ thắng. Ai mất thành phố?", "The barbarians win. Who loses a city?")
                .right("Người có thành phố và góp ít sức hiệp sĩ đang thức nhất", "The players with cities who contributed the fewest awake knights")
                .opt("Người nhiều điểm nhất", "The player with the most points").opt("Mọi người có thành phố", "Everyone with a city")
                .opt("Người vừa tung xúc xắc", "The player who rolled")
                .explain("Chỉ những người góp ít nhất (có thể hoà nhiều người) mới mất một thành phố thường.",
                        "Only the smallest contributors (possibly several tied) lose an ordinary city.")
                .quiz("Tường thành có tác dụng gì?", "What does a city wall do?")
                .right("Cho giữ thêm 2 lá khi có người tung 7", "Lets you keep 2 more cards on a 7").opt("Chặn man rợ", "Stops the barbarians")
                .opt("+1 điểm", "+1 point").opt("Chặn tên trộm", "Blocks the robber")
                .explain("Tường chỉ nâng giới hạn bài; nó không cứu thành phố khỏi man rợ.", "Walls only raise your card limit; they don't save the city from barbarians.");
    }

    // ------------------------------------------------------------------------------------------

    static Lesson progress() {
        return new Lesson("ck-progress", "ck")
                .title("Thẻ tiến bộ", "Progress cards")
                .summary("Cách rút thẻ theo xúc xắc sự kiện, các loại thẻ và giới hạn 4 thẻ.",
                        "Drawing with the event die, the kinds of cards and the four-card limit.")
                .players(3).seed(2404)
                .settings(CkLessons::ck)
                .setup(st -> {
                    st.autoSetup();
                    boolean fields = false;
                    for (int v : st.buildings(LEARNER)) for (int h : st.b.vertex(v).hexes) fields |= st.b.hex(h).terrain.equals("fields");
                    if (!fields) st.settlement(LEARNER, freeSpotNear(st, "fields"));
                    st.g.players[LEARNER].impr[Game.SCIENCE] = 2;
                    st.progressCard(LEARNER, "alchemist");
                    st.progressCard(LEARNER, "spy");
                    st.progressCard(1, "merchant");
                    st.topProgress("irrigation");
                    st.turn(LEARNER, "roll");
                    st.hand(1, ORE, 1, WOOL, 1);
                })
                .info("Thẻ tiến bộ có ba màu theo ba nhánh: vàng Thương mại, xanh Chính trị, lục Khoa học. Thẻ được dùng trong lượt của bạn, bao nhiêu thẻ cũng được.",
                        "Progress cards come in three colours for the three tracks: yellow Trade, blue Politics, green Science. Play them on your turn, as many as you like.")
                .focus(st -> Focus.ui("cards"))
                .info("Khi xúc xắc sự kiện ra một cổng màu, ai có nhánh màu đó từ cấp 1 trở lên và xúc xắc đỏ không lớn hơn cấp + 1 sẽ rút một thẻ màu đó. "
                                + "Bạn có Khoa học cấp 2: cổng Khoa học và đỏ từ 1 tới 3 là được rút.",
                        "When the event die shows a coloured gate, everyone with that track at level 1+ and a red die no higher than level + 1 draws a card of that colour. "
                                + "You have Science level 2: a Science gate with red 1 to 3 means a card.")
                .focus(st -> Focus.ui("improve", "dice"))
                .act("Nhà giả kim là thẻ duy nhất dùng trước khi tung: bạn tự chọn giá trị hai xúc xắc số. Dùng nó và chọn xúc xắc đỏ từ 1 đến 3.",
                        "The Alchemist is the only card played before rolling: you pick both number dice. Play it and set the red die to 1, 2 or 3.",
                        Want.of("progress").with("card", "alchemist").check((a, st) -> num(a, "red") <= 3 && num(a, "red") + num(a, "yellow") != 7))
                .hint("Chọn xúc xắc đỏ từ 1 đến 3 (và tổng khác 7).", "Set the red die to 1–3 (and avoid a total of 7).")
                .enter(st -> st.eventDie("science"))
                .focus(st -> Focus.ui("card-alchemist"))
                .solve(st -> a("type", "progress", "card", "alchemist", "red", 2, "yellow", 4))
                .info("Xúc xắc sự kiện ra cổng Khoa học và đỏ ≤ 3, nên bạn vừa rút thẻ Thuỷ lợi.", "The event die showed the Science gate with red ≤ 3, so you drew Irrigation.")
                .focus(st -> Focus.ui("cards"))
                .act("Dùng Thuỷ lợi: nhận 2 Lúa cho mỗi ô ruộng cạnh công trình của bạn.", "Play Irrigation: take 2 Grain for each field next to your buildings.",
                        Want.of("progress").with("card", "irrigation"))
                .focus(st -> Focus.ui("card-irrigation"))
                .solve(st -> a("type", "progress", "card", "irrigation"))
                .info("Thẻ xanh Chính trị thường nhắm vào đối thủ. Gián điệp cho bạn xem bài tiến bộ của một người và lấy 1 thẻ.",
                        "Blue Politics cards often target opponents. The Spy lets you look at someone's progress cards and take one.")
                .act("Dùng Gián điệp lên Bramble.", "Play the Spy on Bramble.", Want.of("progress").with("card", "spy"))
                .focus(st -> Focus.ui("card-spy"))
                .solve(st -> a("type", "progress", "card", "spy", "player", 1))
                .act("Chọn thẻ bạn muốn lấy.", "Choose the card to take.", Want.of("takeProgress"))
                .solve(st -> a("type", "takeProgress", "card", st.g.players[1].progress.get(0)))
                .act("Bạn lấy được Thương nhân. Dùng nó: đặt thương nhân lên một ô cạnh công trình của bạn.",
                        "You took the Merchant. Play it: put the merchant on a tile next to one of your buildings.",
                        Want.of("progress").with("card", "merchant"))
                .focus(st -> Focus.h(st.merchantHexes(LEARNER)).andUi("card-merchant"))
                .solve(st -> a("type", "progress", "card", "merchant", "hex", st.merchantHexes(LEARNER).get(0)))
                .info("Khi giữ thương nhân, tài nguyên của ô đó đổi với ngân hàng 2:1 và bạn được +1 điểm — cho tới khi người khác dời nó đi.",
                        "While you hold the merchant, that tile's resource trades 2:1 with the bank and you get +1 point, until someone else moves it.")
                .focus(st -> st.g.merchantHex >= 0 ? Focus.h(st.g.merchantHex) : Focus.none())
                .info("Bạn chỉ được giữ tối đa 4 thẻ tiến bộ; rút thẻ thứ 5 thì phải bỏ 1. Riêng Nhà in và Hiến pháp là thẻ điểm: lật ra ngay khi rút và không tính vào giới hạn.",
                        "You may hold at most 4 progress cards; drawing a fifth means discarding one. Printer and Constitution are point cards: revealed at once and not counted.")
                .quiz("Thẻ tiến bộ nào được dùng trước khi tung xúc xắc?", "Which progress card is played before rolling?")
                .right("Nhà giả kim", "Alchemist").opt("Gián điệp", "Spy").opt("Thương nhân", "Merchant").opt("Thuỷ lợi", "Irrigation")
                .explain("Chỉ Nhà giả kim, vì nó quyết định chính lần tung.", "Only the Alchemist, because it decides the roll itself.")
                .quiz("Bạn có Thương mại cấp 2. Xúc xắc sự kiện ra cổng Thương mại, đỏ là 4. Bạn có rút thẻ không?",
                        "You have Trade level 2. The event die shows the Trade gate and red is 4. Do you draw?")
                .right("Không, đỏ phải từ 3 trở xuống", "No, red must be 3 or less").opt("Có", "Yes")
                .opt("Có, rút 2 thẻ", "Yes, two cards").opt("Chỉ khi đang tới lượt mình", "Only on your own turn")
                .explain("Cấp 2 thì đỏ ≤ 3 mới rút. Lên cấp càng cao càng dễ rút thẻ.", "At level 2 you need red ≤ 3. Higher levels draw more often.");
    }
}
