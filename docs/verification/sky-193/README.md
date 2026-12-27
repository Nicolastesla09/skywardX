# Akasha · Vỏ sống

[Video cận cảnh 19 giây](regrowth.mp4) · [Chế độ dọc](phone.jpg) · [Chế độ ngang](landscape.jpg) · [Ý tưởng thiết kế](../../POINT-NEMO.md)

![Vết rách đang thu hẹp trên lưng Pelagos](torn.jpg)

Trong **Hành trình → Bay liên sao**, vào ghế lái và phóng từ Điểm Nemo. Sau khi chuyển sang hạm, mở **☰ → Vỏ sống → Thử va chạm**. Chuyến bay tạm dừng khi mở màn hình cận cảnh. Quan sát độ bền, dự trữ và ký ức. Đóng bằng × hoặc Escape để tiếp tục bay. Chọn **Ngoài tàu** hoặc nhấn C để xem toàn thân.

| Giai đoạn | Dấu hiệu |
| --- | --- |
| Khép vết rách | Hai đầu khe co dần, ánh hổ phách mờ đi. |
| [Tái tạo](heal.jpg) | Sợi xanh chạy qua phần đã khép, dự trữ tiếp tục bị tiêu hao. |
| Nguyên vẹn | Độ bền về 100%, dự trữ nạp lại nhanh hơn. Ký ức tăng một bậc. |

**Vảy giáp** giảm 38% tổn thương đầu vào trong game. **Tái sinh** khép vết rách nhanh hơn khoảng 2,2 lần với cùng độ rộng khi đủ dự trữ. Khi cạn dự trữ, tốc độ liền bị giới hạn bởi tốc độ nạp. Mỗi chu kỳ liền hoàn toàn tăng sức kháng 3 điểm phần trăm, tối đa 15%. Kháng và vảy giáp được áp dụng lần lượt. Va chạm thử tác động đến đúng hạm đang sử dụng. Từng hạm giữ đặc tính, ký ức và tổn thương của mình trong phiên. Phóng lại từ boong bắt đầu phiên tàu mới.

Trong chặng đi, một lần vượt ngưỡng áp suất động làm vỏ Elytra chịu tải. Trên hạm, cự ly và loại hành trình quyết định mức tổn thương. Bước nhảy gây tải khi bắt đầu. Bay theo lộ trình chỉ tính khi đến nơi. Lái tay vẫn hoạt động khi đang liền vỏ. Chỉ số hư cấu này không đánh giá độ an toàn của tàu thật.

| Góc nhìn | Trước | Sau |
| --- | --- | --- |
| Trên boong | [Elytra cũ](../sky-192/deck.jpg) | [Cánh cứng và gân nổi](deck.jpg) |
| Tải khí động | [Bảng cũ](../sky-192/13.jpg) | [Độ bền trong lúc phóng](peak.jpg) |
| Vượt khí quyển | [Tấm ghép](../sky-192/26.jpg) | [Mai phân lớp](elytra.jpg) |
| Quỹ đạo | [Pelagos cũ](../sky-192/pelagos.jpg) | [Hai vành ngoài và sống lưng](pelagos.jpg) |

Mô hình được dựng bằng Blender và chạy trong Three.js. Vết nứt được vẽ theo tọa độ trên lớp vỏ 3D. Hình học thân tàu không bị đục thủng. Đoạn video không có âm thanh, lấy từ Chromium với bước thời gian cố định 1/12 giây. Tốc độ phát không đại diện cho FPS trên thiết bị thật.

## Kiểm tra

Bốn bài Chromium chọn lọc SKY-185, SKY-188, SKY-192 và SKY-193 đều đạt trên máy dựng hình mềm. SKY-193 kiểm tra vết rách, tái tạo, khả năng giữ đặc tính và ký ức khi tải lại, xoay từ 390 × 844 sang 740 × 390 và thoát bằng phím Escape. Không ghi nhận lỗi JavaScript, console error hoặc HTTP từ 400 trở lên trong các bài SKY-185, SKY-192 và SKY-193. SKY-188 cố ý đưa vào một tệp thân tàu hỏng, xác nhận điều khiển vẫn hoạt động và tải lại thành công.

Đã qua 661 test dự án, 24 test tài khoản, 10 test đăng ký, kiểm tra nội dung, địa điểm và hai bản build. Đã đối chiếu mã, CSS và mô hình trong hai gói. Chưa đo trên điện thoại thật. Bản build mobile cục bộ thiếu cấu hình API đăng nhập và phản hồi.
