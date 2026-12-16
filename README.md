# Hearthlands

Game dựng làng trên đảo, chơi online với bạn bè ngay trên trình duyệt (2–6 người). Luật chơi theo
bản gốc kiểu Catan cùng các bản mở rộng. Tên game và toàn bộ hình vẽ là bản riêng. Có hai giao diện,
chủ phòng chọn cho cả bàn trong sảnh chờ: **Kỳ ảo** (mặc định: tranh truyện ấm áp, nét mực, hơi hài hước) và
**Phẳng** (cozy flat illustration). Có chế độ **Hướng dẫn chơi** dạy từng chế độ qua các tình huống
dựng sẵn.

- **Backend:** Java 21 + Spring Boot (WebSocket, Jackson), build bằng Maven. Server giữ toàn bộ luật
  chơi nên client không gian lận được.
- **Frontend:** React + TypeScript + Vite, bàn cờ vẽ bằng SVG, có tiếng Việt và English.

## Chạy nhanh (chỉ cần JDK 21+)

```bash
cd server
./mvnw package                 # Windows: mvnw.cmd package
java -jar target/hearthlands.jar
```

Lần đầu `./mvnw` tự tải Maven, các thư viện Spring và Node.js (để build giao diện web vào file jar),
nên máy cần có mạng. Mở http://localhost:8080, nhập tên rồi bấm **Tạo phòng mới**, sau đó gửi link
mời (`http://.../?room=MÃ`) cho bạn bè. Đổi cổng bằng biến môi trường `PORT=9000`.

## Gửi cho bạn bè chơi qua internet

**Cách 1 — chạy trên máy bạn rồi mở đường hầm (tunnel):**

```bash
java -jar server/target/hearthlands.jar
# ở terminal khác, chọn một trong hai:
cloudflared tunnel --url http://localhost:8080      # brew install cloudflared
ngrok http 8080                                     # brew install ngrok
```

Gửi link https mà công cụ in ra (kèm `?room=MÃ`). WebSocket chạy được qua cả hai.

**Cách 2 — deploy bằng Docker** (Render, Railway, Fly.io…):

```bash
docker build -t hearthlands .
docker run -p 8080:8080 hearthlands
```

Trên Render: repo có sẵn `render.yaml` (gói free, vùng Singapore). Mở
https://render.com/deploy?repo=https://github.com/ggnohope/hearthlands (hoặc Dashboard → **New** →
**Blueprint** → chọn repo), cho Render GitHub App quyền đọc repo, bấm **Apply**. Gói free ngủ sau
~15 phút không ai vào (mở lại mất khoảng 1 phút) và không giữ phòng qua lần ngủ/deploy.

**CI/CD:** mỗi push và pull request chạy `.github/workflows/ci.yml` trên GitHub Actions: build client
(typecheck), chạy mọi test server, chạy smoke test 6 người trên file jar, rồi build Docker image và
smoke test trong giới hạn 512 MB như Render. Push lên `main` chỉ được Render deploy khi cả hai job xanh
(`autoDeployTrigger: checksPass`); job đỏ thì bản đang chạy giữ nguyên. Đừng thêm `paths-ignore` vào
workflow: commit không có check nào thì Render không deploy. Deploy giữa ván sẽ làm mất ván đang chơi.

**Thử nhanh chơi nhiều người** trên server bất kỳ (cần Node 22+): script giả làm 3 trình duyệt tạo
phòng, vào phòng, chat, bắt đầu, chơi hết vòng đặt nhà, tung xúc xắc, rồi rớt mạng và vào lại.

```bash
node scripts/smoke-multiplayer.mjs https://ten-app.onrender.com      # thêm số người ở cuối, vd 6
```

### Lưu ván

Mỗi phòng được ghi thành một file `data/rooms/MÃ.jsonl` (seed + từng hành động). Khi server khởi
động lại, các phòng được phát lại y như cũ, người chơi tự kết nối lại vào đúng ván. Đổi thư mục bằng
`DATA_DIR=/đường/dẫn`, tắt hẳn bằng `DATA_DIR=none`. Khi deploy cần gắn ổ đĩa bền vào `/app/data`
(Docker volume, volume của Fly/Railway). Gói miễn phí của Render không có ổ đĩa bền.
Phòng bỏ trống bị xoá sau 7 ngày (ván đang chơi) hoặc 1 ngày (sảnh chờ, ván đã xong).

## Phát triển

```bash
cd server && ./mvnw spring-boot:test-run   # server ở :8080, tự bơm tài nguyên cho mọi người để thử nhanh
cd client && npm install && npm run dev    # http://localhost:5173, tự proxy /ws sang :8080
```

Muốn server bình thường (không bơm tài nguyên) thì dùng `./mvnw spring-boot:run`. Cấu hình nằm trong
`server/src/main/resources/application.properties`; biến môi trường `PORT` và `DATA_DIR` vẫn dùng được.

Kiểm thử bằng `./mvnw test` trong `server/`:

- `GameSimulationTest`: chơi ngẫu nhiên qua mọi tổ hợp mở rộng, kịch bản biển và kịch bản thương nhân;
  kiểm tra không lỗi, không thất thoát lá bài, và phát lại từ file lưu ra đúng y trạng thái cũ. Mặc định
  1 ván mỗi tổ hợp, chạy dài hơn bằng `./mvnw test -Dsim.games=5`.
- `LessonsTest`: tự chơi hết mọi bài hướng dẫn bằng nước đi mẫu (và thử trả lời sai từng câu hỏi) để chắc
  không bài nào bị kẹt.
- `GameSocketHandlerTest`: bật server thật ở cổng ngẫu nhiên, nói chuyện qua WebSocket như trình duyệt.

Phía client: `npm run typecheck`.

Xem mọi ô đất, quân cờ, biểu tượng của giao diện đang chọn trên một trang: mở `/?gallery`.

## Hướng dẫn chơi

Nút **Hướng dẫn chơi** ở trang chính mở danh sách bài theo chế độ. Mỗi bài chạy trên bàn thật của
server với vài bạn chơi máy (chỉ tung xúc xắc "êm" và qua lượt, trừ khi bài cần họ làm gì đó), được
dựng sẵn đúng tình huống cần học và điều khiển sẵn xúc xắc. Bà Cú (hoặc Bác Hải Âu ở giao diện Phẳng)
giải thích, tô sáng chỗ cần bấm trên bàn và trên giao diện, chặn nước đi lạc đề kèm gợi ý, hỏi vài câu
trắc nghiệm (đáp án xáo trộn), và có nút "Làm mẫu cho tôi" nếu bí. Bài đã xong được đánh dấu.

| Chế độ | Bài |
| --- | --- |
| Luật cơ bản | Hòn đảo · Đặt nhà đầu ván · Xây dựng · Tên trộm và số 7 · Giao thương · Thẻ phát triển · Danh hiệu và chiến thắng |
| Bàn 5–6 người | Lượt xây đặc biệt |
| Biển & đảo | Thuyền và đảo mới · Mỏ vàng, dời thuyền, cướp biển · Các kịch bản (lật sương mù) |
| Hiệp sĩ & man rợ | Hàng hoá và nâng cấp thành phố · Hiệp sĩ · Tàu man rợ · Thẻ tiến bộ |
| Thương nhân: biến thể | Ngư dân · Trưởng cảng, trộm tử tế, thẻ sự kiện |
| Thương nhân: kịch bản | Sông ngòi · Đoàn lữ hành · Man rợ tấn công |

Thêm bài mới: viết một `Lesson` trong `server/src/main/java/com/hearthlands/tutorial/*Lessons.java`
(dựng thế cờ bằng `Stage`, rồi nối các bước `info` / `quiz` / `act`), thêm vào danh sách `all()` của
lớp đó, rồi chạy `./mvnw test` để `LessonsTest` thử bài.

## Giao diện (theme)

Mỗi giao diện là một thư mục trong `client/src/theme/`:

- `index.tsx` xuất một đối tượng `Theme` (xem `theme/types.ts`): bảng màu, ô đất (có nhiều biến thể
  cho mỗi loại), mọi quân cờ, cảng, sông, biểu tượng tài nguyên, nhân vật dẫn truyện.
- `theme.css` đặt các biến màu, phông, bóng đổ, chất liệu cho `html[data-theme="<id>"]`.

Muốn thêm giao diện thứ ba: chép `theme/flat` thành `theme/<id>`, vẽ lại phần muốn đổi, rồi thêm một
dòng vào `THEMES` trong `theme/index.tsx`. Phần còn lại của game chỉ gọi qua `game/art.tsx` nên không
phải sửa gì thêm.

Giao diện là một tuỳ chọn của bàn chơi (`settings.theme`), không phải của từng người:

- Chủ phòng chọn trong sảnh chờ; mọi người trong phòng thấy đổi ngay, khách chỉ xem được lựa chọn.
- Khi ván bắt đầu, giao diện giữ nguyên tới hết ván, kể cả khi ai đó tải lại trang hay vào lại.
- Bài hướng dẫn: người học chọn ở đầu menu hướng dẫn, áp dụng cho bài sắp chơi.
- Màn hình chính luôn dùng giao diện mặc định (phần tử đầu trong `THEMES`). Trình duyệt chỉ nhớ lựa chọn
  gần nhất của bạn để chọn sẵn khi bạn mở phòng mới hay vào hướng dẫn.

## Trên bàn chơi

- **Xem trước nước đi:** rê chuột lên một chỗ có thể chọn sẽ hiện mờ quân sắp đặt (làng, đường, thành phố,
  tường, hiệp sĩ, kẻ trộm…). Chỗ trống có cọc đánh dấu, quân nâng cấp được có quầng sáng và mũi tên, cạnh
  đường là vệt chấm chạy, ô đất là viền nét đứt; tất cả theo màu của bạn. Bài hướng dẫn làm tối phần còn
  lại của bàn để chỗ cần nhìn nổi lên.
- **Xem chi tiết:** dừng chuột (hoặc nhấn giữ trên điện thoại) ở ô đất, giao lộ, công trình, cảng để xem
  tài nguyên, số và xác suất ra, ai đã xây gì, giao lộ kề những số nào. Lá bài, nút xây (giá, còn thiếu
  gì), thẻ phát triển và chỉ số người chơi cũng có mô tả khi hover.
- **Tung xúc xắc:** xúc xắc lăn, các ô có số vừa ra nhấp nháy (ô bị kẻ trộm chặn nháy tối), rồi từng lá tài
  nguyên bay từ ô về người nhận: về đúng lá trong tay bạn, hoặc về hàng của người chơi khác. Số trên lá bài chỉ
  tăng khi lá bay tới. Máy đặt "giảm chuyển động" thì chỉ còn ô sáng, không có lá bay.
- **Thành phố lớn:** mỗi nhánh Hiệp sĩ & man rợ có kiểu riêng: thương mại là hội quán mái vòm vàng, chính
  trị là lâu đài có cờ hội đồng, khoa học là đài thiên văn có kính viễn vọng.
- **Âm thanh:** tiếng xúc xắc, đặt quân, nâng cấp, giao thương, kẻ trộm, man rợ, đến lượt, chiến thắng; nhạc
  nền đổi theo giai đoạn (chia đất, bình thường, man rợ sắp tới, có người sắp thắng). Tất cả tổng hợp bằng
  Web Audio (`client/src/shared/sound.ts`), không cần file âm thanh. Bật/tắt bằng hai nút loa và nốt nhạc
  (trên thanh trạng thái, trong ngăn ☰ trên điện thoại, hoặc ở trang chính).
- **Panel kéo giãn được** (máy tính): kéo mép giữa bàn cờ và cột bên phải/trái, hoặc giữa bảng người chơi
  và nhật ký; nhấp đúp để về mặc định. Kích thước được nhớ trên máy; mặc định tự lớn theo màn hình, màn
  hình to (từ ~1700 px) có lá bài và chữ lớn hơn.

## Chơi trên điện thoại

Giao diện tự chọn bố cục theo màn hình (`client/src/shared/useLayout.ts`):

- **Điện thoại dọc** (và máy tính bảng dọc): thanh trạng thái + nút ☰ ở trên, dải người chơi cuộn ngang
  (chạm vào để xem chi tiết), bàn cờ chiếm phần giữa, bài và nút xây ở dưới. Nhật ký, trò chuyện, bảng
  người chơi, tàu man rợ và cải tiến thành phố nằm trong ngăn kéo ☰ (có chấm báo tin nhắn mới).
- **Điện thoại ngang**: bàn cờ bên trái, cột điều khiển bên phải.
- Bàn cờ phóng to bằng hai ngón (hoặc nút +/−), kéo để di chuyển; vùng chạm của góc, cạnh, ô được nới rộng
  trên màn hình cảm ứng; bàn được cắt sát phần đất để không phí chỗ cho biển trống.
- Hộp thoại (bỏ bài, chọn tài nguyên, giao thương…) trượt lên từ dưới như bottom sheet; bài hướng dẫn
  thu gọn được và tự cuộn tới nút cần bấm.
- Sảnh chờ có thanh "Bắt đầu" dính ở đáy cho chủ phòng.

## Có gì trong game

| Chế độ trong sảnh chờ | Tương ứng | Nội dung |
| --- | --- | --- |
| (luôn có) | Bản gốc | Đặt 2 vòng đầu kiểu rắn, xúc xắc, trộm, bỏ bài khi ra 7, đường/làng/thành phố, thẻ phát triển, đạo quân lớn nhất, đường dài nhất (tính chặn bởi công trình đối thủ), cảng 3:1/2:1, giao thương với ngân hàng và người chơi |
| 5–6 người (tự bật khi đủ người) | 5–6 Player Extension | Bàn 30 ô, nhiều thẻ và tài nguyên hơn, lượt xây đặc biệt |
| Biển & đảo | Seafarers | Thuyền, dời thuyền mở, cướp biển, mỏ vàng, tuyến thương mại tính cả thuyền. 5 kịch bản: Đến vùng đất mới, Bốn hòn đảo, Đảo sương mù (lật ô khi xây tới), Băng qua sa mạc, Thế giới mới (sinh ngẫu nhiên) |
| Hiệp sĩ & man rợ | Cities & Knights | Hàng hoá, 3 nhánh cải tiến 5 cấp, đô thị (metropolis), hiệp sĩ 3 cấp (kích hoạt, thăng cấp, di chuyển, đuổi trộm, đánh bật hiệp sĩ yếu hơn), tàu man rợ và xúc xắc sự kiện, tường thành, đủ 54 thẻ tiến bộ |
| Ngư dân, Trưởng cảng, Tên trộm tử tế, Thẻ sự kiện | Traders & Barbarians | Hồ nước + ngư trường + thẻ cá + chiếc ủng cũ; thưởng trưởng cảng; không cướp người ít điểm; rút thẻ thay xúc xắc kèm 8 sự kiện |
| Kịch bản thương nhân | Traders & Barbarians | **Sông ngòi** (cầu, vàng, giàu nhất/nghèo nhất), **Đoàn lữ hành** (ốc đảo, bỏ phiếu len/lúa dẫn lạc đà), **Man rợ tấn công** (man rợ đổ bộ, hiệp sĩ trên đường, tù binh, bộ 26 thẻ riêng) |

Các bản mở rộng bật/tắt tự do và kết hợp được với nhau. Ba kịch bản thương nhân chơi với bản gốc
(kể cả 5–6 người) và các biến thể. Điểm để thắng tự tính theo lựa chọn, chủ phòng có thể chỉnh.

Giao thương: người đang tới lượt mời được tất cả hoặc một người; người khác mời hoặc trả giá với
người đang tới lượt. Đồng ý một lời mời gửi riêng cho mình thì đổi ngay.

Khi một lá bài hay tình huống cần người chơi chọn (bỏ bài, Gián điệp, Đám cưới, hiệp sĩ rút lui, thành
phố bị cướp phá…), người đó có một khoảng thời gian (mặc định 90 giây, chỉnh trong sảnh). Hết giờ,
hoặc người đó rời mạng quá 15 giây, server chọn hộ để cả bàn không bị kẹt.

### Những chỗ còn khác luật gốc

- Bản đồ các kịch bản Biển & đảo là bản phỏng theo, không chép y bản in; cảng nằm ở vùng xuất phát.
- Đoàn lữ hành: thay bước "các bên đa số thoả thuận vị trí" bằng: nhiều phiếu nhất chọn, hoà thì người
  vừa hết lượt chọn.
- Man rợ tấn công: tỉ lệ 26 thẻ (14 Phong tước, 4 Hiệp sĩ đen, 4 Phản bội, 4 Âm mưu) do mình chọn;
  hiệp sĩ còn đứng ở lâu đài cuối lượt tự bước ra cạnh trống gần nhất.
- Vàng chỉ dùng để mua tài nguyên (2 vàng = 1 lá, 2 lần mỗi lượt), chưa đổi được qua cảng.
- Thẻ sự kiện (trừ "Láng giềng tốt") tự giải quyết; chưa có kịch bản "Traders & Barbarians" gốc và luật 2 người.
- Kịch bản thương nhân chưa kết hợp được với Biển & đảo / Hiệp sĩ & man rợ.
- Không có bot cho ván thật (bạn chơi máy chỉ có trong bài hướng dẫn).

## Cấu trúc

```
Dockerfile                      build client + server trong Docker, chạy bằng JRE
.github/workflows/ci.yml        CI: build, test, smoke test; Render chỉ deploy khi xanh
render.yaml                     cấu hình deploy Render (Blueprint)
scripts/smoke-multiplayer.mjs   thử nhanh nhiều người chơi qua WebSocket trên server thật
client/                         web client (React + TypeScript + Vite), build ra client/dist/
  src/main.tsx                  điểm vào
  src/app/                      App: chọn màn hình, áp giao diện của bàn
  src/features/home/            trang chính
  src/features/lobby/           sảnh chờ, tuỳ chọn của chủ phòng
  src/features/game/            bàn cờ SVG, bảng điều khiển, hộp thoại, luật hiển thị, panel kéo giãn
  src/features/tutorial/        menu bài học, thẻ hướng dẫn (Coach)
  src/shared/                   kết nối WebSocket, i18n, kiểu dữ liệu, bố cục màn hình, âm thanh, tooltip
  src/theme/                    các giao diện (fantasy, flat), art.tsx, ThemePicker, trang /?gallery
server/                         Spring Boot (Maven: pom.xml, mvnw)
  src/main/java/com/hearthlands/
    HearthlandsApplication.java khởi động Spring, chọn nơi lưu phòng
    game/                       Board, MapGen, Game (toàn bộ luật), GameView, Stage (dựng thế cờ cho bài học)
    lobby/                      Lobby, Room, TutorialRoom, Store (lưu sự kiện), Json, Connection
    tutorial/                   khung bài học và nội dung bài (song ngữ)
    web/                        WebSocket /ws, cache cho file tĩnh
  src/main/resources/application.properties
  src/test/java/com/hearthlands/
    game/                       GameSimulationTest (+ Simulate: người chơi ngẫu nhiên)
    tutorial/                   LessonsTest
    web/                        GameSocketHandlerTest
    DevHearthlandsApplication   server dev có bơm tài nguyên (spring-boot:test-run)
```

`./mvnw package` build client bằng frontend-maven-plugin rồi chép `client/dist` vào
`static/` trong jar; bản build không được commit.

Mọi nước đi hợp lệ do server tính (`legal` trong `GameView`), client chỉ hiển thị và gửi lựa chọn,
nên luật chỉ nằm ở một chỗ.
