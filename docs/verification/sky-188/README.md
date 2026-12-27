# Starflight · ba góc nhìn

Vào **Hành trình → Bay liên sao**. Trên điện thoại mở **☰** và chọn **Khoang lái**, **Ngoài tàu** hoặc **Toàn kính**. Trên bàn phím dùng **C** để chuyển qua ba góc. Đổi camera giữ nguyên vị trí, vận tốc và đích. Kéo trên kính để nhìn quanh, thả để về hướng mũi tàu. Đẩy cần trái lên để tiến, kéo xuống để lùi. Xem thêm [bản đồ, cách quét và hỏi ASTRA](../sky-187/README.md).

[Xem chuyến bay từ Trái Đất tới M42](chase.mp4) · Video không tiếng, ghi trong Chromium với 307 khung hình, tốc độ phát lại cố định 15 hình/giây, dài 20,47 giây. Thời gian trong video đã được điều chỉnh. Đây không phải phép đo hiệu năng trên điện thoại.

## Kiểm tra hình ảnh

- [Khoang lái](inside188.jpg) · [Bên ngoài](out188.jpg) · [Nhìn quanh](drag188.jpg) · [Đẩy tới](jet188.jpg)
- [Đến M42](gas188.jpg) · [Đi vào mây khí](deep188.jpg) · [Về ghế lái](return188.jpg) · [Màn hình dọc](phone188.jpg)
- [Khoang trước khi chỉnh độ nét](../sky-185/proxima.jpg) · [Giao diện Explore cũ](../sky-185/before.jpg)

Ảnh lấy từ Chromium dùng WebGL2 kết xuất bằng phần mềm. Góc ngoài dùng thân tàu của Journey trong `assets/journey/models/ship.skm` cùng tọa độ động cơ trong `rig.json`. Mẫu tàu này có 14.118 tam giác. Khoang bên trong được dựng riêng bằng Three.js. Độ sáng động cơ, quầng khí và ánh sáng dội lên thân tàu là hiệu ứng minh họa.

Đã kiểm tra tải mẫu theo yêu cầu và cố tình trả nội dung hỏng lần đầu. Tàu ở lại chế độ khoang lái, sau đó mở được góc ngoài khi tải lại. Lần chuyển góc nhìn tiếp theo dùng lại mẫu đã nạp. Không có lỗi JavaScript hoặc thông báo lỗi trong console Chromium. Lượt chụp qua HTTP không có phản hồi lỗi.
