# SKY-189 · Điểm Nemo — Từ đại dương đến những vì sao

## Prompt đạo diễn và mỹ thuật

Dựng một cảnh tương tác thời gian thực mở đầu Starflight. Ở 48°52,6′ Nam, 123°23,6′ Tây, đường chân trời không có đất liền. Mặt trời vừa xuyên qua khe mây. Ánh đồng phản chiếu vỡ trên sóng xanh thép. Máy quay đi ngang mạn tuần dương hạm Asteria, cho thấy nhịp cửa khoang nhỏ xíu dưới sàn bay. Dùng lan can, vạch dẫn hướng, đèn hiệu và các tầng tháp chỉ huy để khán giả tự cảm nhận kích thước. Tạo thiết kế riêng. Tránh khối hộp xếp chồng, viền neon khắp nơi và bề mặt bóng như nhựa.

Trên boong là tàu con Elytra, sống lưng thuôn, hai lớp mai như cánh cứng của bọ, đường ráp lùi sâu, bụng tối màu. Một sống thép giữ các cặp càng nối khớp như chân rết. Hệ thống kiểm tra phóng nằm trên tàu mẹ. Chỉ khoang người lái và bộ phận phải rời boong mới bay lên. Vật liệu lấy ý tưởng từ vỏ rỗng có gân và mạng xương tảo cát. Không gắn chân sinh vật lên tàu cho có hình.

Người chơi phải chọn vào ghế lái rồi mới có quyền khai hỏa. Sau kính là chân trời. Màn hình bật, máy quay hạ về tầm mắt, kiểm tra lực đẩy. Ba nhịp đếm, tiếng khóa nhả nối đuôi nhau. Cắt ra ngoài để thấy từng cặp càng mở, luồng phụt chiếu sáng boong, tàu thoát giá kẹp. Trở về ghế lái, thấy hơi nước lướt qua, trời tối dần. Khi áp suất động đạt cực đại, tay vịn và tầm nhìn rung ngắn, gió rít át tiếng máy. Càng cao càng yên. Qua mốc 100 km chỉ còn âm truyền qua vỏ. Cho thấy Trái Đất cong, một viền khí mỏng và các sao. Sau khi đạt quỹ đạo, chuyển cảnh có ghi rõ tới chiến hạm chờ sẵn. Mở quyền lái tự do, không tự chọn đích thay người lái.

Hạm đội là ba kiến trúc khác nhau. Nautilus có nhiều đốt giáp gối lên nhau, Mobula có hai cánh vây rộng và sống tản nhiệt, Pelagos có các vành bao quanh trục dọc như bộ xương tảo cát. Dùng sắc gốm ngà cũ, titan đen, đồng xỉn, dải cửa sổ sâu và đèn chỉ thị kích thước nhỏ. Hướng nhìn sau lệch vai để đọc được cả chiều dài thân tàu. Trên đài chỉ huy bố trí vòm kính sâu, vòng đo hướng, quỹ đạo, đồ thị tải và hiển thị tên hạm. Dữ liệu động lấy từ trạng thái chuyến đi.

## Quy ước khoa học

- Đây là giả tưởng thiết kế. Tách tàu con và tàu đường dài để không phải đưa toàn bộ khối lượng liên sao rời mặt biển. Tên lửa thật cần nhiên liệu, bồn, kết cấu, động cơ và biên an toàn. Phương trình tên lửa lý tưởng Δv = vₑ ln(m₀/m₁) cho thấy bớt khối lượng khô có ích. Giảm chi tiết có thể làm mất độ bền, cách nhiệt và khả năng dự phòng. Không có thử nghiệm chứng minh tiết kiệm vật liệu so với SpaceX.
- Dùng độ cao, vận tốc theo các mốc thời gian nén, mật độ gần đúng và q = ρv²/2 để điều khiển âm và rung. Mốc 100 km là quy ước, chưa bảo đảm đạt quỹ đạo. So sánh vận tốc tiếp tuyến với tốc độ tròn √(μ/r). Không dùng mô phỏng này làm hướng dẫn chế tạo hay điều khiển phương tiện thật.
- Bản đồ tính cự ly từ tọa độ tàu. Thời gian bay tối thiểu theo hệ quy chiếu Trái Đất là d/β năm, với d tính bằng năm ánh sáng và β là phần vận tốc ánh sáng. Bỏ qua tăng giảm tốc. Hiển thị giới hạn tầm giả định và chế độ tua thời gian. Bước nhảy, bàn giao giữa tàu, hệ đẩy và sức bền vật liệu đều là giả tưởng.
- Tham khảo nguyên lý [NASA Glenn về áp suất động](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/dynamic-pressure/), [phương trình tên lửa](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/ideal-rocket-equation/), [NOAA về Point Nemo](https://oceanservice.noaa.gov/facts/nemo.html). Dùng ảnh và dữ liệu có quyền trong kho, tạo mesh mới bằng Blender và Three.js.

## Kế hoạch thực hiện

1. SKY-190 tạo mesh Blender có đổ bóng khe, mô hình tầm bay và hồ sơ phóng. Kiểm tra biên, đơn vị, độ trễ và trạng thái chân không.
2. SKY-191 tích hợp hạm đội với bản đồ, buồng lái, camera ngoài, lưu phiên và điều khiển. Giữ Journey cũ tách biệt.
3. SKY-192 dựng biển, tàu mẹ, cơ cấu kẹp, đi vào ghế, đếm ngược, phóng và chuyển sang bay tự do. Có tắt tiếng, giảm rung, tạm ngừng khi ẩn tab, phát lại, chữ Việt và Anh.
4. Kiểm tra chuyển trạng thái bằng Chromium, quay video có tiếng từ engine, chụp màn hình ngang dọc. Chạy các kiểm tra AGENTS và ghi lại giới hạn phần cứng trong HANDOFF.
