# Xu Vui · Mỏ khoáng sản V10

Trò chơi 2D tiếng Việt trên [GitHub Pages](https://htd030920077-art.github.io/xuvui/). Đăng nhập Google để đặt tên thợ mỏ, giữ balo và dùng các tính năng cộng đồng. Khách có thể đào thử trên một trình duyệt. Xu thử không chuyển vào tài khoản hay đổi tiền được.

## Chơi một mình và chơi cùng bạn bè

- **Vào mỏ** mở mỏ của chính bạn. Mỗi mỏ có 40 cột và 170 tầng. Sau mỗi 20 phút theo đồng hồ máy chủ, mọi người trở về trại, địa hình và đuốc trên đất được làm mới. Balo, trang bị và tiền vẫn thuộc từng người.
- **Bạn bè** cho phép tìm theo tên thợ mỏ, gửi lời mời, đồng ý, từ chối, thu hồi hoặc hủy kết bạn. Khi hai bên đã kết bạn, dùng **Nhắn tin**, **Mời vào mỏ** hoặc **Vào mỏ**. Chỉ người trong cặp bạn bè được đọc hội thoại qua ứng dụng. Tin cũ vẫn lưu trên Firestore và hiển thị lại nếu hai người kết bạn lại.
- Mỏ có tối đa **5 người kể cả chủ**. Bạn bè có thể vào trực tiếp khi chủ đang ở mỏ riêng và còn chỗ. Lời mời được đánh dấu trong 5 phút. Chọn **Cộng đồng → Về mỏ riêng** để rời nhóm. Khi chủ rời đi, khách tự về mỏ của mình. Mất mạng có thể giữ chỗ tới 90 giây.
- Mọi người trong nhóm thấy vị trí, đường hầm và đuốc chung. Khi hai người cùng đào một ô, Firestore chỉ chấp nhận một lượt nhận quặng. Quái vật, máu, đói và khát được mô phỏng riêng trên máy.
- **Sảnh cộng đồng** có tối đa 100 chỗ. Tin chung cách nhau ít nhất 5 giây dù rời rồi vào lại. Chat chỉ có chữ, tối đa 100 ký tự, chặn liên kết. Sau 5 phút không thao tác trong sảnh, người chơi mất chỗ và trở về giao diện mỏ. Khi đóng trình duyệt đột ngột, phiên cũ hết hạn và chỗ đó có thể được dùng lại.
- **Trao đổi** yêu cầu cả hai cùng ở sảnh. Chọn tên người nhận và trang bị đã tháo, đổi lấy xu mỏ hoặc trang bị khác. Giá trị bên thấp hơn phải đạt ít nhất 50% bên kia. Sau khi đồng ý, cả hai có 10 giây để hủy. Rời sảnh làm đề nghị đó hết hiệu lực.

## Đào và bán quặng

Dùng nút tròn hoặc phím mũi tên để đi. Nhấn các nút đào, WASD hoặc chạm khối liền kề. Đặt đuốc để soi đường. Mỗi tài khoản nhận 20 đuốc một lần. Hang chưa tới và quặng chưa lộ có hình đá. Ánh sáng yếu dần khi đi sâu hoặc rẽ ngang. Mở **Trại** để xem cách chơi, **Bản đồ** để tìm NPC, **Cài đặt** để đổi phím, đồ họa và âm thanh.

| Khoáng sản | Xu khi bán | Tầng sớm nhất |
| --- | ---: | ---: |
| Đá | 1 cho 3 khối | 1 |
| Đồng | 6 | 14 |
| Sắt | 9 | 40 |
| Vàng | 13 | 130 |
| Kim cương | 20 | 150 |
| Rainbow (7 màu) | 3.000 | 162 |

Khoảng một phần tư lượt mỏ có một vị trí Rainbow tiềm năng ở tầng 162–169. Nếu trùng hang thì không có khối đó. Giá mới áp dụng cả cho Rainbow có sẵn trong balo. Tầng 170 là đá nền. Người đào khối cuối trong 6.500 khối nhận 20 xu.

## Cập nhật trên GitHub Pages

1. Sử dụng dự án Firebase `xuvui-9175f` với Cloud Firestore `(default)`, Google Authentication và tên miền Pages được phép.
2. Dùng cùng một phiên bản cho mã Pages và [firestore.rules](firestore.rules). Khi hợp nhất vào `main`, đăng ngay Rules V10 theo hướng dẫn dưới đây. Nếu dùng Firebase Console, thay toàn bộ nội dung trong **Firestore Database → Rules** rồi nhấn **Publish**. [Trang hỗ trợ trên điện thoại](https://htd030920077-art.github.io/xuvui/public/setup-firestore.html) cho phép sao chép sau khi Pages cập nhật.
3. Tải lại, đăng nhập và kiểm tra bằng hai tài khoản khác nhau. Kiểm tra mục Bạn bè, gửi tin, đổi mỏ và đào cùng nhau. GitHub Pages không tự đăng Firestore Rules.

Game gà đã đóng. Dữ liệu cũ trong `chickenFarms` được giữ để bảo toàn ví và lịch sử. Tài khoản mới chỉ tạo ví. Mỏ dùng `miners`, `minerNames`, `mineParties`, `mineLinks`, `mineLobby`, `minerChat`, `minerChatLimits`, `minerTrades` và `mineGifts`. Chỗ trong sảnh và nhóm là dữ liệu Firestore, không cần tạo máy chủ ảo riêng.

Theo dõi chi phí trên Firebase, đặc biệt là lượt đọc do đồng bộ danh sách sảnh và vị trí. Giới hạn 100 chỗ không bảo đảm tải thực tế trên gói Spark. Cần kiểm thử tải trước khi mở rộng. Địa hình tính bằng mã phía trình duyệt nên việc che quặng chủ yếu phục vụ trải nghiệm chơi. Rules kiểm tra giao dịch, thời gian và đường đào. Cần bổ sung cơ chế chống tự động hóa và đối soát độc lập trước khi trả tiền thật.

### Đăng toàn bộ Rules V10 bằng Cloud Shell

Trong [Cloud Shell](https://shell.cloud.google.com/cloudshell/editor?cloudshell_git_repo=https%3A%2F%2Fgithub.com%2Fhtd030920077-art%2Fxuvui.git&cloudshell_git_branch=main&cloudshell_workspace=.&project=xuvui-9175f) đã mở thư mục dự án, chạy `node rules.mjs publish` bằng tài khoản Google có quyền quản lý Rules. Lệnh sử dụng phiên Google Cloud hiện có, không yêu cầu dán mã đăng nhập Firebase CLI. Chọn Authorize nếu Google yêu cầu. Không chia sẻ đường dẫn đăng nhập hay mã ủy quyền.

Lệnh thay toàn bộ Rules Firestore mặc định của `xuvui-9175f`. Nếu có ứng dụng khác dùng chung Firestore, đối chiếu và hợp nhất quy tắc trước. Công cụ lưu bản cũ vào `~/xu-vui-rules-*.json`, kiểm tra biên dịch qua Firebase Rules API và đọc lại nội dung sau khi đăng. Lưu bản sao ra khỏi phiên Cloud Shell tạm thời. Khi cần khôi phục, chọn phiên bản trước trong lịch sử Rules trên Firebase Console hoặc dùng nội dung cũ trong `source.files` của bản sao lưu. Lệnh không chỉnh dữ liệu hay bật chi trả. Kiểm tra bản đang dùng trong Firebase Console bằng hai dấu hiệu ở đầu và cuối tệp `XU VUI V10` và `XU VUI V10 END`.

## Google Authentication

[Firebase Authentication → Sign-in method](https://console.firebase.google.com/project/xuvui-9175f/authentication/providers): bật **Google**, chọn email hỗ trợ và lưu. Trong **Authentication → Settings → Authorized domains**, thêm `htd030920077-art.github.io`; thêm tên miền riêng nếu đang dùng. Chỉ nhập hostname. `localhost` cần thêm riêng nếu thử Google trên máy cá nhân.

Cấu hình web công khai nằm ở `public/firebase-config.js`. Không đưa client secret, khóa quản trị hoặc service-account private key vào frontend. Người chơi chọn tài khoản trong cửa sổ Google; không nhập mật khẩu Google vào Xu Vui. Firebase khôi phục phiên khi tải lại; đăng xuất tại **Tôi**. Trên điện thoại nên mở bằng Chrome/Safari và cho phép popup đăng nhập nếu bị chặn.

## Quản trị, giftcode và rút ngân hàng

100 xu tương đương 10 VNĐ. Mỗi yêu cầu rút từ 2.000 VNĐ và phải là bội số của 2.000 VNĐ. Quản trị viên phải chuyển tiền thủ công. Chỉ quản trị viên có thể tạo, giới hạn lượt dùng hoặc tạm khóa giftcode trên trang quản trị. Mỗi người nhận mỗi mã một lần.

Mặc định rút tiền **đóng** cho tới khi chủ trang đã bố trí nguồn chi trả và người duyệt.

1. Lấy **UID** của tài khoản Google quản trị tại Firebase Authentication → Users (hoặc mã tài khoản trên trang **Tôi** khi dùng Firestore).
2. Trong Firestore → Data, tạo collection `chickenFarmSettings`, document ID `config` với `adminUid` (kiểu string, đúng UID trên) và `withdrawalsEnabled` (kiểu boolean, ban đầu `false`). Chỉ Firebase Console / Admin SDK có quyền ghi cấu hình này; trình duyệt người chơi không thể tự cấp quyền quản trị.
3. Khi đã sẵn sàng chi trả, đổi `withdrawalsEnabled` thành `true` trong Console. Người chơi tải lại website để nhận trạng thái mới.
4. Mở [trang duyệt Firebase](public/admin-firebase.html), đăng nhập đúng Google quản trị. Trang liệt kê 200 lệnh gần nhất. Chuyển khoản thực tế qua ngân hàng bên ngoài ứng dụng, kiểm tra kết quả rồi nhập mã giao dịch và bấm **Đã chuyển tiền**. Nếu từ chối, nhập lý do rồi bấm **Từ chối & hoàn xu**.

Gửi lệnh tạm giữ xu và tạo trạng thái `pending`. Mỗi tài khoản chỉ có một lệnh chờ. Các thao tác xác nhận/hoàn xu được ghi cùng giao dịch Firestore và lịch sử; lệnh không thể xử lý lần hai. Không sửa tay trạng thái lệnh bằng Console, vì Console bỏ qua rules và không tự hoàn xu.

Danh mục 70 ngân hàng/ngân hàng số/chi nhánh tại Việt Nam lưu trong `public/banks.json`, lấy từ danh mục VietQR `https://api.vietqr.io/v2/banks`, đã loại ví điện tử/công ty tài chính. Cần cập nhật danh mục và danh sách mã trong rules nếu ngân hàng thay đổi. Danh mục không đồng nghĩa đã tích hợp chuyển khoản với từng ngân hàng. Mục Bạn bè tạo link ?ref=ID. Khi người nhận mở link, hệ thống tự ghi nhận theo tài khoản đang đăng nhập hoặc lưu link đến lúc đăng nhập. Mỗi tài khoản chỉ được tính một lần, người mời nhận 10 xu.

## Backend Node tùy chọn

Chế độ Node.js 24+ và SQLite phục vụ tài khoản, ví và kiểm thử cục bộ. Mỏ ở chế độ này chỉ chơi thử. Dùng GitHub Pages và Firestore cho cộng đồng. Hai môi trường lưu dữ liệu riêng.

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


Kiểm thử Firestore dùng Java 21 với dự án giả lập `demo-xuvui` tại cổng 8787. Bộ kiểm thử bao gồm tranh chỗ cuối sảnh, hết hạn phiên, quyền nhắn tin, giới hạn nhóm, đào trùng ô, trao đổi và tính toàn vẹn ví. Playwright dùng Chromium (`CHROMIUM_PATH` nếu cần) với màn hình điện thoại và máy tính. Đăng nhập và luồng giao diện cộng đồng dùng dữ liệu mô phỏng.

## Quảng cáo

Các vị trí quảng cáo đã được chuẩn bị nhưng mặc định ẩn vì chưa có tài khoản quảng cáo/nhà tài trợ. `?ad-preview=1` chỉ xem bố cục; không phát quảng cáo hoặc tạo doanh thu. Cấu hình hiện hỗ trợ banner ảnh theo hợp đồng tài trợ trực tiếp, không phải SDK mạng quảng cáo hoặc xem video nhận tiền. Xem [ADVERTISING.md](ADVERTISING.md) về cấu hình, quy định Google liên quan xu đổi tiền và các bước xét duyệt/tích hợp đối tác thật.
