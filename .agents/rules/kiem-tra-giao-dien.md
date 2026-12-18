---
trigger: always_on
description: Bắt buộc kiểm tra giao diện trên điện thoại, iPad, laptop, máy tính ở cả nền sáng và nền tối trước khi đẩy code (đi trước quy tắc auto-push-github).
---

# Kiểm tra giao diện trước khi triển khai

Áp dụng cho MỌI thay đổi có thể nhìn thấy trên trang (component, CSS, dữ liệu hiển thị, chữ). Chỉ commit/push
(theo `auto-push-github.md`) khi các bước dưới đây đều đạt. Thay đổi không hiển thị (script dữ liệu nội bộ,
test, tài liệu) thì bỏ qua quy tắc này.

## 0. Nguyên tắc thiết kế: Ưu tiên Mobile-first (`375px` đầu tiên)

- **Luôn thiết kế và kiểm tra từ khổ điện thoại (`375px`) trước**, sau đó mới mở rộng lên iPad (`768px`, `1024px`) và Laptop/Máy tính (`1280px`, `1440px`).
- **Font & Thang cỡ chữ mặc định**: `--font-sans` (`Be Vietnam Pro`), `--font-display` (`Baloo 2`), `.ipa` (`Noto Sans`). Trên `< 640px`: bài đọc `15px`, câu hỏi `16px`, đáp án `15px`, bản dịch `14px`, giảm padding khung (`0.75rem`) để tối ưu bề ngang chữ; `640–1279px`: bài đọc `18px`, câu hỏi `17px`; `≥ 1280px`: bài đọc `19px`, câu hỏi `18px`. Không để chữ `< 11px`.
- **Phối màu Sáng/Tối (`oklch`)**: Sáng nền kem ấm (`#fff9ef`) chữ tối; Tối nền xanh đen sâu (`#0b1120` / `#111827`) chữ sáng (`#f8fafc`), luôn đảm bảo tương phản WCAG ≥ `4.5:1`.
- **Điều hướng & Modal an toàn**: Nút quay lại (`←`) quay đúng lịch sử trước đó (`router.history.back()` + fallback `/et24`); modal hỗ trợ Back (`history.pushState`) không gọi `window.history.back()` trong cleanup của `useEffect` để tránh tự đóng ở React StrictMode.

## 1. Ma trận bắt buộc: 5 khổ màn hình × 2 chế độ

| Thiết bị | Bề rộng |
|---|---|
| Điện thoại (iPhone) | 375px |
| iPad dọc | 768px |
| iPad ngang / laptop nhỏ | 1024px |
| Laptop | 1280px |
| Máy tính | 1440px |

Mỗi khổ kiểm ở **nền sáng** và **nền tối**. Đổi chế độ đúng như app làm (không chỉ thêm class `dark`):

```js
localStorage.setItem("toeicpart7-theme", dark ? "dark" : "light");
localStorage.setItem("et24-dark-mode", dark ? "1" : "0");
window.dispatchEvent(new Event("toeic-theme-change"));
```

## 2. Trang phải kiểm

- Trang có thay đổi + các trang dùng chung component đó (tra bằng grep tên component).
- Tối thiểu khi sửa phần dùng chung (`styles.css`, `site-chrome`, `vocab-studio`, `et24-workspace`, `practice-workspace`):
  `/`, `/chuyen-de`, `/chuyen-de/<slug>` (cả tab Luyện đề và Từ vựng), `/tu-vung`, `/tien-do`, trang đề ET (Full, P5, P6, P7, Chủ điểm).
- Trang đề ET và phần Gmail của `/tien-do` bị chặn đăng nhập: tạo trang xem thử tạm `src/routes/zz-xem-thu-*.tsx`
  render thẳng component, kiểm xong **xóa file** và `git checkout src/routeTree.gen.ts` trước khi commit.
- Cần dữ liệu (tiến độ, từ đã lưu): ghi dữ liệu mẫu vào localStorage `toeicpart7:progress:v1` của trình duyệt chạy thử
  (không bao giờ ghi vào tài khoản thật), phát `StorageEvent` để trang đọc lại, xóa sau khi kiểm.

## 3. Kiểm tự động: `scripts/ui-check.js`

Chạy dev server (preview `dev`), rồi trong trình duyệt:

```js
const src = await fetch("/@fs/D:/toeicpart7/scripts/ui-check.js?" + Date.now()).then((r) => r.text());
eval(src); // → { overflowX, overflow, lowContrast, lowContrastCount, tinyText }
```

Chạy nhanh cả ma trận trong 1 trang: tạo `iframe` rộng 375/768/1024/1280/1440px trỏ tới từng trang, đổi
sáng/tối trong `iframe.contentWindow`, chạy `contentWindow.eval(src)` (mỗi lần gọi công cụ ≤ 1 khổ màn hình để
không quá 45 giây). Kết quả phải là:

- `overflowX: false` và `overflow: []` — **không tràn ngang** (trừ phần nằm trong hàng cuộn `data-hscroll` / bảng cuộn).
- `lowContrastCount: 0` — chữ thường ≥ **4.5:1**, chữ lớn (≥ 24px hoặc ≥ 18.66px đậm) ≥ **3:1**.
- `tinyText: []` — không chữ nào dưới **11px**.

Nền ảnh/gradient (logo, thanh menu) script bỏ qua → nhìn bằng mắt trên ảnh chụp.

## 4. Kiểm bằng mắt & thao tác

- Chụp màn hình ít nhất khổ 375px (sáng + tối) và 1280px cho phần vừa sửa.
- Hàng chip/lựa chọn 1 dòng: vuốt được trên điện thoại/iPad; trên máy tính **kéo chuột** và **lăn chuột** cuộn ngang được
  (`data-hscroll`), mép còn nội dung có mờ dần, chip đang chọn có `aria-pressed`/`aria-current`.
- Bấm thử các nút chính của phần vừa sửa (chọn đáp án, lật thẻ, 1–4, chuyển văn bản, lọc…), xem console không có lỗi.
- Không có chữ thô/ký hiệu dữ liệu lọt ra (`---(131)---`, `[object Object]`, `-------` trong câu ví dụ).

## 5. Ghi lại khi báo cáo

Trong tin nhắn báo xong: ghi rõ đã kiểm những khổ nào, chế độ nào, trang nào, kết quả `ui-check`; phần nào **chưa**
kiểm được (ví dụ trang cần đăng nhập Gmail chỉ xem qua trang tạm) thì nói thẳng.
