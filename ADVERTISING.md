# Quảng cáo và nguồn chi trả cho Xu Vui

Hiện **chưa có tài khoản mạng quảng cáo hoặc nhà tài trợ**, vì vậy quảng cáo có doanh thu chưa được bật. Thêm mã hoặc ô quảng cáo không tự tạo thu nhập. Doanh thu, điều kiện website và kỳ thanh toán phụ thuộc hợp đồng / mạng quảng cáo; không có mức tiền cố định cho mỗi người xem được hứa trong ứng dụng.

## Chính sách cần kiểm tra trước khi đăng ký

Nguồn chính thức được kiểm tra ngày 16/12/2026:

- [Chính sách chương trình AdSense](https://support.google.com/adsense/answer/48182): không bù tiền cho người dùng để xem quảng cáo thông thường; không khuyến khích họ bấm quảng cáo, không dùng paid-to-click/paid-to-surf để tạo lưu lượng.
- [Quy định quảng cáo có phần thưởng của Google](https://support.google.com/adsense/answer/9121589): không trả thưởng bằng tiền trực tiếp. Phần thưởng gián tiếp phải dùng trong nền tảng, không chuyển nhượng và không chuyển trực tiếp thành tiền. Xu có thể rút VNĐ của Xu Vui không phù hợp để làm phần thưởng cho lượt xem Google rewarded ads.
- [Quy định vị trí AdSense](https://support.google.com/adsense/answer/1346295): tránh bấm nhầm gần nút chơi/thu hoạch và không tự làm mới quảng cáo.

Đây không phải xác nhận rằng AdSense sẽ chấp thuận một website nuôi gà trả tiền. Nếu muốn dùng bất kỳ mạng nào, cần mô tả rõ cơ chế xu rút tiền cho mạng đó và có chấp thuận phù hợp trước khi tích hợp. Không đăng ký sai mô hình hoặc đổi tên xu thành “điểm” để lách điều khoản. Đăng ký tài khoản Google quảng cáo cũng không đồng nghĩa website đã được duyệt.

## Phần đã chuẩn bị

Có hai vị trí mang nhãn **Quảng cáo**: cuối nội dung Trang chủ và dưới toàn bộ khu nông trại, cách khu game tối thiểu 160px. Không có quảng cáo trên form rút tiền, form Google hay chồng lên nút game. Mặc định cả hai vị trí ẩn và không tải nội dung quảng cáo.

Xem bố cục bằng `?ad-preview=1#home` hoặc `?ad-preview=1#farm`. Đây là ô minh họa, không gọi mạng quảng cáo và không tạo doanh thu. Không có cộng xu cho lượt xem/bấm, không đếm ngược, không mở khóa rút bằng quảng cáo, không tự refresh quảng cáo.

`public/ad-config.js` hiện hỗ trợ **banner ảnh nhà tài trợ trực tiếp** khi chủ trang đã ký thỏa thuận với nhà tài trợ. Đây không phải AdSense SDK, trình phát video hay hệ thống tính doanh thu theo lượt xem. Nhà tài trợ trả tiền theo hợp đồng riêng; website không tự thu tiền từ họ.

Ví dụ cấu hình sau khi đã có hợp đồng và banner được phép dùng:

```js
export const advertisingConfig = {
  enabled: true,
  provider: 'direct',
  placements: {
    home: {
      imageUrl: './public/sponsor-banner.webp',
      destinationUrl: 'https://ten-mien-nha-tai-tro.vn/',
      advertiser: 'Tên nhà tài trợ',
      alt: 'Mô tả nội dung banner'
    },
    farm: null
  }
};
```

Ảnh phải nằm trên cùng website. Đích mở phải là HTTPS, không chứa thông tin đăng nhập. Liên kết có `sponsored noopener noreferrer`. Không nhận HTML/script tùy ý trong cấu hình. Không gửi tên, email hoặc UID người chơi cho nhà quảng cáo. Nếu không có nội dung hợp lệ hoặc ảnh tải lỗi, ô được ẩn.

## Các bước để bật doanh thu thật

1. Chọn nhà tài trợ trực tiếp, hoặc mạng quảng cáo chấp thuận website có cơ chế xu rút tiền. Nếu muốn xem video nhận xu rút tiền, cần xác nhận riêng rằng đối tác cho phép phần thưởng bằng tiền và có sự kiện xác minh lượt xem từ máy chủ; bản hiện tại chưa tích hợp hình thức này.
2. Đăng ký tài khoản publisher / gửi website để đối tác xét duyệt. Chủ tài khoản tự khai thông tin thanh toán, thuế hoặc xác minh nếu đối tác yêu cầu; không gửi mật khẩu, giấy tờ hay khóa bí mật vào kho mã/cuộc trò chuyện.
3. Sau khi được duyệt, cung cấp tên đối tác và mã nhúng/Publisher ID công khai. SDK của mạng quảng cáo, consent/privacy policy, ads.txt (nếu yêu cầu) và cách đối soát phải được tích hợp theo hướng dẫn của chính đối tác. Không tạo ads.txt hoặc Publisher ID giả trước khi có thông tin thật.
4. Dùng số tiền đã được đối soát/nhận về để xác định ngân sách chi trả. Theo dõi quảng cáo và ví người chơi là hai hệ thống khác nhau: lượt xem ở trình duyệt không phải bằng chứng có tiền và không được tự cộng xu rút tiền chỉ từ callback JavaScript.

Có thể gửi đối tác mô tả sau để xin xác nhận (bản thảo, chưa gửi cho ai):

> Website của tôi là game nuôi gà miễn phí, đăng nhập Google. Người chơi thu trứng thành xu; 100 xu = 10 VNĐ và có thể yêu cầu rút ngân hàng. Chúng tôi muốn dùng doanh thu quảng cáo để tài trợ chi trả. Xin xác nhận mô hình này có được chấp thuận không, có cho phép lưu lượng có thưởng hay trả thưởng bằng tiền cho video không, và cần SDK/xác minh máy chủ nào. Chúng tôi sẽ không yêu cầu người chơi bấm quảng cáo hoặc tạo lượt xem giả.
