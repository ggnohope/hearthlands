/**
 * The rules of every mode, in both interface languages. Written from the server code
 * (server/src/main/java/com/hearthlands/game), which is the source of truth: every count and edge
 * case here was checked against Game.java, MapGen.java and Settings.java. Update this file whenever
 * a rule there changes.
 */
import type { Settings } from '../../shared/types';
import type { CardId } from '../game/cards';
import { PROGRESS_BY_TRACK } from '../game/cards';

export interface Txt { vi: string; en: string }
const x = (vi: string, en: string): Txt => ({ vi, en });

/** What to draw next to a component: a resource icon, a card medallion, a board piece or a track glyph. */
export type ArtRef =
  | { k: 'res'; id: string }
  | { k: 'card'; id: CardId }
  | { k: 'piece'; id: 'settlement' | 'city' | 'cityWall' | 'road' | 'ship' | 'bridge' | 'knight' | 'robber' | 'pirate' | 'camel' | 'barbarian' | 'pathKnight' | 'merchant' | 'metro' }
  | { k: 'track'; id: 'trade' | 'politics' | 'science' }
  | { k: 'dice' };

export interface Component { art: ArtRef; name: Txt; count: Txt; what: Txt }

export type ModeId = 'base' | 'big' | 'seafarers' | 'citiesKnights' | 'fishermen' | 'harbormaster' | 'friendlyRobber' | 'eventCards' | 'rivers' | 'caravans' | 'barbarianAttack';
export type Group = 'base' | 'exp' | 'tb' | 'var';

export interface ModeRules {
  id: ModeId;
  group: Group;
  title: Txt;
  summary: Txt;
  components: Component[];
  /** Card grids: development cards, or progress cards grouped by track. */
  cards?: { kind: 'dev' | 'progress'; ids: CardId[] }[];
  /** 3–6 bullets: what this mode changes (the in-game quick reference). */
  quick: Txt[];
  /** The complete rules (rules book only). */
  full: { heading: Txt; body: Txt[] }[];
  /** Questions that come up at the table (rules book only). */
  edge: { q: Txt; a: Txt }[];
  /** Tutorial mode id with lessons for this mode. */
  lesson?: string;
}

export const RULES: ModeRules[] = [
  // ============================================================================ base game
  {
    id: 'base', group: 'base', lesson: 'base',
    title: x('Luật cơ bản', 'The basics'),
    summary: x('Dựng làng trên đảo, thu tài nguyên theo xúc xắc, buôn bán và xây để là người đầu tiên đạt 10 điểm.',
      'Settle the island, collect resources by the dice, trade and build to be first to 10 points.'),
    components: [
      { art: { k: 'res', id: 'brick' }, name: x('Tài nguyên', 'Resources'), count: x('19 lá mỗi loại (24 khi 5–6 người)', '19 of each (24 with 5–6 players)'),
        what: x('Gạch (đồi), Gỗ (rừng), Len (đồng cỏ), Lúa (ruộng), Quặng (núi).', 'Brick (hills), Lumber (forest), Wool (pasture), Grain (fields), Ore (mountains).') },
      { art: { k: 'piece', id: 'settlement' }, name: x('Làng', 'Settlement'), count: x('5 mỗi người', '5 each'), what: x('1 điểm. Giá: gạch, gỗ, len, lúa.', '1 point. Costs brick, lumber, wool, grain.') },
      { art: { k: 'piece', id: 'city' }, name: x('Thành phố', 'City'), count: x('4 mỗi người', '4 each'), what: x('Nâng từ làng, 2 điểm, thu gấp đôi. Giá: 2 lúa, 3 quặng.', 'Upgrades a settlement: 2 points, double production. Costs 2 grain, 3 ore.') },
      { art: { k: 'piece', id: 'road' }, name: x('Đường', 'Road'), count: x('15 mỗi người', '15 each'), what: x('Nối công trình của bạn. Giá: gạch, gỗ.', 'Connects your buildings. Costs brick, lumber.') },
      { art: { k: 'piece', id: 'robber' }, name: x('Kẻ trộm', 'Robber'), count: x('1', '1'), what: x('Chặn ô đang đứng; dời khi ra 7 hoặc chơi Hiệp sĩ.', 'Blocks its tile; moves on a 7 or a Knight card.') },
      { art: { k: 'card', id: 'knight' }, name: x('Thẻ phát triển', 'Development cards'), count: x('25 lá (34 khi 5–6 người)', '25 cards (34 with 5–6 players)'), what: x('Giá: len, lúa, quặng.', 'Cost wool, grain, ore.') },
    ],
    cards: [{ kind: 'dev', ids: ['knight', 'vp', 'roadBuilding', 'yearOfPlenty', 'monopoly'] }],
    quick: [
      x('Đầu lượt tung 2 xúc xắc: mọi ô có số bằng tổng cho tài nguyên; làng nhận 1, thành phố nhận 2.', 'Roll two dice each turn: every tile showing the total produces; settlements take 1, cities 2.'),
      x('Ra 7: ai giữ hơn 7 lá bỏ một nửa (làm tròn xuống), rồi người tung dời trộm và cướp 1 lá.', 'On a 7: anyone holding more than 7 cards discards half (rounded down), then the roller moves the robber and steals a card.'),
      x('Làng phải cách mọi công trình khác ít nhất 2 cạnh và nối với đường của bạn.', 'A settlement must be at least two edges from any other building and touch your road.'),
      x('Đổi với ngân hàng 4:1, cảng 3:1 hoặc 2:1. Chỉ người đang tới lượt được giao thương.', 'Trade with the bank 4:1, or 3:1 / 2:1 at harbors. Every trade involves the player whose turn it is.'),
      x('Danh hiệu +2 điểm: Đường dài nhất (từ 5 đoạn), Đạo quân lớn nhất (từ 3 Hiệp sĩ).', 'Titles worth 2 points: Longest road (5+ segments), Largest army (3+ Knights).'),
      x('Chỉ thắng trong lượt của mình, khi đạt điểm mục tiêu (mặc định 10).', 'You win only on your own turn, on reaching the target (10 by default).'),
    ],
    full: [
      { heading: x('Đặt nhà đầu ván', 'Setup'), body: [
        x('Hai vòng đặt theo kiểu rắn: vòng 1 theo thứ tự, vòng 2 ngược lại. Mỗi lần đặt 1 làng và 1 đường nối với làng đó.', 'Two rounds in snake order: round one in seat order, round two reversed. Each placement is one settlement and one road touching it.'),
        x('Làng thứ hai cho ngay 1 lá cho mỗi ô tài nguyên nó chạm (mỏ vàng: tự chọn).', 'The second settlement immediately pays one card for each resource tile it touches (gold: your choice).'),
      ] },
      { heading: x('Lượt chơi', 'A turn'), body: [
        x('1) Tung xúc xắc (có thể chơi Hiệp sĩ trước khi tung). 2) Giao thương. 3) Xây và mua thẻ, theo thứ tự tuỳ ý. Bấm Kết thúc lượt khi xong.', '1) Roll (a Knight may be played before rolling). 2) Trade. 3) Build and buy cards, in any order. Press End turn when done.'),
        x('Ô có trộm không sản xuất. Ngân hàng không đủ cho mọi người lấy một loại thì không ai nhận loại đó, trừ khi chỉ một người cần: người đó nhận phần còn lại.', 'A tile with the robber produces nothing. If the bank cannot pay everyone a resource, nobody gets it, unless only one player is owed it: they take what is left.'),
      ] },
      { heading: x('Xây dựng', 'Building'), body: [
        x('Đường: nối với đường, làng hoặc thành phố của bạn; không đi xuyên qua công trình của người khác.', 'Road: extends your road, settlement or city; it cannot pass through another player’s building.'),
        x('Làng: trên giao lộ trống, cách mọi công trình ít nhất 2 cạnh, chạm đường của bạn. Thành phố: thay một làng của bạn.', 'Settlement: on a free corner, two edges from every building, touching your road. City: replaces one of your settlements.'),
        x('Hết quân thì không xây được loại đó nữa (5 làng, 4 thành phố, 15 đường).', 'When you run out of a piece you cannot build more of it (5 settlements, 4 cities, 15 roads).'),
      ] },
      { heading: x('Số 7 và kẻ trộm', 'The 7 and the robber'), body: [
        x('Ai có 8 lá trở lên bỏ một nửa, làm tròn xuống. Sau đó người tung đặt trộm lên ô đất khác ô hiện tại và lấy ngẫu nhiên 1 lá của một người có công trình cạnh ô đó.', 'Anyone with 8 or more cards discards half, rounded down. Then the roller moves the robber to a different land tile and takes a random card from a player with a building next to it.'),
        x('Không cướp được của người hết bài; ô không có ai thì không cướp.', 'Players with no cards cannot be robbed; a tile with nobody next to it steals nothing.'),
      ] },
      { heading: x('Thẻ phát triển', 'Development cards'), body: [
        x('Mỗi lượt chơi tối đa 1 thẻ, không chơi thẻ vừa mua trong lượt đó. Hiệp sĩ chơi được cả trước khi tung.', 'Play at most one card per turn, and never one bought this turn. A Knight may be played before rolling.'),
        x('Thẻ Điểm thưởng không cần chơi: tự tính vào điểm của bạn và được giữ kín tới khi thắng.', 'Victory point cards are never played: they count for you automatically and stay hidden until you win.'),
      ] },
      { heading: x('Giao thương', 'Trading'), body: [
        x('Người đang tới lượt mời tất cả hoặc một người. Người khác không tự mở giao thương được, chỉ đồng ý, từ chối hoặc trả giá lời mời gửi cho mình.', 'The player whose turn it is offers to everyone or to one player. Others cannot open a trade; they accept, decline or counter an offer meant for them.'),
        x('Ngân hàng: 4 lá giống nhau lấy 1 lá; cảng 3:1 cho mọi loại; cảng 2:1 cho đúng loại in trên cảng. Cảng chỉ dùng được khi có làng hoặc thành phố trên nó.', 'Bank: 4 matching cards for 1; a 3:1 harbor for any type; a 2:1 harbor for its own type. You need a settlement or city on the harbor.'),
        x('Hẹn giờ lời mời (chủ phòng chọn, mặc định 30 giây; luật riêng của game): hết giờ thì ai chưa trả lời coi như từ chối. Không ai đồng ý thì lời mời đóng; đã có người đồng ý thì người mời vẫn chốt được, nhưng không ai đổi ý hay trả giá thêm.', 'Offer timer (the host picks it, 30 seconds by default; a house rule): at zero, anyone who has not answered declines. With no yes the offer closes; if someone accepted, the offerer can still confirm, but nobody can change their answer or counter any more.'),
      ] },
      { heading: x('Danh hiệu và chiến thắng', 'Titles and winning'), body: [
        x('Đường dài nhất: tuyến liền nhau dài nhất từ 5 đoạn; công trình của đối thủ cắt đứt tuyến. Đạo quân lớn nhất: chơi từ 3 Hiệp sĩ.', 'Longest road: your longest continuous route of 5+ segments; an opponent’s building cuts it. Largest army: 3+ Knights played.'),
        x('Để giành danh hiệu phải vượt hẳn người đang giữ; hoà thì người giữ vẫn giữ. Người giữ tụt xuống và những người còn lại hoà nhau thì không ai giữ.', 'To take a title you must beat its holder; a tie keeps it where it is. If the holder drops and the rest are tied, nobody holds it.'),
        x('Đạt điểm mục tiêu trong lượt của mình là thắng ngay (tính cả thẻ Điểm thưởng). Đạt điểm ngoài lượt thì thắng khi tới lượt mình.', 'Reaching the target on your own turn wins at once (victory point cards included). Reaching it on someone else’s turn wins when your turn starts.'),
      ] },
    ],
    edge: [
      { q: x('Tôi có 7 lá khi ra 7, có phải bỏ không?', 'I hold exactly 7 cards on a 7. Do I discard?'), a: x('Không. Chỉ bỏ khi có từ 8 lá trở lên.', 'No. Only 8 or more cards forces a discard.') },
      { q: x('Có đặt trộm lại đúng ô cũ được không?', 'Can the robber stay where it is?'), a: x('Không, phải dời sang ô đất khác.', 'No, it must move to another land tile.') },
      { q: x('Hai người cùng có đường dài 6 và chưa ai giữ danh hiệu?', 'Two players tie at 6 and nobody holds Longest road?'), a: x('Không ai được danh hiệu cho tới khi một người vượt lên.', 'Nobody gets it until one of them pulls ahead.') },
      { q: x('Hai thẻ Hiệp sĩ trong một lượt?', 'Two Knight cards in one turn?'), a: x('Không. Mỗi lượt chỉ một thẻ phát triển, kể cả Hiệp sĩ.', 'No. One development card per turn, Knights included.') },
      { q: x('Thẻ Điểm thưởng vừa mua có tính không?', 'Does a victory point card count the turn I buy it?'), a: x('Có, điểm được tính ngay và có thể giúp bạn thắng trong lượt đó.', 'Yes, it counts at once and can win you the game that turn.') },
      { q: x('Không đủ quân làng thì còn nâng thành phố được không?', 'Out of settlements, can I still build cities?'), a: x('Được. Nâng thành phố trả lại quân làng cho bạn dùng tiếp.', 'Yes. Upgrading a settlement gives the settlement piece back to you.') },
    ],
  },

  // ============================================================================ 5–6 players
  {
    id: 'big', group: 'base', lesson: 'big',
    title: x('Bàn 5–6 người', '5–6 players'),
    summary: x('Tự bật khi có từ 5 người: bàn 30 ô, thêm tài nguyên, thêm thẻ và lượt xây đặc biệt.', 'On automatically with 5 or more players: a 30-tile board, more resources and cards, and the special building phase.'),
    components: [
      { art: { k: 'res', id: 'grain' }, name: x('Tài nguyên', 'Resources'), count: x('24 lá mỗi loại', '24 of each'), what: x('Thay cho 19 lá của bàn thường.', 'Instead of 19 at a normal table.') },
      { art: { k: 'card', id: 'knight' }, name: x('Thẻ phát triển', 'Development cards'), count: x('34 lá', '34 cards'), what: x('20 Hiệp sĩ, 5 Điểm thưởng, 3 Làm đường, 3 Năm sung túc, 3 Độc quyền.', '20 Knights, 5 victory points, 3 Road building, 3 Year of plenty, 3 Monopoly.') },
    ],
    quick: [
      x('Lượt xây đặc biệt: sau mỗi lượt, từng người khác theo thứ tự được xây và mua thẻ.', 'Special building phase: after each turn, every other player in order may build and buy cards.'),
      x('Trong lượt xây đặc biệt không được giao thương và không chơi thẻ phát triển.', 'No trading and no playing development cards during the special building phase.'),
      x('Chủ phòng có thể tắt lượt xây đặc biệt trong sảnh chờ.', 'The host can switch the special building phase off in the lobby.'),
    ],
    full: [
      { heading: x('Lượt xây đặc biệt', 'Special building phase'), body: [
        x('Khi người chơi kết thúc lượt, những người còn lại lần lượt theo chiều chơi được xây đường, làng, thành phố (hoặc thuyền, hiệp sĩ, tường tuỳ chế độ) và mua thẻ, rồi bấm Bỏ qua.', 'When a player ends their turn, each other player in turn order may build roads, settlements, cities (or ships, knights, walls depending on the mode) and buy cards, then press Pass.'),
        x('Không giao thương với người hay ngân hàng, không chơi thẻ phát triển. Thẻ mua trong lượt này chơi được từ lượt sau của bạn.', 'No trading with players or the bank, no development cards. A card bought here can be played from your next turn.'),
        x('Đạt đủ điểm trong lượt xây đặc biệt chưa thắng ngay: bạn thắng khi tới lượt mình.', 'Reaching the target during a special build does not win yet: you win when your own turn starts.'),
      ] },
    ],
    edge: [
      { q: x('Có đổi 4:1 với ngân hàng trong lượt xây đặc biệt để đủ tiền xây không?', 'Can I trade 4:1 with the bank during a special build?'), a: x('Không. Chỉ dùng bài đang có.', 'No. Only the cards you already hold.') },
    ],
  },

  // ============================================================================ seafarers
  {
    id: 'seafarers', group: 'exp', lesson: 'sea',
    title: x('Biển & đảo', 'Seas & islands'),
    summary: x('Thuyền mở đường ra biển, các đảo mới cho thêm điểm, mỏ vàng cho tài nguyên tuỳ chọn, và tàu cướp biển.', 'Ships open the sea, new islands score extra points, gold fields pay any resource, and a pirate ship roams.'),
    components: [
      { art: { k: 'piece', id: 'ship' }, name: x('Thuyền', 'Ship'), count: x('15 mỗi người', '15 each'), what: x('Giá: gỗ, len. Đi trên cạnh biển như đường đi trên đất.', 'Costs lumber, wool. Runs along sea edges the way roads run on land.') },
      { art: { k: 'piece', id: 'pirate' }, name: x('Tàu cướp biển', 'Pirate'), count: x('1', '1'), what: x('Đứng trên ô biển, chặn đóng và dời thuyền quanh đó.', 'Sits on a sea tile and blocks building and moving ships around it.') },
      { art: { k: 'res', id: 'gold' }, name: x('Mỏ vàng', 'Gold field'), count: x('tuỳ bản đồ', 'per map'), what: x('Khi ra số: chọn 1 tài nguyên bất kỳ (thành phố chọn 2).', 'When rolled: pick any resource (a city picks 2).') },
    ],
    quick: [
      x('Thuyền nối với làng/thành phố hoặc thuyền khác của bạn; đường và thuyền chỉ nối nhau tại công trình của bạn.', 'Ships extend from your settlement, city or ship; roads and ships only join at one of your buildings.'),
      x('Mỗi lượt dời được 1 thuyền ở đầu hở của tuyến, không phải thuyền vừa đóng trong lượt.', 'Once per turn you may move one ship at an open end of a route, not one built this turn.'),
      x('Ra 7 hoặc Hiệp sĩ: chọn dời trộm hoặc cướp biển trước, rồi mới chọn ô. Cướp biển cướp của người có thuyền cạnh ô đó.', 'On a 7 or a Knight: first choose robber or pirate, then pick the tile. The pirate steals from a player with a ship next to it.'),
      x('Làng đầu tiên trên mỗi đảo mới (không phải đảo xuất phát): +2 điểm, mỗi người đều được tính riêng.', 'Your first settlement on each new island (not a starting island): +2 points, for every player separately.'),
      x('Tuyến thương mại dài nhất tính cả đường lẫn thuyền.', 'The longest trade route counts roads and ships together.'),
    ],
    full: [
      { heading: x('Thuyền', 'Ships'), body: [
        x('Thuyền đặt trên cạnh có biển (kể cả bờ biển), nối với làng, thành phố hoặc thuyền của bạn. Không đóng thuyền trên cạnh của ô có tàu cướp biển.', 'A ship goes on an edge touching sea (coast included), joined to your settlement, city or ship. No ship may be built on an edge of the pirate’s tile.'),
        x('Đường chuyển sang thuyền (hay ngược lại) chỉ tại giao lộ có làng hoặc thành phố của bạn.', 'A route switches between roads and ships only at a corner with your settlement or city.'),
        x('Dời thuyền: 1 lần mỗi lượt, chỉ thuyền ở đầu hở (không kẹp giữa công trình và thuyền khác), không phải thuyền đóng trong lượt này, không cạnh ô cướp biển; đặt tới cạnh hợp lệ khác như khi đóng mới.', 'Moving a ship: once per turn, only a ship at an open end (not between a building and another ship), not built this turn, not next to the pirate; it moves to any edge where it could be built.'),
      ] },
      { heading: x('Đảo và điểm thưởng', 'Islands and bonuses'), body: [
        x('Đảo nơi bạn đặt nhà đầu ván là đảo xuất phát. Làng đầu tiên của bạn trên mỗi đảo khác cho +2 điểm (tuỳ kịch bản).', 'Islands where you placed your setup buildings are your starting islands. Your first settlement on each other island earns +2 points (depending on the scenario).'),
        x('Mỏ vàng: mỗi làng chọn 1 tài nguyên, thành phố chọn 2. Vàng không phải lá bài nên không bị cướp hay tính vào giới hạn 7.', 'Gold field: each settlement picks 1 resource, a city 2. Gold is never a card, so it cannot be stolen or count against the 7-card limit.'),
      ] },
      { heading: x('Kịch bản', 'Scenarios'), body: [
        x('Đến vùng đất mới (14 điểm): đảo chính và các đảo nhỏ, +2 cho làng đầu tiên trên mỗi đảo mới.', 'New shores (14 points): a main island with small islands around it; +2 for your first settlement on each new island.'),
        x('Bốn hòn đảo (13 điểm): bốn hoặc sáu đảo ngang nhau, đặt nhà đầu ván ở đâu cũng được, +2 cho mỗi đảo lạ.', 'Four islands (13 points): four or six equal islands, set up anywhere, +2 for each foreign island.'),
        x('Đảo sương mù (12 điểm): biển phía đông bị sương che. Xây cạnh ô sương sẽ lật ô; ô đất cho người lật 1 lá (vàng: tự chọn). Không có thưởng đảo.', 'Fog islands (12 points): fog hides the eastern sea. Building next to a fog tile turns it over; a land tile pays its finder one card (gold: their choice). No island bonus.'),
        x('Băng qua sa mạc (14 điểm): dải sa mạc chia đôi đảo chính; vùng bên kia và các đảo nhỏ mỗi nơi +2.', 'Through the desert (14 points): a desert strip splits the main island; the far side and each small island are worth +2.'),
        x('Thế giới mới (12 điểm): quần đảo sinh ngẫu nhiên mỗi ván, đặt nhà ở đâu cũng được, +2 cho mỗi đảo lạ.', 'New world (12 points): a random archipelago each game, set up anywhere, +2 for each foreign island.'),
        x('Chơi chung với Hiệp sĩ & man rợ: điểm mục tiêu cộng thêm 2.', 'Combined with Knights & barbarians: the target goes up by 2.'),
      ] },
    ],
    edge: [
      { q: x('Ra 7 khi có cướp biển: có phải chọn trộm hay cướp biển trước không?', 'A 7 with the pirate in play: do I choose robber or pirate first?'),
        a: x('Có. Hiện hộp chọn Dời trộm / Dời cướp biển; chọn xong chỉ các ô tương ứng sáng lên, bấm Đổi để chọn lại. Chỉ một quân dời được thì bỏ qua bước chọn.', 'Yes. A choice appears (Move the robber / Move the pirate); only that piece’s tiles light up afterwards, and Change goes back. If only one piece can move, the choice is skipped.') },
      { q: x('Dời thuyền có cắt đứt tuyến của tôi không?', 'Can moving a ship break my route?'), a: x('Chỉ thuyền ở đầu hở mới dời được, nên tuyến giữa hai công trình không bao giờ bị cắt.', 'Only a ship at an open end may move, so a route between two buildings is never cut.') },
      { q: x('Thuyền cạnh ô cướp biển có dời đi được không?', 'Can a ship next to the pirate move away?'), a: x('Không. Thuyền trên cạnh ô cướp biển bị khoá cho tới khi cướp biển rời đi.', 'No. Ships on the pirate tile’s edges are stuck until the pirate leaves.') },
      { q: x('Cả hai người cùng lập làng trên một đảo mới thì sao?', 'Two players settle the same new island?'), a: x('Mỗi người đều được +2 cho làng đầu tiên của mình ở đó.', 'Each gets +2 for their own first settlement there.') },
    ],
  },

  // ============================================================================ cities & knights
  {
    id: 'citiesKnights', group: 'exp', lesson: 'ck',
    title: x('Hiệp sĩ & man rợ', 'Knights & barbarians'),
    summary: x('Thành phố thu hàng hoá để nâng 3 nhánh cải tiến; hiệp sĩ giữ đảo trước tàu man rợ; thẻ tiến bộ thay thẻ phát triển. Thắng ở 13 điểm.',
      'Cities collect commodities to raise three improvement tracks; knights defend the island from the barbarian ship; progress cards replace development cards. 13 points to win.'),
    components: [
      { art: { k: 'res', id: 'paper' }, name: x('Hàng hoá', 'Commodities'), count: x('12 lá mỗi loại', '12 of each'),
        what: x('Thành phố trên rừng cho 1 gỗ + 1 giấy, đồng cỏ 1 len + 1 vải, núi 1 quặng + 1 tiền xu. Đồi và ruộng vẫn cho 2 lá thường.', 'A city on forest gives 1 lumber + 1 paper, pasture 1 wool + 1 cloth, mountains 1 ore + 1 coin. Hills and fields still give 2 resources.') },
      { art: { k: 'track', id: 'science' }, name: x('Cải tiến thành phố', 'City improvements'), count: x('3 nhánh × 5 cấp', '3 tracks × 5 levels'),
        what: x('Cấp n tốn n hàng hoá: Thương mại = vải, Chính trị = tiền xu, Khoa học = giấy. Cần ít nhất 1 thành phố.', 'Level n costs n commodities: Trade = cloth, Politics = coin, Science = paper. Needs at least one city.') },
      { art: { k: 'piece', id: 'metro' }, name: x('Đô thị', 'Metropolis'), count: x('3 (mỗi nhánh 1)', '3 (one per track)'), what: x('+2 điểm, không bao giờ bị man rợ cướp phá.', '+2 points, never pillaged by the barbarians.') },
      { art: { k: 'piece', id: 'knight' }, name: x('Hiệp sĩ', 'Knight'), count: x('2 mỗi cấp mỗi người (cấp 1–3)', '2 per level each (levels 1–3)'),
        what: x('Xây: len + quặng. Kích hoạt: lúa. Thăng cấp: len + quặng (cấp 3 cần Pháo đài).', 'Build: wool + ore. Activate: grain. Promote: wool + ore (level 3 needs the Fortress).') },
      { art: { k: 'piece', id: 'cityWall' }, name: x('Tường thành', 'City wall'), count: x('tối đa 3 mỗi người', 'up to 3 each'), what: x('Giá 2 gạch, dưới một thành phố: +2 lá giới hạn khi ra 7.', 'Costs 2 brick, under a city: +2 to your hand limit on a 7.') },
      { art: { k: 'piece', id: 'barbarian' }, name: x('Tàu man rợ', 'Barbarian ship'), count: x('7 bước', '7 steps'), what: x('Mỗi mặt tàu của xúc xắc sự kiện tiến 1 bước; tới bước 7 thì tấn công.', 'Each ship face on the event die moves it one step; at step 7 it attacks.') },
      { art: { k: 'dice' }, name: x('Xúc xắc sự kiện', 'Event die'), count: x('3 mặt tàu, 3 mặt màu', '3 ship faces, 3 coloured faces'), what: x('Mặt màu + xúc xắc đỏ quyết định ai rút thẻ tiến bộ.', 'A coloured face plus the red die decides who draws progress cards.') },
      { art: { k: 'card', id: 'spy' }, name: x('Thẻ tiến bộ', 'Progress cards'), count: x('54 lá (18 mỗi nhánh)', '54 cards (18 per track)'), what: x('Giữ tối đa 4 lá; Nhà in và Hiến pháp tính điểm ngay khi rút.', 'Hold up to 4; Printer and Constitution score as soon as they are drawn.') },
    ],
    cards: [
      { kind: 'progress', ids: [...PROGRESS_BY_TRACK.science] },
      { kind: 'progress', ids: [...PROGRESS_BY_TRACK.trade] },
      { kind: 'progress', ids: [...PROGRESS_BY_TRACK.politics] },
    ],
    quick: [
      x('Nhà đầu ván thứ hai là thành phố. Không có thẻ phát triển; thẻ tiến bộ rút theo xúc xắc sự kiện.', 'Your second setup building is a city. No development cards; progress cards come from the event die.'),
      x('Mặt màu + xúc xắc đỏ ≤ cấp + 1 của nhánh đó: rút 1 thẻ nhánh ấy (cần cấp 1 trở lên).', 'Coloured face and red die ≤ your level + 1 in that track: draw one card of that track (level 1 or higher needed).'),
      x('Cấp 3 mở năng lực: Nhà buôn (hàng hoá 2:1), Pháo đài (hiệp sĩ cấp 3), Cống nước (không thu gì thì chọn 1 tài nguyên). Cấp 4 đầu tiên: đô thị.', 'Level 3 unlocks: Trading house (commodities 2:1), Fortress (level-3 knights), Aqueduct (take a resource when a roll gives you nothing). First to level 4: the metropolis.'),
      x('Man rợ tấn công: sức man rợ = số thành phố; sức thủ = hiệp sĩ đang kích hoạt. Thua: người góp ít nhất mất 1 thành phố. Thắng: người góp nhiều nhất được 1 điểm Người bảo vệ.', 'Barbarian attack: barbarian strength = number of cities; defence = active knights. A loss costs the weakest contributor a city; a win gives the strongest a Defender point.'),
      x('Trộm ngủ tới lần man rợ đầu tiên: ra 7 vẫn bỏ bài nhưng không dời trộm.', 'The robber sleeps until the first barbarian attack: a 7 still forces discards, but the robber does not move.'),
      x('Tường thành: mỗi cái +2 lá giới hạn khi ra 7; mất khi thành phố bị cướp phá.', 'City walls: each adds 2 to the hand limit on a 7; lost when the city is pillaged.'),
    ],
    full: [
      { heading: x('Xúc xắc và sản xuất', 'Dice and production'), body: [
        x('Mỗi lượt tung xúc xắc đỏ, vàng và xúc xắc sự kiện. Tổng đỏ + vàng cho sản xuất như thường; xúc xắc sự kiện được xử lý trước sản xuất.', 'Each roll uses the red, yellow and event dice. Red + yellow produce as usual; the event die is resolved before production.'),
        x('Mặt tàu: tàu man rợ tiến 1 bước, tới bước 7 thì tấn công ngay. Mặt màu: theo thứ tự từ người tung, ai có cấp ≥ 1 ở nhánh đó và xúc xắc đỏ ≤ cấp + 1 thì rút 1 thẻ nhánh đó. Hết bộ bài thì không rút.', 'Ship face: the barbarian ship moves a step and attacks at once on step 7. Coloured face: in turn order from the roller, everyone with level ≥ 1 in that track and red die ≤ level + 1 draws a card of that track. An empty deck gives nothing.'),
      ] },
      { heading: x('Cải tiến và đô thị', 'Improvements and metropolises'), body: [
        x('Lên cấp n tốn n hàng hoá của nhánh, chỉ khi có ít nhất 1 thành phố. Mất thành phố cuối cùng vẫn giữ cấp đã có nhưng không lên cấp được cho tới khi có lại thành phố.', 'Raising a track to level n costs n of its commodity and needs at least one city. Losing your last city keeps your levels, but you cannot raise them until you own a city again.'),
        x('Người đầu tiên lên cấp 4 một nhánh đặt đô thị lên một thành phố thường (+2 điểm). Người khác lên cấp 5 trước chủ đô thị thì giành lấy. Đã cấp 5 thì không ai lấy được nữa.', 'The first to reach level 4 in a track puts its metropolis on one of their plain cities (+2 points). Another player reaching level 5 before the owner takes it over. At level 5 nobody can take it.'),
        x('Không còn thành phố thường để đặt (mọi thành phố đã là đô thị) thì không nhận đô thị khi lên cấp.', 'With no plain city to put it on (all your cities are metropolises already), you do not receive it when you level up.'),
      ] },
      { heading: x('Hiệp sĩ', 'Knights'), body: [
        x('Hiệp sĩ đặt trên giao lộ trống chạm đường của bạn. Mỗi cấp tối đa 2 hiệp sĩ. Hiệp sĩ chặn tuyến đường dài của đối thủ và chiếm chỗ đặt làng.', 'A knight goes on a free corner touching your road, at most two per level. Knights cut opponents’ road routes and take up building spots.'),
        x('Hành động (dời, đánh bật, đuổi trộm) cần hiệp sĩ đang kích hoạt và không vừa kích hoạt trong lượt; làm xong hiệp sĩ hết kích hoạt.', 'Actions (move, displace, chase the robber) need an active knight that was not activated this turn; afterwards it is inactive.'),
        x('Dời theo đường của bạn tới giao lộ trống. Đánh bật: tới chỗ hiệp sĩ đối thủ yếu hơn; hiệp sĩ bị đánh bật lui theo đường của chủ nó tới chỗ trống chủ nó chọn, không có chỗ thì bị loại.', 'Move along your roads to a free corner. Displace: move onto a weaker opposing knight; it retreats along its owner’s roads to a free spot of their choice, or is removed if there is none.'),
        x('Đuổi trộm: hiệp sĩ cạnh ô có trộm dời trộm đi (sau lần man rợ đầu tiên).', 'Chase the robber: a knight next to the robber’s tile moves the robber away (after the first barbarian attack).'),
        x('Mỗi lượt thăng cấp một hiệp sĩ nhiều nhất 1 lần; cấp 3 cần Pháo đài (Chính trị cấp 3).', 'Each knight can be promoted at most once per turn; level 3 needs the Fortress (Politics level 3).'),
      ] },
      { heading: x('Man rợ tấn công', 'Barbarian attack'), body: [
        x('Sức man rợ = tổng số thành phố trên bàn (kể cả đô thị). Sức thủ = tổng cấp các hiệp sĩ đang kích hoạt của mọi người.', 'Barbarian strength = all cities on the board (metropolises included). Defence = the summed levels of every active knight.'),
        x('Thủ ≥ man rợ: người góp nhiều nhất duy nhất nhận 1 điểm Người bảo vệ (còn 6 lá); hoà thì mỗi người hoà rút 1 thẻ tiến bộ tuỳ nhánh.', 'Defence ≥ barbarians: the single strongest contributor takes a Defender point (6 available); on a tie each tied player draws a progress card of their choice.'),
        x('Thủ < man rợ: người góp ít nhất (chỉ xét người có thành phố thường) mất 1 thành phố, xuống thành làng; hoà thì mỗi người mất 1. Người chỉ có đô thị hoặc không có thành phố được miễn.', 'Defence < barbarians: the weakest contributor among players with a plain city loses one, which becomes a settlement; ties each lose one. Players with only metropolises or no cities are immune.'),
        x('Sau trận, tàu về đầu đường và mọi hiệp sĩ hết kích hoạt.', 'Afterwards the ship returns to the start and every knight becomes inactive.'),
      ] },
      { heading: x('Tường thành', 'City walls'), body: [
        x('Giá 2 gạch, chỉ dưới thành phố, mỗi thành phố 1 tường, tối đa 3 tường trên bàn. Thẻ Kỹ sư xây 1 tường miễn phí.', 'Costs 2 brick, only under a city, one per city, at most 3 on the board. The Engineer builds one for free.'),
        x('Mỗi tường cho giữ thêm 2 lá khi ra 7 (3 tường: 13 lá). Tường không cộng sức thủ và không có điểm.', 'Each wall lets you keep 2 more cards on a 7 (3 walls: 13 cards). Walls add no defence and no points.'),
        x('Thành phố bị cướp phá thì tường bị phá theo; tường về kho và xây lại được.', 'A pillaged city loses its wall; the wall returns to your supply and can be rebuilt.'),
      ] },
      { heading: x('Thẻ tiến bộ', 'Progress cards'), body: [
        x('Chơi trong lượt của mình sau khi tung (Nhà giả kim: trước khi tung), bao nhiêu lá tuỳ ý. Giữ tối đa 4 lá; rút lá thứ 5 thì bỏ 1 lá tuỳ chọn.', 'Play them on your turn after rolling (Alchemist: before rolling), as many as you like. Hold at most 4; drawing a fifth makes you discard one of your choice.'),
        x('Nhà in và Hiến pháp không vào tay: +1 điểm ngay khi rút và không bị lấy mất.', 'Printer and Constitution never enter your hand: +1 point the moment they are drawn, and they cannot be taken.'),
      ] },
    ],
    edge: [
      { q: x('Tường thành có giúp chống man rợ không?', 'Do city walls help against the barbarians?'), a: x('Không. Sức thủ chỉ tính hiệp sĩ đang kích hoạt. Tường chỉ nâng giới hạn bài khi ra 7.', 'No. Defence counts only active knights. Walls only raise your hand limit on a 7.') },
      { q: x('Sau đợt man rợ, tường thành có mất không?', 'Does a wall survive a barbarian attack?'), a: x('Chỉ mất khi chính thành phố có tường bị cướp phá. Có nhiều thành phố thì bạn chọn thành phố bị phá, nên giữ được thành phố có tường. Tường dưới đô thị luôn an toàn.', 'It is lost only if its own city is pillaged. With several cities you choose which one falls, so you can keep the walled one. A wall under a metropolis is always safe.') },
      { q: x('Bị giành đô thị thì tường có mất không?', 'Losing a metropolis to a rival: is the wall lost?'), a: x('Không. Chỉ mảnh đô thị chuyển đi; thành phố và tường vẫn của bạn.', 'No. Only the metropolis moves; your city and its wall stay.') },
      { q: x('Ra 7 trước lần man rợ đầu tiên thì sao?', 'A 7 before the first barbarian attack?'), a: x('Vẫn bỏ bài (có tính tường), nhưng không dời trộm và không cướp. Giám mục và đuổi trộm cũng bị khoá.', 'Discards still happen (walls count), but the robber does not move and nobody is robbed. Bishop and chasing are locked too.') },
      { q: x('Người không có thành phố có bị tính là góp ít nhất không?', 'Is a player without cities the weakest contributor?'), a: x('Không. Họ được miễn và không được xét; người góp ít nhất kế tiếp có thành phố thường chịu thay.', 'No. They are immune and skipped; the next weakest player with a plain city suffers instead.') },
      { q: x('Tôi cao nhất bàn ở một nhánh, sao ra cổng nhánh đó mà không được thẻ?', 'I lead a track, so why did its gate give me no card?'), a: x('Cao nhất bàn không quyết định thẻ. Chỉ so xúc xắc đỏ với cấp của bạn: cấp 1 cần đỏ 1–2, cấp 2 cần 1–3, … cấp 5 luôn được. Cấp 1 mà đỏ ra 3 trở lên thì không rút. Bảng cải tiến ghi sẵn mức đỏ cần cho từng nhánh.', 'Leading does not matter. Only the red die is compared with your level: level 1 needs red 1–2, level 2 needs 1–3, … level 5 always draws. At level 1 a red 3 or higher gives nothing. The improvements panel shows the red range for each track.') },
      { q: x('Man rợ thắng: tôi góp 2, một người góp 1, hai người góp 0. Ai mất thành phố?', 'Barbarians win: I gave 2, one player gave 1, two gave 0. Who loses a city?'), a: x('Chỉ hai người góp 0 (nếu họ có thành phố thường). Không cần đủ sức để thắng: chỉ người góp ít nhất bị phá, người góp nhiều hơn an toàn dù cả bàn thua.', 'Only the two who gave 0 (if they have a plain city). Nobody needs to match the barbarians alone: only the weakest contributors are pillaged, everyone above them is safe even though Catan lost.') },
      { q: x('Nhà ngoại giao có gỡ được đường dẫn tới hiệp sĩ không?', 'Can the Diplomat remove a road leading to a knight?'), a: x('Không, nếu hiệp sĩ cùng màu đứng ở đầu đường đó: đường có hiệp sĩ, nhà hay đường cùng màu ở cả hai đầu thì không cụt. Hiệp sĩ của người khác không giữ được đường.', 'Not if a knight of the road’s colour stands at its end: a road with a road, building or knight of its colour at both ends is not open. Another player’s knight does not hold it.') },
      { q: x('Hai hiệp sĩ cấp 2 hoà nhau, có đánh bật được không?', 'Can a level-2 knight displace another level 2?'), a: x('Không. Chỉ đánh bật được hiệp sĩ cấp thấp hơn.', 'No. Only a weaker (lower-level) knight can be displaced.') },
      { q: x('Cống nước có tác dụng khi ra 7 không?', 'Does the Aqueduct work on a 7?'), a: x('Không. Ra 7 không có sản xuất nên Cống nước không kích hoạt.', 'No. A 7 produces nothing, so the Aqueduct does not trigger.') },
      { q: x('Chơi cùng Biển & đảo: trước lần man rợ đầu có dời cướp biển được không?', 'With Seas & islands: can the pirate move before the first attack?'),
        a: x('Có (luật riêng của game; luật gốc không nói). Chỉ trộm ngủ, cướp biển vẫn dời được.', 'Yes (a house rule; the rulebook is silent). Only the robber sleeps; the pirate can still move.') },
      { q: x('Bị cướp phá khi đã đặt đủ 5 làng?', 'Pillaged while all 5 settlements are on the board?'), a: x('Thành phố vẫn xuống làng (luật riêng của game), tạm thành 6 làng; bạn không xây làng mới cho tới khi nâng một làng lên thành phố.', 'The city still becomes a settlement (a house rule), leaving you six; you cannot build another settlement until you upgrade one.') },
    ],
  },

  // ============================================================================ traders variants
  {
    id: 'fishermen', group: 'var', lesson: 'tbv',
    title: x('Ngư dân', 'Fishermen'),
    summary: x('Hồ nước và ngư trường cho thẻ cá; đổi cá lấy lợi ích. Coi chừng chiếc ủng cũ.', 'A lake and fishing grounds give fish tokens to spend on favours. Beware the old boot.'),
    components: [
      { art: { k: 'res', id: 'fish' }, name: x('Thẻ cá', 'Fish tokens'), count: x('11 thẻ 1 cá, 10 thẻ 2 cá, 8 thẻ 3 cá', '11 one-fish, 10 two-fish, 8 three-fish'), what: x('Bốc khi hồ hoặc ngư trường ra số.', 'Drawn when the lake or a fishing ground rolls.') },
      { art: { k: 'res', id: 'fish' }, name: x('Chiếc ủng cũ', 'Old boot'), count: x('1', '1'), what: x('Người giữ cần thêm 1 điểm để thắng.', 'Its holder needs one more point to win.') },
    ],
    quick: [
      x('Ngư trường ra số của nó: công trình ở hai đầu cạnh bốc cá (làng 1, thành phố 2). Hồ ra khi tổng là 2, 3, 11 hoặc 12.', 'A fishing ground rolls on its number: buildings at either end of its edge draw fish (settlement 1, city 2). The lake pays on 2, 3, 11 or 12.'),
      x('Đổi cá trong lượt: 2 = đuổi trộm khỏi bàn, 3 = cướp 1 tài nguyên, 4 = lấy 1 tài nguyên từ ngân hàng, 5 = xây 1 đường miễn phí, 7 = 1 thẻ phát triển (thẻ tiến bộ nếu có Hiệp sĩ & man rợ).', 'Spend fish on your turn: 2 = remove the robber, 3 = steal a resource, 4 = take a resource from the bank, 5 = a free road, 7 = a development card (a progress card with Knights & barbarians).'),
      x('Cá không phải lá bài: không tính giới hạn 7 và không bị cướp. Trả dư không thối lại.', 'Fish are not cards: they do not count toward the 7-card limit and cannot be stolen. Overpaying gives no change.'),
    ],
    full: [
      { heading: x('Bốc cá', 'Fishing'), body: [
        x('Mỗi ngư trường nằm trên một cạnh bờ biển có số riêng. Hồ nước (không có trộm) cho cá khi tổng 2, 3, 11, 12 tới mọi công trình quanh hồ.', 'Each fishing ground sits on a coastal edge with its own number. The lake (never robbed) pays every building around it on 2, 3, 11 and 12.'),
        x('Bộ cá hết thì xáo lại cá đã dùng.', 'When the fish pile runs out, spent fish are shuffled back in.'),
      ] },
      { heading: x('Chiếc ủng cũ', 'The old boot'), body: [
        x('Trong túi cá có 1 chiếc ủng cũ lẫn giữa 29 thẻ cá. Lần bốc trúng ủng thì bạn nhận chiếc ủng thay cho thẻ cá đó.', 'The fish pile hides one old boot among 29 fish tokens. A draw that turns up the boot gives you the boot instead of that fish.'),
        x('Người giữ ủng cần thêm 1 điểm để thắng: bàn chơi tới 10 điểm thì bạn cần 11. Ủng không trừ điểm, chỉ dời đích của bạn xa thêm 1.', 'Its holder needs one more point to win: at a 10-point table you need 11. The boot takes no points away; it moves your finish line one point further.'),
        x('Muốn bỏ ủng: trong lượt của mình, sau khi tung xúc xắc, bấm Tặng chiếc ủng và chọn một người có điểm công khai bằng hoặc cao hơn bạn. Không tốn gì, người nhận không được từ chối.', 'To get rid of it: on your turn, after rolling, press Give the boot and pick a player with as many public points as you or more. It costs nothing and they cannot refuse.'),
        x('Ủng ở lại tới hết ván, không bao giờ quay về túi cá. Người nhận cũng tặng tiếp được theo đúng điều kiện đó, nên ủng thường trôi về phía người dẫn đầu; người đang dẫn một mình thì không tặng được cho ai.', 'The boot stays in play to the end and never goes back into the fish pile. Whoever holds it can pass it on under the same condition, so it drifts toward the leader; a player alone in the lead has nobody to give it to.'),
      ] },
    ],
    edge: [
      { q: x('Đuổi trộm khỏi bàn rồi ra 7 thì sao?', 'The robber was removed, then a 7 is rolled?'), a: x('Trộm quay lại: người tung đặt nó lên ô đất bất kỳ như thường.', 'It comes back: the roller places it on any land tile as usual.') },
      { q: x('Thẻ phát triển mua bằng cá có chơi ngay được không?', 'Can a development card bought with fish be played at once?'), a: x('Không, như thẻ mua thường: từ lượt sau.', 'No, like any bought card: from your next turn.') },
      { q: x('Sao thẻ người chơi hiện 6 cá mà ô cá trong tay tôi hiện 9?', 'Why does my player card show 6 fish while my hand shows 9?'), a: x('Thẻ người chơi đếm số thẻ cá (ai cũng thấy). Mỗi thẻ có 1–3 cá và chỉ chủ thẻ biết, nên ô cá trong tay bạn hiện tổng số cá: 6 thẻ có thể là 9 cá. Đổi cá tính theo tổng cá.', 'The player card counts fish tokens, which everyone can see. Each token holds 1–3 fish and only its owner knows, so the fish slot in your hand shows the total: 6 tokens can hold 9 fish. Spending uses the total.') },
      { q: x('Thành phố bốc 2 thẻ cá và một lần trúng ủng?', 'A city draws 2 fish and one draw is the boot?'), a: x('Ủng thay cho đúng 1 thẻ đó; lần bốc còn lại vẫn ra cá.', 'The boot replaces that one token; the other draw still gives a fish.') },
      { q: x('So điểm để tặng ủng có tính thẻ Điểm thưởng đang giấu không?', 'Do hidden victory point cards count when comparing points to give the boot?'), a: x('Không: chỉ so điểm công khai của hai người. Thẻ giấu vẫn tính khi xét thắng.', 'No: only the two players’ public points are compared. Hidden cards still count toward winning.') },
      { q: x('Đang giữ ủng mà đủ 10 điểm (tính cả thẻ giấu) thì có thắng trong lượt này được không?', 'You hold the boot and have 10 points (hidden cards included). Can you still win this turn?'), a: x('Được, nếu có người để tặng: ví dụ bạn 8 điểm công khai + 2 thẻ Điểm thưởng, tặng ủng cho người có từ 8 điểm công khai trở lên; đích của bạn về lại 10 và bạn thắng ngay.', 'Yes, if someone can take it: say you show 8 points and hold 2 victory point cards; give the boot to a player showing 8 or more, your target drops back to 10 and you win at once.') },
      { q: x('Tặng ủng ngoài lượt hoặc trước khi tung xúc xắc?', 'Give the boot off-turn or before rolling?'), a: x('Không: chỉ trong lượt của mình, sau khi tung và khi không còn việc phải làm trước (như dời trộm).', 'No: only on your own turn, after rolling, once nothing else must be done first (such as moving the robber).') },
    ],
  },
  {
    id: 'harbormaster', group: 'var', lesson: 'tbv',
    title: x('Trưởng cảng', 'Harbormaster'),
    summary: x('+2 điểm cho người có nhiều điểm cảng nhất.', '+2 points for the most harbor points.'),
    components: [],
    quick: [
      x('Làng trên cảng = 1 điểm cảng, thành phố trên cảng = 2. Cần ít nhất 3 điểm cảng.', 'A settlement on a harbor scores 1 harbor point, a city 2. At least 3 are needed.'),
      x('Hoà thì người đang giữ vẫn giữ. Điểm mục tiêu tăng thêm 1.', 'A tie keeps the current holder. The target goes up by 1.'),
    ],
    full: [], edge: [],
  },
  {
    id: 'friendlyRobber', group: 'var', lesson: 'tbv',
    title: x('Tên trộm tử tế', 'Friendly robber'),
    summary: x('Trộm không được đặt cạnh người chỉ có 2 điểm hoặc ít hơn.', 'The robber cannot be placed next to players with 2 points or fewer.'),
    components: [],
    quick: [
      x('Ô chạm công trình của người có từ 2 điểm công khai trở xuống thì không đặt trộm được.', 'Tiles touching a building of a player with 2 public points or fewer are off-limits to the robber.'),
      x('Nếu mọi ô đều bị cấm thì được đặt ở bất kỳ ô nào.', 'If every tile is off-limits, any tile may be used.'),
    ],
    full: [], edge: [],
  },
  {
    id: 'eventCards', group: 'var', lesson: 'tbv',
    title: x('Thẻ sự kiện', 'Event cards'),
    summary: x('Rút thẻ thay cho tung xúc xắc: số ra đều hơn, kèm 8 sự kiện bất ngờ.', 'Draw a card instead of rolling: numbers come up more evenly, with 8 surprise events.'),
    components: [
      { art: { k: 'dice' }, name: x('Bộ thẻ sự kiện', 'Event deck'), count: x('36 lá', '36 cards'), what: x('Mỗi lá là một cặp xúc xắc; 8 lá (không phải số 7) có thêm sự kiện.', 'Each card is one pair of dice; 8 of them (never a 7) carry an event.') },
    ],
    quick: [
      x('Còn 5 lá trở xuống thì xáo lại cả bộ.', 'With 5 or fewer cards left, the whole deck is reshuffled.'),
      x('Dịch bệnh xảy ra lúc sản xuất (thành phố thu như làng); các sự kiện khác xảy ra sau sản xuất.', 'Epidemic applies during production (cities produce like settlements); other events happen after production.'),
    ],
    full: [
      { heading: x('8 sự kiện', 'The 8 events'), body: [
        x('Năm bội thu: mọi người chọn 1 tài nguyên. Dịch bệnh: thành phố chỉ thu như làng.', 'Plentiful year: everyone picks a resource. Epidemic: cities produce like settlements.'),
        x('Láng giềng tốt: ai có bài tặng người bên trái 1 lá tuỳ chọn. Giải đấu: người mạnh nhất (nhiều Hiệp sĩ đã chơi; Hiệp sĩ & man rợ: sức hiệp sĩ đang kích hoạt) chọn 1 tài nguyên, hoà thì đều được.', 'Good neighbours: everyone with cards gives one of their choice to the left. Tournament: the strongest (most Knights played; with Knights & barbarians, active knight strength) picks a resource; all tied players do.'),
        x('Lợi thế giao thương: chủ Đường dài nhất lấy ngẫu nhiên 1 lá của người nhiều bài nhất. Biển lặng: người có nhiều công trình trên cảng nhất chọn 1 tài nguyên (hoà thì đều được).', 'Trade advantage: the Longest road holder takes a random card from the player with the most cards. Calm sea: the player with the most buildings on harbors picks a resource (all tied players do).'),
        x('Tương thân: người dẫn đầu duy nhất tặng người cuối duy nhất 1 lá ngẫu nhiên. Xung đột: chủ Đạo quân lớn nhất (Hiệp sĩ & man rợ: sức hiệp sĩ cao nhất duy nhất) lấy ngẫu nhiên 1 lá của người nhiều bài nhất.', 'Neighbourly help: the single leader gives the single last player a random card. Conflict: the Largest army holder (with Knights & barbarians, the single strongest knight force) takes a random card from the player with the most cards.'),
      ] },
    ],
    edge: [],
  },

  // ============================================================================ traders scenarios
  {
    id: 'rivers', group: 'tb', lesson: 'tbs',
    title: x('Sông ngòi', 'Rivers'),
    summary: x('Hai dòng sông, cầu và vàng. Giàu nhất +1 điểm, nghèo nhất −2 điểm. Chơi với bản gốc.', 'Two rivers, bridges and gold coins. Wealthiest +1 point, poorest −2. Played with the base game.'),
    components: [
      { art: { k: 'piece', id: 'bridge' }, name: x('Cầu', 'Bridge'), count: x('3 mỗi người', '3 each'), what: x('Giá 2 gạch + 1 gỗ, chỉ ở chỗ bắc cầu, nối đường của bạn; +3 vàng.', 'Costs 2 brick + 1 lumber, only on bridge sites, joined to your road; +3 gold.') },
      { art: { k: 'res', id: 'gold' }, name: x('Vàng', 'Gold coins'), count: x('không giới hạn', 'unlimited'), what: x('2 vàng = 1 tài nguyên, tối đa 2 lần mỗi lượt.', '2 gold = 1 resource, up to twice per turn.') },
    ],
    quick: [
      x('+1 vàng cho mỗi làng chạm ô có sông và mỗi đường dọc sông (không phải chỗ bắc cầu); cầu +3 vàng.', '+1 gold for each settlement touching a river tile and each road along a river (not a bridge site); a bridge gives +3.'),
      x('Nhiều vàng nhất duy nhất (> 0): +1 điểm. Mọi người hoà nhau ở mức ít vàng nhất (kể cả 0): −2 điểm.', 'Most gold, alone and above 0: +1 point. Everyone tied for the least gold (zero included): −2 points.'),
      x('Vàng không phải lá bài: không bị cướp, không tính giới hạn 7.', 'Gold is not a card: it cannot be stolen and does not count toward the 7-card limit.'),
    ],
    full: [], edge: [
      { q: x('Đầu ván ai cũng 0 vàng thì sao?', 'Everyone has 0 gold at the start?'), a: x('Tất cả hoà ở mức thấp nhất nên đều bị −2, cho tới khi có người có vàng.', 'All are tied for the least, so everyone is at −2 until someone earns gold.') },
    ],
  },
  {
    id: 'caravans', group: 'tb', lesson: 'tbs',
    title: x('Đoàn lữ hành', 'Caravans'),
    summary: x('Ốc đảo giữa đảo; bỏ phiếu bằng len/lúa để dẫn lạc đà. Thắng ở 12 điểm. Chơi với bản gốc.', 'An oasis in the middle; vote with wool and grain to lead the camels. 12 points to win. Played with the base game.'),
    components: [
      { art: { k: 'piece', id: 'camel' }, name: x('Lạc đà', 'Camels'), count: x('22', '22'), what: x('Đi thành 3 đoàn từ ốc đảo ra.', 'Travel out from the oasis in three caravans.') },
    ],
    quick: [
      x('Sau lượt nào người chơi xây làng hoặc thành phố, mọi người bỏ phiếu: mỗi lá len hoặc lúa là 1 phiếu, lá đã bỏ mất luôn.', 'After a turn in which the player built a settlement or city, everyone votes: each wool or grain is one vote, and spent cards are lost.'),
      x('Nhiều phiếu nhất duy nhất chọn chỗ đặt lạc đà tiếp theo; hoà hoặc không ai bỏ phiếu thì người vừa hết lượt chọn.', 'The single highest bidder places the next camel; on a tie or no votes, the player who just ended their turn does.'),
      x('Đường dọc lạc đà tính gấp đôi cho Đường dài nhất. Làng/thành phố có 2 lạc đà kề bên: +1 điểm.', 'Roads along camels count double for Longest road. A settlement or city with 2 camels beside it: +1 point.'),
    ],
    full: [], edge: [
      { q: x('Hai đoàn gặp nhau thì sao?', 'Two caravans meet?'), a: x('Cả hai dừng lại tại đó.', 'Both stop there.') },
    ],
  },
  {
    id: 'barbarianAttack', group: 'tb', lesson: 'tbs',
    title: x('Man rợ tấn công', 'Barbarian attack'),
    summary: x('Man rợ đổ bộ bờ biển, hiệp sĩ từ lâu đài ra giải phóng. 2 tù binh = 1 điểm. Thắng ở 12 điểm.', 'Barbarians land on the coast and knights ride out from the castle to free it. 2 prisoners = 1 point. 12 points to win.'),
    components: [
      { art: { k: 'piece', id: 'barbarian' }, name: x('Man rợ', 'Barbarians'), count: x('30', '30'), what: x('3 man rợ trên một ô bờ biển chiếm ô đó.', '3 barbarians on a coastal tile conquer it.') },
      { art: { k: 'piece', id: 'pathKnight' }, name: x('Hiệp sĩ đường', 'Road knights'), count: x('6 mỗi người', '6 each'), what: x('Đứng trên cạnh đất, đi tối đa 3 bước (5 bước tốn 1 lúa) mỗi lượt.', 'Stand on land edges and walk up to 3 steps (5 for one grain) per turn.') },
      { art: { k: 'res', id: 'gold' }, name: x('Vàng', 'Gold coins'), count: x('không giới hạn', 'unlimited'), what: x('2 vàng = 1 tài nguyên, tối đa 2 lần mỗi lượt.', '2 gold = 1 resource, up to twice per turn.') },
    ],
    quick: [
      x('Không có trộm. Ra 7: bỏ bài như thường, rồi người tung lấy ngẫu nhiên 1 tài nguyên của người mình chọn.', 'No robber. On a 7: discard as usual, then the roller takes a random resource from a player of their choice.'),
      x('Nhà đầu ván thứ hai là thành phố. Mỗi làng/thành phố mới: 3 lần tung khác nhau (bỏ qua 7) đổ bộ 3 man rợ lên bờ.', 'Your second setup building is a city. Each new settlement or city: three different rolls (7s ignored) land three barbarians.'),
      x('Ô bị chiếm không sản xuất, không xây được cạnh nó; công trình chỉ chạm ô bị chiếm không có điểm và mất cảng.', 'A conquered tile produces nothing and nothing can be built next to it; a building touching only conquered tiles scores nothing and loses its harbor.'),
      x('Mua thẻ = rút thẻ man rợ: Phong tước (14), Hiệp sĩ đen (4), Phản bội (4), Âm mưu (4).', 'Buying a card draws from the barbarian deck: Knighthood (14), Black knight (4), Treason (4), Intrigue (4).'),
      x('Cuối lượt: ô có nhiều hiệp sĩ trên các cạnh hơn số man rợ thì được giải phóng, chia tù binh.', 'End of turn: a tile with more knights on its edges than barbarians is freed and the prisoners shared out.'),
    ],
    full: [
      { heading: x('Thẻ man rợ', 'Barbarian cards'), body: [
        x('Phong tước: đặt 1 hiệp sĩ ở lâu đài. Hiệp sĩ đen: đặt 1 hiệp sĩ trên cạnh đất trống bất kỳ. Phản bội: +2 vàng và dời 2 man rợ. Âm mưu: bắt 1 man rợ làm tù binh (không có man rợ thì rút lá khác).', 'Knighthood: a knight at the castle. Black knight: a knight on any free land edge. Treason: +2 gold and move two barbarians. Intrigue: capture a barbarian as a prisoner (with none on the board, draw again).'),
      ] },
      { heading: x('Giải phóng bờ biển', 'Freeing the coast'), body: [
        x('Cuối lượt của mỗi người, xét từng ô bờ biển có man rợ: tổng hiệp sĩ trên 6 cạnh nhiều hơn số man rợ thì thắng. Mỗi người tham gia nhận 1 tù binh; không đủ chia thì tung xúc xắc, cao nhất nhận trước, ai không có được 3 vàng. Tù binh dư về người nhiều hiệp sĩ nhất (hoà thì tung xúc xắc, người thua được 3 vàng).', 'At the end of every turn, each coastal tile with barbarians is checked: more knights on its six edges than barbarians wins. Each involved player takes one prisoner; with too few to go round, the dice decide and anyone left without one gets 3 gold. A spare prisoner goes to the most knights (a tie is rolled off, the loser gets 3 gold).'),
        x('Sau trận, xúc xắc chọn một cặp cạnh đối nhau: hiệp sĩ ở đó về nhà và chủ nhận 3 vàng. Hiệp sĩ không được đứng lại ở lâu đài khi hết lượt: tự bước ra cạnh trống gần nhất.', 'Afterwards a die picks a pair of opposite edges: knights there go home and their owners get 3 gold. Knights may not stay on the castle at the end of a turn: they step to the nearest free edge.'),
      ] },
    ],
    edge: [],
  },
];

/** The mode tab ids that apply to a table, in the order the rules are read. */
export function activeModes(s: Settings, players: number): ModeId[] {
  const tb = s.seafarers || s.citiesKnights ? 'none' : s.tbScenario;
  const on: Record<ModeId, boolean> = {
    base: true,
    big: players >= 5,
    seafarers: s.seafarers,
    citiesKnights: s.citiesKnights,
    fishermen: s.fishermen,
    harbormaster: s.harbormaster,
    friendlyRobber: s.friendlyRobber,
    eventCards: s.eventCards,
    rivers: tb === 'rivers',
    caravans: tb === 'caravans',
    barbarianAttack: tb === 'barbarianAttack',
  };
  return RULES.filter((m) => on[m.id]).map((m) => m.id);
}

export const ruleOf = (id: ModeId) => RULES.find((m) => m.id === id)!;
export const GROUPS: { id: Group; label: string }[] = [
  { id: 'base', label: 'rules.groupBase' },
  { id: 'exp', label: 'rules.groupExp' },
  { id: 'tb', label: 'rules.groupTb' },
  { id: 'var', label: 'rules.groupVar' },
];
