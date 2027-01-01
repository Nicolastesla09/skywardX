# SKY-242 · Mở cảnh lần đầu khi mất mạng

Một gói cần cả dữ liệu lớn và mã chạy cảnh. Dữ liệu lớn thuộc đúng một gói trong `assets/packs.json`. Nhiều cảnh dùng chung dữ liệu qua `need`. Mã và ảnh nhỏ đi cùng phiên bản trang qua `code`. Mỗi lần đổi phụ thuộc, chạy `node tools/build-packs.mjs`. Bộ dựng lần theo import, worker và tên script cố định. Các đường dẫn ghép từ biến cần được kiểm tra thêm khi mở cảnh bằng hồ sơ mới.

Trên web, trang tải đợi service worker nắm quyền và kiểm tra các mục trong Cache Storage trước khi báo đủ. Cờ `incomplete` giữ trạng thái tải dở nếu phần mã không lưu được. Khi nâng phiên bản, service worker tìm lại phụ thuộc theo danh sách mới. Kho dữ liệu lớn vẫn là `sky-data-v1`.

Trên điện thoại, trang có thể mới hơn bản cài. Dùng danh sách từ trang, rồi bản hợp lệ gần nhất tại `/__sky/manifest`, cuối cùng mới dùng danh sách trong app. Tệp cũ vẫn dùng được nếu không có mạng. Lần truy cập có mạng tiếp theo thay tệp lệch phiên bản. Mọi lượt tải kiểm số byte, thêm tiền tố SHA-256 khi có Web Crypto. Tiền tố này giúp phát hiện hỏng dữ liệu, không xác thực nguồn phát hành.

Nút Kiểm tra lại đọc nội dung thực trong kho dữ liệu. Tệp hỏng được lấy lại, các tệp đúng vẫn giữ nguyên. Tệp kèm sẵn trong app và mã trong bộ nhớ đệm của phiên bản trang nằm ngoài phép kiểm băm này.
