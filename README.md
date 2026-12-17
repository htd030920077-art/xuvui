# Xu Vui — Kho mini game trên GitHub Pages

Giao diện tiếng Việt: **Trang chủ · Bạn bè · Ví tiền · Tôi**. Trang chủ mở hai trò chơi độc lập qua `#farm` và `#mine`.

## Mỏ khoáng sản

- **Triển khai** trên GitHub Pages như trước. Với database đã có, cập nhật toàn bộ [Firestore Rules](firestore.rules) rồi tải lại trang. Bản mới dùng thêm `miners`, `minerNames`, `minerChat` và `minerTrades`. Tên thợ mỏ duy nhất, tìm theo tên chính xác không phân biệt chữ hoa thường. Người dùng Google đã xác minh có thể trò chuyện và tìm tên. Chỉ hiển thị 40 tin mới nhất. Bộ lọc tên và liên kết theo mẫu có thể bỏ sót cách viết lách luật.
- **Chơi thử** khi chưa kết nối Firestore hoặc chạy Node/SQLite. Trình duyệt lưu riêng lượt thử trên thiết bị. Xu thử không chuyển vào ví hoặc sang tài khoản Google. Quầy Quặng của tài khoản Firestore có hai nút chuyển xu giữa mỏ và ví. Số dư mỏ phục vụ mua sắm và trao đổi. Chỉ xu trong ví mới dùng được cho lệnh rút.
- **Điều khiển** bằng cần tròn hoặc phím mũi tên. Để đào, nhấn một trong bốn nút vàng, dùng W A S D hoặc chạm khối sáng sát nhân vật. Khi vào mỏ, trình duyệt sẽ thử mở toàn màn hình và khóa ngang. Nếu bị chặn, khung điều khiển tự xoay khi màn hình dọc. Nút Trang chủ quay về kho mini game. Bật âm thanh tùy chọn ở Trại & chat. Phím cách hoặc Đánh khi đứng cạnh quái. Sát thương cuốc gỗ, sắt, kim cương lần lượt là 100, 150, 250. Nhện cắn mất 20 máu. Mở quầy hoặc balo tạm dừng chiến đấu. Hết máu hồi sinh tại trại, giữ đồ.
- **Đuốc** được tặng 20 cây một lần cho tài khoản mới hoặc khi tài khoản cũ vào phòng lần đầu. Đuốc tặng không chiếm ô balo. Dùng hết thì mua thêm tại Đồ dùng với giá 20 xu/cây. Nhấn Đặt đuốc trong hầm. Mỗi cây sáng bốn bước theo đường đi, dừng ở vách, không thu hồi được. Ánh sáng trời giảm chậm theo độ sâu, giảm nhanh khi rẽ. Vẫn thấy đường hầm khi tối, chỉ thấy quặng khi có mặt lộ ra.
- **Giftcode**. Sau khi cập nhật Rules, đăng nhập Google ở [trang quản trị](public/admin-firebase.html) với UID trùng trường `adminUid` trong `chickenFarmSettings/config`. Có thể giữ `withdrawalsEnabled` là `false`. Chọn mã 6–24 chữ cái A–Z và chữ số hoặc sinh mã ngẫu nhiên, nhập số xu mỏ mỗi tài khoản và giới hạn lượt nhận rồi xác nhận tổng ngân sách. Có thể khóa và mở lại mã, không thể đổi thưởng, tăng lượt hoặc dùng lại tên mã. Mỗi tài khoản có thể nhận một lần ở nút Giftcode trong mỏ. Giao dịch ghi đồng thời số dư, bộ đếm `mineGifts/{code}` và biên nhận `claims/{uid}`. Mã có giá trị thật nên ưu tiên mã ngẫu nhiên, giới hạn ngân sách và chỉ chia sẻ cho người nhận.
- **Địa hình** rộng 40 ô, sâu 170 tầng. Tầng 170 là đá nền không phá được. 13 hang 5 × 4 và 6.500 khối có thể đào, gồm 5.200 đá, 520 đồng, 390 sắt, 227 vàng, 130 kim cương và 33 Rainbow. Người phá khối cuối nhận 20 xu. Cuốc sắt đào cả sắt và vàng. Có thể lên thẳng kim cương.
- **Máy chủ** gồm 30 phòng Firestore dùng chung dịch vụ, mỗi phòng tối đa 20 tài khoản. Mỗi người chọn một phòng. Chỗ được gia hạn mỗi 35 giây, có thể sử dụng lại sau 90 giây mất liên lạc. Người chơi đăng nhập khác có thể xem mã UID trong danh sách thành viên. Vị trí và tên nhân vật được chia sẻ trong phòng. Trò chuyện chung giữa các phòng.
- **Làm mới** đồng loạt vào phút 00, 20 và 40 theo giờ máy chủ. Nhân vật trở về trại, giữ xu và balo. Đường hầm và đuốc đã đặt của lượt trước hết hiệu lực. Mỗi phòng lưu 13 vùng trong `mineRooms/{room}/layers`. Giao dịch đào hoặc đặt đuốc cập nhật cả vùng và tài khoản. Rules V9 đối chiếu thời gian, vật phẩm và ô đã đào. Tài khoản cũ giữ tên và đồ, bản đồ cá nhân cũ được thay bằng bản đồ chung khi vào phòng.
- **Bản đồ** đánh dấu năm quầy. Chọn quầy để bật chỉ đường. Cài đặt lưu độ sáng, tay đào, kích thước nút, phím di chuyển, FPS, mức đồ họa, âm thanh và âm lượng trên thiết bị. Đổi máy chủ trong Cài đặt.
- **Balo** xếp chồng theo loại, mỗi mẫu trang phục tối đa một món, đồ đang mặc vẫn chiếm ô. Thưởng tốc độ trang phục cộng dồn tối đa 12%, kể cả bộ kim cương gồm bốn món +4%. Chỉ đủ bộ cùng chất liệu mới tăng máu. Hạ một khối tiêu tốn 0,4–0,9 điểm no và 0,5 nước. Di chuyển tốn 0,1 nước, đánh tốn 0,12 no và 0,25 nước.
- **Trung gian** cho đổi một phụ kiện đã tháo lấy xu hoặc một phụ kiện khác. Bên có giá thấp phải đạt ít nhất 50% bên cao. Gửi đề nghị là xác nhận của người bán. Khi bên kia đồng ý, máy chủ bắt đầu tính 10 giây. Cả hai được hủy trước khi khớp. Khi một bên đang mở mỏ, ứng dụng yêu cầu Firestore khớp cả hai trong cùng giao dịch. Nếu cả hai thoát, yêu cầu chờ tới khi một người trở lại. Không giữ chỗ hay trừ trước. Thiếu đồ, xu hoặc ô trống thì cần thử lại hoặc hủy.
- **Giới hạn vận hành** cần kiểm tra trước khi mở rộng. 600 là số chỗ theo thiết kế. Chưa thử tải 600 máy thật. Gói Spark không đủ cho 600 người chơi liên tục. Ví dụ, nếu 600 người mỗi người đào 10 khối/phút thì riêng việc ghi vùng và balo đã cần 12.000 lượt ghi/phút, chưa tính cập nhật vị trí, đọc dữ liệu và gia hạn chỗ. Kiểm tra hạn mức và chi phí Firestore, thử tải trước khi mở đông người. Vị trí do máy khách gửi, quái vật, chiến đấu và chỉ số sinh tồn xử lý riêng trên từng thiết bị. Rules không xác minh toàn bộ đường đi hoặc chống bot. Nên giữ rút tiền đóng khi thử nghiệm và bổ sung kiểm soát gian lận phía máy chủ trước khi chi trả tiền thật.


## Nuôi gà

- Tài khoản mới được tặng đúng 1 gà cấp 0, 1 ổ đẻ và 1 chỗ đặt ổ. Không cần nạp tiền.
- Mỗi gà có chu kỳ **60 phút** riêng kể từ lúc nhận/mua. Trứng vẫn tích lũy khi rời trang; mỗi trứng thu hoạch được **2 xu**.
- Gà mới: **100 xu**. Ổ mới: **500 xu**. Mỗi ổ chứa 1 gà.
- Phải **mở rộng → mua ổ → mua gà**. Mỗi lần mở rộng thêm 1 chỗ đặt ổ, tối đa 100 chỗ. Giá đầu **1.000 xu**, lần sau ×2,5 và làm tròn lên tới xu nguyên: 1.000 → 2.500 → 6.250 → 15.625 → 39.063 → 97.658… Giá tiếp theo luôn tính từ giá đã làm tròn của lần trước.
- Chọn từng gà trong shop để nâng cấp. Cấp mặc định 0, tối đa cấp 5:

| Cấp | Trứng / 60 phút | Giá nâng từ cấp trước |
|---|---:|---:|
| 0 | 3 | Gà mới 100 xu / gà chào mừng miễn phí |
| 1 | 6 | 3.000 xu |
| 2 | 12 | 9.000 xu |
| 3 | 24 | 27.000 xu |
| 4 | 48 | 81.000 xu |
| 5 | 96 | 405.000 xu |

Giá lần cuối 405.000 xu dùng đúng bảng giá được yêu cầu (khác quy luật ×3 trước đó). Khi nâng, các chu kỳ đã đủ 60 phút được tính theo cấp cũ và giữ lại trứng. Phần thời gian của chu kỳ đang chạy được giữ nguyên; năng suất mới áp dụng cho lần đẻ tiếp theo. Nâng cấp không tự đổi trứng thành xu.

100 xu = 10 VNĐ (10 xu = 1 VNĐ). Rút ngân hàng từ **2.000 VNĐ**, theo **bội số 2.000 VNĐ**. Mỗi 2.000 VNĐ cần 20.000 xu. Rút tiền là yêu cầu duyệt và chuyển khoản thủ công; không tích hợp tự chuyển khoản.

## Bật game thật trên GitHub Pages bằng Firestore

Không cần VPS hoặc máy chủ Node cho phương án này. Giao diện gọi **Firebase Authentication + Cloud Firestore** trong dự án `xuvui-9175f`. Việc cho phép thu trứng, mua, nâng cấp, mở rộng và rút được kiểm tra bằng `firestore.rules` trên máy chủ Firebase. Chỉ sửa JavaScript hoặc đồng hồ thiết bị không thể tự cộng số dư hợp lệ.

**Chủ dự án phải hoàn tất hai bước bên ngoài kho mã:**

1. Trong [Firebase Console → Firestore Database](https://console.firebase.google.com/project/xuvui-9175f/firestore), tạo cơ sở dữ liệu **Cloud Firestore**, database ID `(default)`, Standard edition / Production mode. Firestore là dịch vụ riêng, không phải Realtime Database cũ. Chọn vị trí phù hợp trước khi tạo.
2. Mở tab **Rules**, dán toàn bộ nội dung [firestore.rules](firestore.rules) rồi **Publish**. Có thể dùng [trang hướng dẫn và nút sao chép](public/setup-firestore.html) sau khi cập nhật website. Nếu dự án đã có dữ liệu Firestore khác, cần đối chiếu và hợp nhất quy tắc trước; không để quy tắc `allow write: if true` bao trùm các collection game vì nó sẽ vô hiệu hóa kiểm tra bảo vệ game.

Sau khi hợp nhất bản sửa vào `main` và Pages triển khai xong, mở website, đăng nhập Google và nhấn **Vào nông trại** hoặc **Kết nối lại**. Lần kết nối đầu tạo nông trại miễn phí. Khi Firestore chưa được tạo hoặc chưa đăng quy tắc, nông trại chỉ cho xem trước cảnh 2D, còn mỏ có chế độ chơi thử tách biệt.

Firestore có hạn mức cho gói Spark; lượng đọc/ghi thực tế phụ thuộc số người chơi và hoạt động. Phiên Pages không thăm dò dữ liệu mỗi 30 giây: đồng hồ và trứng hiển thị tính từ dữ liệu đã đọc, còn giao dịch luôn được Firestore kiểm tra theo giờ máy chủ. Thu nhiều gà tạo giao dịch riêng cho từng gà; nếu mất mạng giữa chừng, các gà đã thu vẫn được ghi nhận, phần còn lại có thể thu sau. Nút kết nối lại cần mạng.

Các collection game mới: `chickenFarms/{uid}`, `chickenFarms/{uid}/events`, `chickenFriends/{referrer}/users`, `chickenWithdrawals`, `chickenFarmSettings/config`. Không đọc/ghi Realtime Database cũ. Không tự chuyển mật khẩu, số dư, gà hoặc nhiệm vụ từ hệ thống cũ hay SQLite sang Firestore. Không trộn số dư của hai backend.

### Đăng toàn bộ Rules V9 bằng Cloud Shell

Trong [Cloud Shell](https://shell.cloud.google.com/cloudshell/editor?cloudshell_git_repo=https%3A%2F%2Fgithub.com%2Fhtd030920077-art%2Fxuvui.git&cloudshell_git_branch=main&cloudshell_workspace=.&project=xuvui-9175f) đã mở thư mục dự án, chạy `node rules.mjs publish` bằng tài khoản Google có quyền quản lý Rules. Lệnh sử dụng phiên Google Cloud hiện có, không yêu cầu dán mã đăng nhập Firebase CLI. Chọn Authorize nếu Google yêu cầu. Không chia sẻ đường dẫn đăng nhập hay mã ủy quyền.

Lệnh thay toàn bộ Rules Firestore mặc định của `xuvui-9175f`. Nếu có ứng dụng khác dùng chung Firestore, đối chiếu và hợp nhất quy tắc trước. Công cụ lưu bản cũ vào `~/xu-vui-rules-*.json`, kiểm tra biên dịch qua Firebase Rules API và đọc lại nội dung sau khi đăng. Lưu bản sao ra khỏi phiên Cloud Shell tạm thời. Khi cần khôi phục, chọn phiên bản trước trong lịch sử Rules trên Firebase Console hoặc dùng nội dung cũ trong `source.files` của bản sao lưu. Lệnh không chỉnh dữ liệu hay bật chi trả. Kiểm tra bản đang dùng trong Firebase Console bằng hai dấu hiệu ở đầu và cuối tệp `XU VUI V9` và `XU VUI V9 END`.

## Google Authentication

[Firebase Authentication → Sign-in method](https://console.firebase.google.com/project/xuvui-9175f/authentication/providers): bật **Google**, chọn email hỗ trợ và lưu. Trong **Authentication → Settings → Authorized domains**, thêm `htd030920077-art.github.io`; thêm tên miền riêng nếu đang dùng. Chỉ nhập hostname. `localhost` cần thêm riêng nếu thử Google trên máy cá nhân.

Cấu hình web công khai nằm ở `public/firebase-config.js`. Không đưa client secret, khóa quản trị hoặc service-account private key vào frontend. Người chơi chọn tài khoản trong cửa sổ Google; không nhập mật khẩu Google vào Xu Vui. Firebase khôi phục phiên khi tải lại; đăng xuất tại **Tôi**. Trên điện thoại nên mở bằng Chrome/Safari và cho phép popup đăng nhập nếu bị chặn.

## Mở rút tiền và quản trị Firestore

Mặc định rút tiền **đóng** cho tới khi chủ trang đã bố trí nguồn chi trả và người duyệt.

1. Lấy **UID** của tài khoản Google quản trị tại Firebase Authentication → Users (hoặc mã nhà nông trên trang **Tôi** khi dùng Firestore).
2. Trong Firestore → Data, tạo collection `chickenFarmSettings`, document ID `config` với `adminUid` (kiểu string, đúng UID trên) và `withdrawalsEnabled` (kiểu boolean, ban đầu `false`). Chỉ Firebase Console / Admin SDK có quyền ghi cấu hình này; trình duyệt người chơi không thể tự cấp quyền quản trị.
3. Khi đã sẵn sàng chi trả, đổi `withdrawalsEnabled` thành `true` trong Console. Người chơi tải lại website để nhận trạng thái mới.
4. Mở [trang duyệt Firebase](public/admin-firebase.html), đăng nhập đúng Google quản trị. Trang liệt kê 200 lệnh gần nhất. Chuyển khoản thực tế qua ngân hàng bên ngoài ứng dụng, kiểm tra kết quả rồi nhập mã giao dịch và bấm **Đã chuyển tiền**. Nếu từ chối, nhập lý do rồi bấm **Từ chối & hoàn xu**.

Gửi lệnh tạm giữ xu và tạo trạng thái `pending`. Mỗi tài khoản chỉ có một lệnh chờ. Các thao tác xác nhận/hoàn xu được ghi cùng giao dịch Firestore và lịch sử; lệnh không thể xử lý lần hai. Không sửa tay trạng thái lệnh bằng Console, vì Console bỏ qua rules và không tự hoàn xu.

Danh mục 70 ngân hàng/ngân hàng số/chi nhánh tại Việt Nam lưu trong `public/banks.json`, lấy từ danh mục VietQR `https://api.vietqr.io/v2/banks`, đã loại ví điện tử/công ty tài chính. Cần cập nhật danh mục và danh sách mã trong rules nếu ngân hàng thay đổi. Danh mục không đồng nghĩa đã tích hợp chuyển khoản với từng ngân hàng. Liên kết giới thiệu ghi nhận bạn bè; không trả thưởng giới thiệu.

## Backend Node tùy chọn

Vẫn hỗ trợ **Node.js 24+ + SQLite** khi triển khai riêng. Khi API cùng nguồn hoạt động, frontend dùng backend Node; trên Pages khi API không có, đăng nhập Google nối Firestore. Hai backend dùng cùng bảng giá/luật hiển thị nhưng lưu dữ liệu riêng. SQLite mới tự thêm cấp gà/chỗ mở rộng và giữ số dư, trứng đã tích lũy cùng số ổ trước đó; mỗi gà cũ bắt đầu cấp 0.

```sh
cp .env.example .env
node --env-file=.env server.mjs
```

Hoặc `npm start` để dùng biến môi trường hệ thống. Mặc định `0.0.0.0:3000`. Cần ổ đĩa bền vững cho `DATABASE_PATH`, HTTPS và `COOKIE_SECURE=1` khi triển khai. Không phục vụ cả thư mục kho mã bằng máy chủ tĩnh. Sao lưu SQLite bằng backup API / `.backup`, không chỉ sao chép DB đang chạy WAL.

Node kiểm tra Firebase ID token Google (chữ ký RS256, project, issuer, thời hạn, provider, email xác minh), ánh xạ theo UID và cấp cookie HttpOnly 30 ngày. Mật khẩu tài khoản tên đăng nhập cũ dùng scrypt. Không tự liên kết tài khoản theo email và chưa thu hồi toàn bộ phiên Node khi khóa tài khoản bên Firebase.

Với Node, mở rút bằng `ADMIN_TOKEN` ngẫu nhiên ít nhất 32 ký tự + `WITHDRAWALS_ENABLED=1`; `MIN_WITHDRAW_VND=2000`. Vào `/admin` bằng khóa đó để duyệt lệnh SQLite. Trang `/public/admin-firebase.html` chỉ quản lý Firestore.

Token bot từng xuất hiện trong mã/lịch sử cũ cần được chủ trang thu hồi ở nhà cung cấp. Bản mới không dùng token đó.

## Kiểm tra

```sh
npm ci
npm test
npm run test:firestore
npm run test:e2e
```

`test:firestore` cần Java 21 và dùng project giả lập **demo-xuvui**, cổng 8787; không ghi dự án Firebase thật. Kiểm tra luật chống giả số dư/giờ đẻ, mua khi chưa mở rộng, cấp sai/giá sai, truy cập người khác, tự cấp quản trị, rút sai mức/ngân hàng, xử lý/hoàn xu lặp và dữ liệu khi đăng nhập lại.

API Node kiểm tra di chuyển schema cũ, trứng offline, nâng từng gà, giá cấp 5 và chu kỳ mới, mua/mở rộng, rút và phiên Google. Playwright dùng Chromium (`CHROMIUM_PATH` nếu cần), thử desktop/mobile, ảnh trứng trong ổ, hoạt ảnh, shop và Pages ở `/` lẫn `/xuvui/`. Google được mô phỏng trong kiểm thử tự động; cần kiểm tra OAuth và việc tạo/publish Firestore trên dự án thật sau triển khai.

## Quảng cáo

Các vị trí quảng cáo đã được chuẩn bị nhưng mặc định ẩn vì chưa có tài khoản quảng cáo/nhà tài trợ. `?ad-preview=1` chỉ xem bố cục; không phát quảng cáo hoặc tạo doanh thu. Cấu hình hiện hỗ trợ banner ảnh theo hợp đồng tài trợ trực tiếp, không phải SDK mạng quảng cáo hoặc xem video nhận tiền. Xem [ADVERTISING.md](ADVERTISING.md) về cấu hình, quy định Google liên quan xu đổi tiền và các bước xét duyệt/tích hợp đối tác thật.
