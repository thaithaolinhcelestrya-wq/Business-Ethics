# The AI Bubble & OpenAI — Who Carries the Risk?

Presentation website for the **MANA3021 Business Ethics Final Case Study** (Group 8, Section 1).
It is a plain HTML/CSS/JavaScript site with no build step and no dependencies, so it runs directly on GitHub Pages.

**Members:** Thai Thao Linh · Duong Khanh Ha · Nguyen Quang Khanh · Pham Khanh Ngoc · Ethan Raine Montellano Abad

---

## Đưa lên GitHub Pages (khoảng 3 phút)

1. Vào GitHub → **New repository** → đặt tên (ví dụ `ai-bubble-openai`) → chọn **Public** → **Create repository**.
2. Trong repo mới, bấm **Add file → Upload files**, kéo thả **4 file**: `index.html`, `style.css`, `script.js`, `README.md`
   (kéo các file lẻ, đừng kéo cả thư mục hay file .zip) → **Commit changes**.
3. Vào **Settings → Pages**. Ở mục *Build and deployment*: Source = **Deploy from a branch**, Branch = **main**, thư mục = **/ (root)** → **Save**.
4. Đợi 1–2 phút rồi tải lại trang Settings → Pages. Link web sẽ có dạng
   `https://<tên-tài-khoản>.github.io/<tên-repo>/`

Xem thử trên máy: chỉ cần mở `index.html` bằng Chrome/Edge (không cần cài gì).

## Điều khiển khi thuyết trình

| Phím | Tác dụng |
|---|---|
| `→` `Space` `PgDn` | Bước tiếp theo / slide tiếp theo (nhiều slide hiện nội dung từng phần) |
| `←` `PgUp` | Lùi lại |
| `Home` / `End` | Slide đầu / slide cuối |
| `F` | Toàn màn hình |
| `O` | Xem tổng quan tất cả slide |
| `B` | Màn hình đen (tạm dừng) |
| `T` / `R` / `H` | Đồng hồ góc trên trái: chạy-dừng / đặt lại / ẩn-hiện (nút −/+ đặt đếm ngược theo phút) |

Remote/clicker thuyết trình dùng được luôn (nó gửi phím PgUp/PgDn). Trên điện thoại/tablet: vuốt trái/phải.
Có thể mở thẳng một slide bằng `#số`, ví dụ `.../index.html#12`.

**Không cần bấm chuột:** mọi hiệu ứng (kể cả hai slide morph "neocloud" và "circular money") chạy theo phím → / ←.

## Sửa nội dung

- Chữ trên slide: `index.html` (mỗi slide là một `<section class="slide">`). Slide morph dùng `data-k` (vị trí theo từng bước) và `data-on` (bật theo bước) — xem chú thích đầu `script.js`.
- Màu sắc, bố cục: `style.css` (biến màu ở đầu file).

## Ghi chú về số liệu

Mọi số liệu lấy từ bài full report của nhóm, tính đến **27/11/2026**; nguồn ghi ở cuối mỗi slide và danh sách đầy đủ ở slide *References* (APA 7).
Số liệu của OpenAI **chưa được kiểm toán** (từ lãnh đạo công ty, tài liệu rò rỉ và báo chí). Các phép tính "70×" và "35 năm" là tính toán của nhóm và có ghi rõ trên slide.
Font chữ (Montserrat, Inter) tải từ Google Fonts; nếu không có mạng, trang tự dùng font hệ thống.

## Chạy localhost (không cần Python/Node)

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```

Rồi mở http://localhost:8080/. Repo đã có sẵn workflow `.github/workflows/pages.yml`: chỉ cần push lên nhánh `main`, rồi vào **Settings → Pages** chọn Source = **GitHub Actions**.
