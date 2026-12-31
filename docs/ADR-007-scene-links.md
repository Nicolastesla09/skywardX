# SKY-246 · Chia sẻ cảnh

## Bản đồ

Liên kết cũ vẫn dùng `obj`, `view`, `t` theo phút UTC. Riêng `view=system3d` nhận thêm `lv` và `cam`. Ba số trong `cam` là hai góc của máy quay ảo quanh tâm bản đồ và khoảng cách trong mô hình. Không lấy tọa độ thiết bị, tên địa điểm, tài khoản hay thông tin hồ sơ. Không gửi điểm “Bạn ở đây”. Danh mục quyết định thẻ được mở. Một chuỗi trong URL không được dùng làm nội dung thẻ.

Thẻ thiên hà, hệ ngoại hành tinh, thiên thể nhỏ và vệ tinh có nguồn dữ liệu khác nhau. Mở cấp bản đồ trước, chờ danh mục thích hợp, sau đó trả lại góc máy. Nếu người xem đã bấm, kéo hoặc dùng bàn phím khi chờ, không giành lại quyền điều khiển. Máy nhận có thể giới hạn độ phóng đại theo độ phân giải của nó.

## Quỹ đạo thấp

`starflight.html` nhận `low` là một thế giới trong `WORLDS`, `turn` là phần vòng quỹ đạo đã đi, `look` là quaternion hướng nhìn tương đối và `t` là thời gian của khung hình theo mili giây Unix. Cảnh được dựng từ bốn giá trị này, không mang theo bản lưu. Khung nhìn chung giữ cố định thời gian để mở muộn vẫn xem cùng vùng địa hình dưới cùng ánh sáng. Nút quay lại mở chuyến bay của người xem.

Chế độ xem riêng thoát khỏi quy trình khởi tạo trước khi mở nhật ký, khôi phục chuyến bay hoặc đồng bộ tài khoản. Không ghi trạng thái quỹ đạo vào bộ nhớ của người nhận. Hình ảnh có thể khác về chi tiết địa hình do thiết bị, góc mở ống kính và các gói đã tải. Liên kết cần địa chỉ HTTPS công khai. Khi hệ thống không hỗ trợ chia sẻ, nút sẽ sao chép liên kết hoặc cho người dùng chép thủ công.
