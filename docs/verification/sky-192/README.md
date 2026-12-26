# Từ Điểm Nemo đến Pelagos

[Video 45 giây có âm thanh](point-nemo.mp4) · [Mở đầu trên điện thoại](phone.jpg) · [Prompt và giới hạn vật lý](../../POINT-NEMO.md)

![Boong Asteria ở Điểm Nemo](deck.jpg)

Trong **Hành trình → Bay liên sao**, bật tiếng và chọn **Vào ghế lái**. Có thể quay về boong trước khi nhấn **Phóng tàu**. Nếu muốn tắt rung hình, chọn **Giảm chuyển động** từ boong. Khi thiết bị hỗ trợ, có thể bật rung máy riêng. Nút tua chỉ xuất hiện sau khi phóng.

| Mốc trong phim | Điều có thể quan sát |
| --- | --- |
| 00:03 | [Vào ghế Elytra](seat.jpg). Màn hình hiển thị độ cao và vận tốc. |
| 00:05 | Đếm ngược, nhả lần lượt bảy cặp càng và [rời boong](4.jpg). |
| 00:18 | [Áp suất động gần cực đại](13.jpg). Gió và độ rung phụ thuộc cùng dữ liệu chuyến bay. |
| 00:28 | Qua 100 km, tiếng gió tắt. [Elytra tiếp tục tăng vận tốc ngang](26.jpg). |
| 00:39 | [Đạt điều kiện quỹ đạo trong mô phỏng](35.jpg), khoảng 340 km và 7,7 km/s. |
| 00:41 | Chuyển cảnh lên đài chỉ huy [Pelagos và lời mời của ASTRA](pelagos.jpg). Từ đây người chơi tự lái hoặc chọn đích. |

## Chọn hạm

Mở **Bản đồ · Nhảy** hoặc nhấn **J**. Chọn đích để thấy cự ly, thời gian lý tưởng trên Trái Đất và trên tàu. Dấu sao đánh dấu hạm nhỏ nhất đủ tầm. Có thể đổi hạm trước khi xác nhận. Thử [chọn tinh vân Lạp Hộ](../sky-191/chart191.jpg), đổi sang Nautilus để thấy giới hạn rồi chọn Pelagos.

| Hạm | Cảm hứng | Tầm giả định | Tốc độ hành trình giả định |
| --- | --- | ---: | ---: |
| [Nautilus](../sky-191/nautilus192.jpg) | Các đốt vỏ ốc anh vũ | 6 năm ánh sáng | 0,08 c |
| [Mobula](../sky-191/mobula192.jpg) | Vây cá đuối | 32 năm ánh sáng | 0,14 c |
| [Pelagos](../sky-191/pelagos192.jpg) | Các vành xương tảo cát | 20.000 năm ánh sáng | 0,20 c |

Dùng **C** hoặc menu để chuyển giữa [khoang lái](../sky-191/bridge191.jpg), [ngoài tàu](../sky-191/pelagos191.jpg) và toàn kính. Kéo để đổi hướng nhìn. Lái tay để hủy chuyến bay tự động. Quay về gần Trái Đất, mở menu và chọn **Phóng lại từ Point Nemo** để xem lại từ đầu. Tải lại trang sau khi lên hạm sẽ khôi phục phiên bay.

## Cách ghi hình và kiểm tra

So với [khoang cũ](../sky-188/inside188.jpg) và [tàu cũ](../sky-188/out188.jpg), Starflight dùng mô hình Blender riêng. Các chuyến gốc của Journey vẫn dùng tàu ban đầu.

Video lấy từ khung hình Chromium chạy mã Three.js trên nhánh này, 960 × 540, bước thời gian cố định 1/15 giây. Âm thanh đoạn phóng được tạo lại bằng cùng hàm `launchSamples()` và đồng bộ ở giây thứ 5. Không có giọng đọc hệ thống trong bản ghi. Tốc độ phát video không dùng để đánh giá FPS trên điện thoại.

Đây là cảnh phóng nén thời gian. Việc chuyển từ tàu con lên hạm ở quỹ đạo cao hơn được kể bằng một cú cắt. Chưa mô phỏng ghép nối, nhiên liệu hoặc tải kết cấu. Tầm hạm và bước nhảy thuộc thế giới hư cấu.

### Bằng chứng kiểm tra

Chromium cục bộ dùng SwiftShader. Bốn bài Playwright chọn lọc trong `tests/e2e/app.e2e.mjs` kiểm tra giao diện cảm ứng, trạng thái và lỗi trình duyệt. Chưa chạy toàn bộ bộ kiểm thử trình duyệt.

- SKY-185, 390 × 844 rồi 844 × 390, tiếng Việt. Qua ghế lái, tua đến quỹ đạo, đóng bản đồ, chọn M42, chặn Nautilus, nhảy bằng Pelagos rồi trở về Trái Đất. Không có lỗi trang, console error hay HTTP từ 400 trở lên.
- SKY-187, 768 × 420. ASTRA chủ động hỏi, quét Proxima và Sirius, giữ nhật ký sau khi tải lại, chỉ mở mic khi người chơi yêu cầu. Nhận dạng giọng nói được giả lập. Không ghi nhận lỗi trang hoặc console error.
- SKY-188, 844 × 390. Cố ý trả tệp Pelagos bị hỏng với HTTP 200 lần đầu. Tàu vẫn điều khiển được, yêu cầu thứ hai tải đúng mô hình. Không có lỗi trang hoặc console error.
- SKY-192, 740 × 390, tiếng Anh. Khóa bản đồ khi ở boong, tắt âm, quay về boong, vào ghế lần nữa, phóng không tua, qua cực đại áp suất động, tăng vận tốc ngang rồi vào quỹ đạo. Space phanh. Phóng lại về đúng boong và giữ trạng thái tắt âm. Không có lỗi trang, console error hay HTTP từ 400 trở lên. Lần chạy đầu phát hiện sự kiện pagehide ghi lại vị trí quỹ đạo khi phóng lại. Đã bỏ sự kiện lưu cho đúng thao tác này và chạy lại đạt.
