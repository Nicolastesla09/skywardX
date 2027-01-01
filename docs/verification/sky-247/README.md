# Kiểm tra quỹ đạo Mặt Trăng

## Đo tải địa hình

Chromium, SwiftShader, hai CPU, 1366 × 768. Mở trang từ HTTP cục bộ với cấu hình chia sẻ giả lập, giảm chuyển động. Dùng chế độ gỡ lỗi để đặt tàu tại Mặt Trăng, trả điều khiển cho trang, gọi `__orbit.enter()`. Tính thời gian từ lúc gọi tới khung đầu tiên có `ground.settled && ground.drawn > 0`.

| Giây | Khung địa hình | Đã tải | Đang vẽ | Đã ổn định |
|---:|---:|---:|---:|:---|
| 3,2 | 2 | 2 | 2 | Chưa |
| 59,8 | 15 | 42 | 17 | Chưa |
| 123,3 | 27 | 74 | 29 | Có |

Số mảnh đang vẽ nhỏ hơn số đã tải vì mảnh con thay mảnh cha và camera di chuyển. Nút Chia sẻ tạo liên kết chứa `low=Moon`, `turn`, `look`, `t`. Giới hạn của bài kiểm tra vẫn là 300 giây. Cấu hình chia sẻ ở lượt này được cấp từ máy chủ thay vì chặn yêu cầu qua Playwright. Thời gian trên máy dùng GPU thật sẽ khác.

Ảnh `moon-1366.jpg` ghi lại phép đo trước bản sửa SKY-244 ở `1375491`. Trong ảnh, số 5.820 km trên màn hình tàu là khoảng cách cũ. Bảng quỹ đạo ghi đúng 100 km. Hai màn hình hiện dùng số liệu của bảng quỹ đạo và có kiểm thử hồi quy trong `tests/starflight-trip.test.mjs`.

## Lần đầu vào tàu

Ảnh `first-visit.jpg` chụp khi mở Tàu bay từ trang chính, chưa có chuyến đi lưu trên máy. Trình duyệt 384 × 677, tiếng Việt. Chọn Xem bản đồ để xem trước đường tới Mặt Trăng. Người dùng tự chọn Nhảy.

## Mở lại cảnh đã chia sẻ

Trong cùng lượt thử, chọn Nhảy, Quỹ đạo thấp, Mở bảng, Tới miệng hố Copernicus rồi Chia sẻ. Hai ảnh `crater.jpg` và `crater-view.jpg` ghi lại bảng mở và bảng thu gọn. Cả hai màn hình trong khoang hiện 100 km. Tàu tiếp tục di chuyển trong khi chụp.

Trình duyệt giả lập dịch vụ chia sẻ của thiết bị và tên miền xuất bản. Mở đường dẫn trả về trên máy chủ thử trong phiên mới, giữ nguyên bốn trường của liên kết. Phiên nhận ghi nhận cùng mốc thời gian, cùng góc quỹ đạo (0,14845643 vòng), đúng tên Copernicus và độ cao 100 km. Hai bản lưu có sẵn của người nhận đều không thay đổi. Chưa thử hộp thoại chia sẻ gốc trên điện thoại.

Ảnh `recipient.jpg` chụp khi địa hình đã tải đủ trong phiên nhận. Đây là chế độ xem cố định, không có bảng điều khiển chuyến đi.
