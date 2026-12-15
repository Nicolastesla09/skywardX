# SKYWARD — Kế hoạch nâng cấp toàn diện trước khi thương mại hóa

## 1. Đánh giá tổng thể

Theo mình, Skyward có tiềm năng trở thành một ứng dụng thiên văn rất khác biệt. Tuy nhiên, sản phẩm hiện tại đang phát triển nhiều tính năng nhanh hơn tốc độ hoàn thiện chất lượng của từng tính năng.

**Mình chấm phiên bản hiện tại khoảng 6,5/10**, dựa trên mã nguồn, giao diện đã kiểm tra và các bài kiểm thử cục bộ. Chưa có đủ dữ liệu để đánh giá hiệu năng trên điện thoại thật.

| Hạng mục | Điểm | Nhận xét |
|---|---:|---|
| Ý tưởng sản phẩm | 9/10 | Kết hợp thiên văn, mô phỏng vật lý và khám phá vũ trụ rất thú vị |
| Bản đồ sao 3D | 8/10 | Nền tảng tốt, có nhiều dữ liệu |
| Giao diện | 6/10 | Nhiều nút nhỏ, chữ nhỏ, thông tin dày đặc |
| Trải nghiệm người dùng | 5,5/10 | Người mới khó biết nên bắt đầu từ đâu |
| Mô phỏng vật lý | 6,5/10 | Có chiều sâu nhưng tồn tại sai lệch giữa mô hình và thông tin hiển thị |
| Trình bày toán học | 4/10 | Công thức giống văn bản lập trình |
| Đăng nhập và tài khoản | 2/10 | Chưa có Google Sign-In, backend chưa triển khai |
| Kiến trúc mã nguồn | 5/10 | `index.html` dài hơn 20.000 dòng |
| Khả năng thương mại hóa | 4/10 | Có nền tảng thanh toán, chưa sẵn sàng mở bán |

**Mục tiêu của đợt nâng cấp là đưa chất lượng sản phẩm lên mức 8,5–9/10 trước khi phát hành.**

---

## 2. Quy tắc phối hợp AI xuyên suốt dự án

Đây sẽ là quy tắc làm việc chính thức của dự án SkywardX.

| AI | Vai trò | Trách nhiệm |
|---|---|---|
| **Codex** | Orchestrator chính | Phân tích, lập kế hoạch, kiến trúc, kiểm tra và nghiệm thu |
| **Claude Opus High** | Đồng điều phối, phản biện | Review độc lập, tìm thiếu sót, tiếp quản điều phối khi Codex hết hạn mức |
| **Antigravity Gemini Hydrogen High** | Lập trình viên chính | Viết code, sửa lỗi, tái cấu trúc và chạy kiểm thử |
| **Antigravity Gemini Neon High** | Điều phối dự phòng | Tiếp quản khi cả Codex và Claude Opus hết hạn mức |

### Quy trình bắt buộc

```text
Bạn đưa ra yêu cầu
        ↓
Codex phân tích và lập kế hoạch
        ↕
Claude Opus High phản biện
        ↓
Gemini Hydrogen High thực hiện code
        ↓
Codex và Claude Opus review
        ↓
Gemini Hydrogen High sửa các lỗi còn lại
        ↓
Kiểm thử và nghiệm thu
        ↓
GitHub
```

### Cơ chế chuyển giao

- Codex hết hạn mức → Claude Opus High tiếp quản.
- Claude Opus hết hạn mức → Codex tiếp tục điều phối nếu còn khả dụng.
- Cả hai hết hạn mức → Gemini Neon High điều phối.
- Gemini Hydrogen High tiếp tục đảm nhiệm lập trình trong mọi trường hợp.
- Không tự ý thay model lập trình khác nếu chưa có sự đồng ý của bạn.

Đầu việc đầu tiên của Hydrogen là lưu quy tắc vào repo bằng `AGENTS.md`, `CLAUDE.md` và quy tắc workspace tương ứng của Antigravity. Duy trì tài liệu tiến độ, quyết định kiến trúc và kết quả nghiệm thu để có thể bàn giao giữa các phiên AI.

**Giới hạn hiện tại:** Môi trường Codex này chưa có kết nối trực tiếp tới Claude Opus hoặc Antigravity và chưa hỗ trợ tự chuyển model khi hết token. Mình chưa gọi được các model đó. Quy tắc trên hiện được xác lập trong kế hoạch, chưa được ghi vào repo. Mỗi lần bàn giao cần kèm đầy đủ đầu việc và trạng thái để tránh phụ thuộc vào trí nhớ của cuộc trò chuyện.

---

## 3. Ưu tiên P0 — Sửa hệ thống đăng nhập và quyền Founder

### Nguyên nhân bạn không đăng nhập được

Mình đã kiểm tra mã nguồn và xác định được các vấn đề sau.

| Vấn đề | Hiện trạng |
|---|---|
| Google Sign-In | Chưa có |
| Đăng ký tài khoản | Chưa có |
| Cloudflare D1 | Vẫn để `REPLACE_WITH_D1_DATABASE_ID` |
| Backend xác thực | Chưa được thiết lập theo thông tin bạn cung cấp |
| Đăng nhập Android | Code đang chủ động ẩn nút đăng nhập |
| Quyền Founder | Chưa mở toàn bộ tính năng Educator |
| Đồng bộ tài khoản | RevenueCat đang dùng người dùng ẩn danh |

Vì vậy việc bạn là chủ sở hữu dự án GitHub chưa tự động cấp quyền trong ứng dụng.

### Thiết kế đăng nhập mới

Giao diện Hồ sơ khi chưa đăng nhập dự kiến như sau.

```text
┌──────────────────────────────────┐
│             ✦ SKYWARD            │
│                                  │
│       Khám phá vũ trụ của bạn     │
│                                  │
│  ┌────────────────────────────┐  │
│  │  G   Tiếp tục với Google   │  │
│  └────────────────────────────┘  │
│                                  │
│        Tiếp tục với tư cách khách │
│                                  │
│        Đã có mã bản quyền?        │
└──────────────────────────────────┘
```

- Một nút Google dùng chung cho đăng ký và đăng nhập.
- Lần đăng nhập đầu tiên tự tạo tài khoản Explorer.
- Cho phép khách tiếp tục sử dụng miễn phí.
- Giữ tương thích với mã bản quyền đã phát hành.
- Chỉ sử dụng Google cho đăng nhập tài khoản sau khi đã xác minh hoạt động thành công.
- Không sử dụng lại mật khẩu từng gửi trong cuộc trò chuyện.

### Phân quyền mới

Cập nhật SKY-038 (2026-12-16): Pro bán theo gói 1 tháng ($1.99 / 29.000 ₫) hoặc 1 năm ($11.99 / 199.000 ₫), không có gói trọn đời.

Cập nhật SKY-037 (2026-12-16): bỏ gói Educator. Thuyết trình chuyển vào Pro, chia sẻ góc nhìn miễn phí; giấy phép Educator cũ được đọc như Pro.

| Tính năng | Explorer | Pro | Educator (ngừng bán) | Founder |
|---|:---:|:---:|:---:|:---:|
| Bản đồ sao | ✅ | ✅ | ✅ | ✅ |
| Mô phỏng vật lý cơ bản | ✅ | ✅ | ✅ | ✅ |
| Công thức và giải thích khoa học | ✅ | ✅ | ✅ | ✅ |
| Bay tới 0,9999c | — | ✅ | ✅ | ✅ |
| Mô phỏng hố đen nâng cao | — | ✅ | ✅ | ✅ |
| Chiếu trần | — | ✅ | ✅ | ✅ |
| Xuất ảnh 4K | — | ✅ | ✅ | ✅ |
| Thuyết trình | — | ✅ | ✅ | ✅ |
| Chia sẻ cấu hình góc nhìn | ✅ | ✅ | ✅ | ✅ |
| Quyền chủ sở hữu ứng dụng | — | — | — | ✅ |
| Miễn phí toàn bộ tính năng | — | — | — | ✅ |

Tài khoản Founder duy nhất được cấu hình cho **lengocson0309@gmail.com**.

Sau khi Google xác minh đúng danh tính, backend liên kết tài khoản này với mã định danh Google ổn định và cấp quyền chủ sở hữu.

Tài khoản mua gói Founder cũ vẫn giữ quyền lợi đã mua, không được cấp quyền chủ sở hữu. Giao diện thương mại mới dùng tên Pro để tránh nhầm lẫn.

### Kiến trúc triển khai

- Website sử dụng Google OAuth 2.0 và OpenID Connect, luồng Authorization Code với PKCE.
- Android sử dụng Google Credential Manager thông qua Capacitor.
- Cloudflare Worker xác minh chữ ký token Google, nguồn phát hành, đối tượng nhận, thời hạn và email đã xác thực.
- D1 lưu mã người dùng Skyward, Google `sub`, hồ sơ và phiên đăng nhập.
- Website dùng cookie HttpOnly, Secure. Android lưu thông tin phiên bằng Android Keystore.
- Bổ sung API đăng nhập Google, đăng xuất, đọc phiên và xóa tài khoản.
- Tách quyền `owner` khỏi gói thương mại và quyền RevenueCat.
- Liên kết RevenueCat với ID người dùng Skyward sau khi đăng nhập.
- Không cho client tự nhận quyền Founder bằng email, localStorage hoặc dữ liệu gửi lên.
- Giữ phiên khách độc lập, không tự động đưa dữ liệu tử vi cá nhân lên máy chủ.

### Điều kiện nghiệm thu

Bạn đăng nhập Gmail trên website hoặc Android và thấy:

```text
✦ SKYWARD
FOUNDER
Tài khoản chủ sở hữu

✓ Toàn bộ tính năng Pro
✓ Không giới hạn thời hạn
✓ Không yêu cầu thanh toán

[ Quản lý tài khoản ]
[ Đăng xuất ]
```

Đợt này chưa xây dựng trang quản trị người dùng và doanh thu riêng.

---

## 4. Ưu tiên P0 — Làm lại hệ thống công thức vật lý

Đúng như bạn nhận xét, hiện tại công thức đang được in trực tiếp bằng chuỗi văn bản với font monospace cỡ 11px.

Ví dụ app hiện đang hiển thị:

```text
T_H = ħc³ / (8π G M k_B)
r_ph = 1.5 R_s
b_crit = (3√3 / 2) R_s
λ_peak ≈ 2.02×10^11 m
```

### Thiết kế mới theo chuẩn sách giáo khoa

**Bán kính Schwarzschild**

\[
R_{\mathrm{s}}=\frac{2GM}{c^2}
\]

**Bán kính quỹ đạo photon**

\[
r_{\mathrm{ph}}=\frac{3}{2}R_{\mathrm{s}}
\]

**Tham số va chạm tới hạn**

\[
b_{\mathrm{crit}}
=\frac{3\sqrt{3}}{2}R_{\mathrm{s}}
\]

**Nhiệt độ bức xạ Hawking**

\[
T_{\mathrm{H}}=
\frac{\hbar c^3}{8\pi GMk_{\mathrm{B}}}
\]

**Hệ số Lorentz**

\[
\gamma=\frac{1}{\sqrt{1-\beta^2}}
\qquad
\beta=\frac{v}{c}
\]

**Giãn thời gian tương đối tính**

\[
\Delta\tau=\frac{\Delta t}{\gamma}
\]

**Năng lượng photon**

\[
E=h\nu=\frac{hc}{\lambda}
\]

### Mỗi công thức cần có năm thành phần

1. Tên công thức.
2. Biểu thức toán học chuẩn.
3. Giải thích từng ký hiệu và đơn vị.
4. Kết quả tính theo thông số người dùng đang chọn.
5. Nguồn khoa học và phạm vi áp dụng của mô hình.

Ví dụ khi kéo thanh vận tốc đến 0,85c:

\[
\gamma=\frac{1}{\sqrt{1-0.85^2}}
\approx 1.898
\]

> Khi 1 giờ trôi qua trên tàu, khoảng 1 giờ 54 phút trôi qua trong hệ quy chiếu Trái Đất, nếu tàu chuyển động đều với vận tốc này.

### Yêu cầu kỹ thuật

- Tích hợp **KaTeX** và đóng gói thư viện, CSS cùng font trực tiếp trong ứng dụng.
- Hỗ trợ hiển thị ngoại tuyến trên web và Android.
- Dùng HTML `<sub>` và `<sup>` cho ký hiệu ngắn trong bảng thông số.
- Dùng KaTeX cho phân số, căn, tích phân và phương trình phức tạp.
- Tách dữ liệu số khỏi nội dung trình bày công thức.
- Không cho chuỗi dữ liệu bên ngoài chèn trực tiếp HTML hoặc lệnh LaTeX tùy ý.
- Hỗ trợ tiếng Việt, tiếng Anh, chế độ nhìn đêm và thuyết trình.
- Cỡ chữ công thức từ 16–20px trên điện thoại.
- Cung cấp MathML hoặc mô tả văn bản cho trình đọc màn hình.

---

## 5. Ưu tiên P0 — Sửa các lỗi khoa học đã phát hiện

Đây là phần mình đánh giá quan trọng nhất. Một ứng dụng thiên văn phải tạo được sự tin tưởng về số liệu.

### Lỗi 01 — Nhiệt độ hố đen không khớp

Mình đã chạy thử trực tiếp hàm tính toán.

| Khối lượng hố đen | Nhiệt độ tính được | Bảng công thức hiện tại |
|---|---:|---:|
| 10 M☉ | 6,17 × 10⁻⁹ K | 1,43 × 10⁻¹⁴ K ❌ |
| 4,3 triệu M☉ | 1,43 × 10⁻¹⁴ K | 1,43 × 10⁻¹⁴ K ✅ |

Nguyên nhân là cửa sổ công thức ưu tiên khối lượng mặc định của Sgr A* thay vì giá trị thanh trượt khi mở từ phòng thí nghiệm.

**Cách sửa:** Dùng cùng một trạng thái vật lý cho mô phỏng, bảng thông số và công thức. Khi mở từ thông tin thiên thể thì sử dụng dữ liệu thiên thể tương ứng.

### Lỗi 02 — Vận tốc bằng 0 vẫn cho kết quả chuyển động

Kết quả kiểm tra hiện tại:

| Thông số | Kết quả |
|---|---:|
| Vận tốc người dùng chọn | 0c |
| Hàm tính hành trình | 0,5c ❌ |
| Bảng công thức | 0,9c ❌ |
| Giá trị đúng | 0c |

Tại vận tốc bằng 0, ứng dụng phải hiển thị:

\[
\beta=0,\qquad \gamma=1,\qquad \delta=1
\]

Nếu khoảng cách khác 0, hiển thị trạng thái tàu đứng yên và chưa thể đến đích.

### Lỗi 03 — Phương trình Schwarzschild không nhất quán về đơn vị

Code đang mô tả:

\[
u''+u=\frac{3}{2}R_su^2
\]

Trong khi ứng dụng định nghĩa:

\[
u=\frac{R_s}{r}
\]

Với biến không thứ nguyên này, phương trình phù hợp là:

\[
\frac{d^2u}{d\phi^2}+u=\frac{3}{2}u^2
\]

Cần thống nhất ký hiệu tham số va chạm chuẩn hóa trong cả phương trình tích phân và thuật toán tính toán. Kiểm tra riêng phần mô tả và phần mô phỏng số trước khi thay đổi thuật toán.

### Lỗi 04 — Thời gian bay tới Proxima Centauri

Ứng dụng hiện quảng bá hành trình 7 tháng cho khoảng vận tốc 0,85c–0,99c.

Với khoảng cách xấp xỉ 4,24 năm ánh sáng, giả sử vận tốc không đổi:

| Vận tốc | Thời gian trên Trái Đất | Thời gian trên tàu |
|---|---:|---:|
| 0,85c | 4,99 năm | 2,63 năm |
| 0,99c | 4,28 năm | 7,25 tháng |
| 0,9999c | 4,24 năm | 21,9 ngày |

Cần tạo tiêu đề nhiệm vụ theo vận tốc thực tế và phân biệt rõ hai hệ quy chiếu.

### Lỗi 05 — Độ chính xác của dữ liệu thiên văn

- Loại bỏ tuyên bố khớp 100% nếu chưa có kiểm chứng.
- Hiển thị tọa độ Sgr A* theo kết quả biến đổi thực tế, xấp xỉ \(l=359.944^\circ,\ b=-0.046^\circ\).
- Phân biệt dữ liệu quan sát, mô hình lý thuyết và giả định minh họa.
- Không sử dụng thông số lõi Mặt Trời làm dữ liệu thực của mọi ngôi sao chưa có thông tin.
- Rà soát lại các mô hình Doppler, bức xạ vật đen, Gamow, giới hạn Chandrasekhar, TOV và tiến hóa sao bằng tài liệu khoa học.

---

## 6. Ưu tiên P1 — Nâng cấp UI/UX

Mình đề xuất giữ phong cách nền xanh đen và vàng champagne hiện tại. Đây là phần nhận diện đáng giữ nhất của Skyward.

### Những điểm cần thay đổi

| Hiện tại | Thiết kế mới |
|---|---|
| Nhiều nút kích thước nhỏ | Vùng chạm tối thiểu 44 × 44px cho thao tác chính |
| Chữ 9–11px xuất hiện thường xuyên | Nội dung chính 14–16px |
| Nhiều thông tin kỹ thuật trên màn hình | Phân cấp thông tin, mở rộng khi cần |
| Công thức dạng văn bản | Công thức toán học chuẩn |
| Quá nhiều lựa chọn đồng thời | Chế độ cơ bản và nâng cao |
| Nhiều thông báo mời mua gói | Trang nâng cấp tập trung |
| Tài khoản nằm lẫn trong cài đặt | Khu vực tài khoản riêng |
| Nhãn Việt–Anh trộn lẫn | Đồng bộ hoàn toàn theo ngôn ngữ |

### Phòng thí nghiệm vật lý mới

```text
┌──────────────────────────────────┐
│ ←  Phòng thí nghiệm vật lý       │
│                                  │
│ [Tương đối] [Hố đen] [Quang phổ] │
│                                  │
│         Mô phỏng trực tiếp       │
│                                  │
│ Vận tốc                  0,8500c │
│ ━━━━━━━━━━━━━━━●───────────────  │
│                                  │
│ Hệ số Lorentz              1,898 │
│ Thời gian Trái Đất      4,99 năm │
│ Thời gian trên tàu      2,63 năm │
│                                  │
│ [ Xem công thức ]                │
│ [ Giải thích hiện tượng ]        │
│ [ Thử nghiệm tiếp theo ]         │
└──────────────────────────────────┘
```

Cho người dùng lựa chọn ba mức độ kiến thức.

- **Cơ bản** — giải thích bằng ngôn ngữ đời thường.
- **Nâng cao** — công thức, đơn vị và kết quả tính.
- **Chuyên sâu** — giả định, chứng minh ngắn, tài liệu tham khảo và giới hạn mô hình.

Giữ riêng phần thiên văn khoa học và tử vi truyền thống, ghi rõ bản chất của từng loại nội dung.

---

## 7. Ưu tiên P1 — Kiến trúc và hiệu năng

Hiện tại `index.html` có hơn **20.000 dòng**. Đây là rủi ro lớn khi nhiều AI tham gia phát triển cùng một dự án.

### Kiến trúc mục tiêu

```text
SkywardX
├── app/
│   ├── core/
│   ├── astronomy/
│   ├── physics/
│   ├── rendering/
│   ├── account/
│   ├── billing/
│   ├── ui/
│   └── localization/
├── assets/
├── mobile/
├── worker/
├── tests/
└── docs/
```

Tách từng module theo từng đợt, giữ tương thích với dữ liệu và giao diện hiện có. Không viết lại toàn bộ ứng dụng trong một lần.

### Mục tiêu hiệu năng

| Chỉ số | Mục tiêu nghiệm thu |
|---|---:|
| Mở lại ứng dụng khi đã có cache | ≤ 2 giây |
| Mở lần đầu với mạng 4G thử nghiệm | ≤ 5 giây |
| FPS điện thoại tầm trung | ≥ 30 FPS |
| FPS thiết bị mạnh | Hướng tới 60 FPS |
| Lỗi JavaScript nghiêm trọng | 0 |
| Mất dữ liệu sau cập nhật | 0 |
| Công thức hoạt động ngoại tuyến | 100% trường hợp kiểm thử |

Đây là mục tiêu cần đo trên thiết bị thực tế.

Bổ sung xử lý mất WebGL context, giảm chất lượng đồ họa tự động, dừng render khi ứng dụng chạy nền và màn hình phục hồi khi khởi động thất bại.

---

## 8. Kế hoạch giao việc cho Gemini Hydrogen High

Chia công việc thành các gói độc lập, có thể kiểm tra và hoàn tác riêng.

| Thứ tự | Mã công việc | Nội dung | Ưu tiên |
|---:|---|---|---|
| 1 | SKY-001 | Lưu quy tắc phối hợp AI và tạo tài liệu bàn giao | P0 |
| 2 | SKY-002 | Bổ sung kiểm thử hồi quy, ghi nhận các lỗi hiện tại | P0 |
| 3 | SKY-003 | Thiết lập Worker, D1 và Google OAuth | P0 |
| 4 | SKY-004 | Đăng nhập Google trên web và Android | P0 |
| 5 | SKY-005 | Phân quyền Founder đầy đủ | P0 |
| 6 | SKY-006 | Sửa lỗi vật lý và nguồn dữ liệu | P0 |
| 7 | SKY-007 | Tích hợp KaTeX và thiết kế lại công thức | P0 |
| 8 | SKY-008 | Nâng cấp phòng thí nghiệm vật lý | P1 |
| 9 | SKY-009 | Cải thiện giao diện toàn ứng dụng | P1 |
| 10 | SKY-010 | Tối ưu WebGL, cache, bộ nhớ và pin | P1 |
| 11 | SKY-011 | Tách module và giảm mã trùng lặp | P1 |
| 12 | SKY-012 | Đồng bộ quyền RevenueCat với tài khoản | P1 |
| 13 | SKY-013 | Kiểm thử thiết bị thật và đóng gói APK mới | P1 |
| 14 | SKY-014 | Chuẩn bị phát hành Google Play | P2 |

Dùng nhánh Android `feature/android-revenuecat` tại commit `aedaefd` làm cơ sở tích hợp vì nhánh này đã bao gồm bản sửa web trên `main`.

Mỗi gói công việc phải gửi lại danh sách thay đổi, kết quả kiểm thử, ảnh trước và sau nếu có giao diện, cùng các hạn chế còn tồn tại. Codex review trước khi hợp nhất.

---

## 9. Tiêu chuẩn nghiệm thu

Mình đã chạy lại **14 bài kiểm thử hiện có và cả 14 đều đạt**. Phạm vi hiện tại chủ yếu là tài khoản và thanh toán mô phỏng. Các kiểm thử này chưa chứng minh được tính chính xác của mô hình vật lý hay đăng nhập Google thực tế.

Đợt nâng cấp phải bổ sung:

- Kiểm thử công thức bằng các giá trị tham chiếu độc lập.
- Kiểm thử vận tốc 0c, 0,85c, 0,99c và 0,9999c.
- Kiểm thử các khối lượng hố đen và thay đổi thanh trượt.
- Kiểm thử Google Sign-In với tài khoản Founder và tài khoản khách hàng.
- Kiểm thử đăng xuất, hết phiên, đổi tài khoản và thu hồi quyền.
- Kiểm tra tài khoản Explorer không được truy cập tài nguyên riêng của Pro.
- Kiểm thử giao diện tại chiều rộng 320, 360, 390, 430px và desktop.
- Kiểm thử mất mạng, cập nhật phiên bản và bảo toàn dữ liệu.
- Kiểm thử Android trên điện thoại thật.
- Kiểm tra hoạt động của cả tiếng Việt và tiếng Anh.

Không bật thu tiền thật hoặc phát hành CH Play trong đợt này.

---

## 10. Quyết định triển khai

**Ba việc cần hoàn thành trước tiên là đăng nhập Founder, sửa độ chính xác vật lý và nâng cấp cách trình bày công thức.**

Bạn chưa cần đóng phí Google Play Console để thực hiện ba hạng mục này. Google OAuth, Cloudflare Worker và D1 có thể bắt đầu trong phạm vi miễn phí của các dịch vụ nếu đáp ứng điều kiện sử dụng.

Mục tiêu là khi bạn mở Skyward, đăng nhập bằng Google và bước vào phòng thí nghiệm vật lý, bạn có thể sử dụng toàn bộ tính năng, nhìn thấy những phương trình được trình bày chuyên nghiệp và tin tưởng rằng số liệu đang hiển thị thực sự khớp với mô phỏng.

Kế hoạch này là gói bàn giao cho Antigravity Gemini Hydrogen High. Chưa có thay đổi mã nguồn nào được thực hiện trong lượt đánh giá này.
