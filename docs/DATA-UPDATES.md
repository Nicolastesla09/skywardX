# Số liệu tự làm mới (SKY-235)

Workflow **Sky data** (`.github/workflows/sky-data.yml`) chạy trên GitHub, ghi vài tệp dữ liệu vào `main`; Cloudflare Pages tự đưa lên web. Web và app Android đọc các tệp đó, không cần cập nhật app. Không cần khóa hay mật khẩu nào ngoài `GITHUB_TOKEN` mà GitHub cấp cho mỗi lần chạy.

## Chạy gì, khi nào

| Khi | Việc | Tệp được ghi |
| --- | --- | --- |
| Hằng ngày, 03:23 UTC (10:23 giờ Việt Nam; GitHub có thể trễ) | Tiểu hành tinh bay sát trong 60 ngày (JPL), TLE của các tàu (CelesTrak), số vệ tinh, sao chổi, tiểu hành tinh, hành tinh ngoài hệ (JPL, Exoplanet Archive), hành tinh mới thêm trong 30 ngày | `assets/live/daily.json` |
| Thứ Hai (theo UTC) | Thêm: danh mục sao chổi, tiểu hành tinh, hành tinh ngoài hệ | `assets/live/small-worlds.json`, `assets/live/exoplanets.json` |
| Mỗi lần chạy | Đăng tin đã tích, rồi thêm tin mới vào issue chờ duyệt | `assets/news.json` |

Mỗi lần chạy: lấy số liệu và kiểm tra → đăng tin đã tích → chạy toàn bộ unit test và build web → chỉ commit đúng bốn tệp trên (có tệp nào khác thay đổi thì dừng) → push không ép; bị từ chối thì rebase, chạy test lại, push một lần nữa → cập nhật issue tin.

Một nguồn hỏng: phần cũ của nguồn đó được giữ (kèm ngày của nó), các phần khác vẫn được đăng, và lần chạy **báo đỏ** để chủ dự án thấy. Test hay build hỏng thì không commit gì.

CelesTrak chỉ được hỏi nhiều nhất một lần mỗi ngày cho mỗi tàu; bị từ chối là dừng hỏi ngay. TESS hiện không có TLE công khai ở đó (trả lời "No GP data found"), nên trang dùng quỹ đạo gần đúng như trước.

## Bật, tắt, chạy tay

- **Lần đầu:** sau khi workflow vào `main`, mở tab Actions → Sky data → Run workflow (tích "Also renew…") và xem kết quả. Nếu bước push bị từ chối: Settings → Actions → General → Workflow permissions, hoặc quy tắc bảo vệ nhánh `main`, đang chặn `github-actions[bot]`.
- **Chạy tay:** Actions → Sky data → Run workflow. Ô "Also renew…" làm luôn phần của thứ Hai.
- **Tắt:** Actions → Sky data → nút "…" → Disable workflow. Số liệu đứng yên ở lần cuối; app vẫn chạy bình thường và ghi ngày của số liệu.
- GitHub tự tắt lịch của một repo không có hoạt động 60 ngày; bật lại ở cùng chỗ.
- **Chạy trên máy** (không đụng GitHub): `node tools/live/run.mjs daily`.

## Duyệt tin

1. Mở issue **"Tin chờ duyệt"** (bot tạo).
2. Tích ô trước tin muốn đăng. Muốn tiêu đề tiếng Việt thì sửa issue và gõ sau `VI:` ở cuối dòng đó.
3. Chờ lần chạy kế tiếp, hoặc chạy tay. Dòng đã đăng được đánh dấu `✅ đã đăng`.

- Không tích thì không đăng gì. Bình luận trong issue không được đọc.
- Dòng quá 30 ngày tự rời danh sách (dòng đã tích mà chưa đăng thì không); tối đa 40 dòng. Xóa một dòng thì nó không quay lại.
- Đóng issue: lần sau có tin mới, bot mở issue khác.
- Gỡ một tin đã đăng: xóa mục đó trong `assets/news.json`. Tin từ nguồn giữ tối đa 20 mục; bài chủ dự án tự viết (docs/NEWS.md) không bị tự xóa.
- Tiêu đề giữ nguyên tiếng Anh nếu không gõ tiếng Việt. Mỗi tin ghi nguồn và có liên kết https tới nasa.gov, jpl.nasa.gov hoặc esa.int.

**Vì sao chỉ người có quyền mới đăng được:** script chỉ đọc issue do chính `github-actions[bot]` mở. Ở repo công khai, chỉ tác giả và người có quyền ghi mới sửa được nội dung (và tích ô) của một issue; tác giả ở đây là bot, nên mọi dấu tích đều do người có quyền ghi (hoặc công cụ được chủ dự án cho quyền issues).

## Nguồn tin

Danh sách nằm ở đầu `tools/live/news.mjs`: NASA news releases (kèm các bài chính của JPL; bài ảnh và APOD được lọc bỏ) và ESA Space Science. Nguồn riêng của JPL từ chối truy cập tự động nên không dùng.
