# Xu Vui — Nông trại nuôi gà

Ứng dụng tiếng Việt gồm **Trang chủ · Bạn bè · Ví tiền · Tôi**, có game nông trại, shop và trang quản trị yêu cầu rút tiền. Giao diện dùng được trên điện thoại và máy tính.

## Luật chơi

- Tài khoản mới nhận đúng 1 gà mái và 1 ổ đẻ, không cần nạp tiền.
- Mỗi gà đẻ 5 trứng sau mỗi giờ đầy đủ tính từ thời điểm nhận/mua. Trứng tích lũy khi ngoại tuyến. Thu hoạch: 2 xu/trứng.
- Gà mái: 100 xu. Ổ đẻ: 500 xu. Quy ước: mỗi ổ chứa 1 gà, tối đa 100 ổ.
- **100 xu = 10 VNĐ** (10 xu = 1 VNĐ).
- Rút qua ngân hàng từ **2.000 VNĐ**, chỉ nhận **bội số 2.000 VNĐ**. Ví dụ: 2.000 VNĐ cần 20.000 xu; 4.000 VNĐ cần 40.000 xu.
- Danh sách 70 ngân hàng/ngân hàng số/chi nhánh tại Việt Nam lấy từ danh mục VietQR (`https://api.vietqr.io/v2/banks`), lưu trong `public/banks.json`; đã loại các ví điện tử và công ty tài chính. Danh mục cần được cập nhật khi ngân hàng thay đổi thông tin. Danh mục không có nghĩa đã tích hợp API chuyển khoản với từng ngân hàng.
- Bạn bè: liên kết mời ghi nhận tài khoản đăng ký mới; không tự cộng thưởng giới thiệu.

## GitHub Pages

Giao diện tải tài nguyên bằng đường dẫn tương đối, hỗ trợ cả tên miền riêng và đường dẫn kho `/xuvui/`. Chỉ chạy giao diện trên GitHub Pages sẽ hiện thông báo dịch vụ tài khoản/ví chưa sẵn sàng. Bản hiện tại vẫn cần backend cho game, tài khoản và tiền; chưa nối Supabase/Firebase. Không dùng lưu số dư ở trình duyệt để chi trả tiền thật.

## Chạy trên máy chủ

Cần **Node.js 24+**, không cần cài thư viện runtime.

```sh
cp .env.example .env
node --env-file=.env server.mjs
```

Hoặc `npm start` để dùng các biến môi trường hệ thống. Mặc định chạy trên `0.0.0.0:3000`.

**Không thể triển khai đầy đủ bằng GitHub Pages.** Game và ví cần máy chủ Node chạy liên tục, HTTPS và ổ đĩa bền vững cho SQLite (`DATABASE_PATH`). Không đặt DB trong thư mục công khai. Sao lưu SQLite bằng backup API / lệnh `.backup` trong SQLite; không chỉ sao chép tệp DB đang chạy ở chế độ WAL. Một tiến trình Node phục vụ cùng một cơ sở dữ liệu. Đặt `COOKIE_SECURE=1` khi triển khai HTTPS. Chỉ mở các đường dẫn công khai được máy chủ cho phép, không phục vụ cả thư mục kho mã bằng máy chủ tĩnh.

## Rút tiền thật và quản trị

Mặc định **cổng rút chưa mở**. Để mở sau khi chủ trang đã bố trí nguồn tiền, người duyệt và chuyển khoản:

1. Tạo khóa quản trị ngẫu nhiên: `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
2. Đặt `ADMIN_TOKEN` trên máy chủ, tối thiểu 32 ký tự, `WITHDRAWALS_ENABLED=1`, `MIN_WITHDRAW_VND=2000`, `COOKIE_SECURE=1` (HTTPS). Khởi động lại máy chủ. Mức tối thiểu phải là bội số 2.000.
3. Vào `/admin`, nhập khóa để tải danh sách lệnh. Khóa không lưu vào trình duyệt; tải lại trang để xóa phiên quản trị.
4. Chuyển khoản thực tế qua ngân hàng bên ngoài ứng dụng, kiểm tra kết quả, rồi nhập mã giao dịch và bấm **Đã chuyển tiền**. Nếu từ chối, nhập lý do và bấm **Từ chối & hoàn xu**.

Gửi lệnh chỉ tạm giữ xu và tạo trạng thái `pending`, **không tự chuyển khoản**. Mỗi tài khoản chỉ được có một lệnh chờ. Từ chối hoàn xu đúng một lần; xác nhận đã trả không trừ xu lần nữa. Chỉ quản trị có thể xử lý lệnh. Không có phí nạp/mở khóa rút.

## Dữ liệu và giới hạn

Số dư, thời gian đẻ, giá mua và quy tắc rút được kiểm tra trên máy chủ, lưu bằng giao dịch SQLite. Mật khẩu được băm bằng scrypt và salt; phiên đăng nhập 30 ngày dùng cookie HttpOnly/SameSite, token phiên chỉ lưu dạng băm. API có giới hạn tần suất và chặn yêu cầu ghi khác nguồn.

Đây là hệ thống tài khoản mới, **không tự chuyển dữ liệu Firebase cũ** (người dùng, mật khẩu, số dư, nhiệm vụ). Không có thao tác đọc/ghi/xóa Firebase cũ. Cần một kế hoạch đối soát và chuyển dữ liệu riêng trước khi thay trang đang có người sử dụng. Không dùng mật khẩu bản cũ làm mật khẩu tài khoản mới. Chưa có quên mật khẩu, xác minh danh tính/ngân hàng, chống nhiều tài khoản hoặc cổng chuyển tiền tự động. Chủ trang cần bố trí các phần vận hành này trước khi mở thưởng cho công chúng.

Trang admin cũ đã bỏ khỏi bản mới vì chứa cấu hình bot trong mã phía trình duyệt. Token đã xuất hiện trong lịch sử Git cần được chủ trang thu hồi/thay mới ở nhà cung cấp; không sử dụng lại. Máy chủ mới không phục vụ các tệp lịch sử, khóa hoặc DB.

## Kiểm tra

```sh
npm test
npm ci
npm run test:e2e
```

Kiểm tra API dùng DB tạm riêng: tặng gà, thời gian đẻ, thu hoạch/mua, chống xử lý lặp, quy đổi xu, ngân hàng hợp lệ, mức rút/bội số, duyệt/hoàn xu, phiên đăng nhập và lưu dữ liệu sau khởi động lại. Kiểm tra trình duyệt dùng Chromium (`CHROMIUM_PATH` nếu cần), chạy cả máy tính và điện thoại; DB tạm được xóa sau khi chạy.
