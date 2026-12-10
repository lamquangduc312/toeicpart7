# Hướng dẫn thêm hoặc cập nhật Chuyên đề TOEIC Part 7

Mỗi chuyên đề gồm 2 tệp đồng bộ với nhau:
1. `public/landing/<slug>.html` — giao diện Landing Page tương tác độc lập.
2. `src/data/topics/<slug>.ts` — dữ liệu JSON trích xuất từ `<script id="src">` và `<script id="labels">` trong file HTML để chế độ **Tóm tắt React**, **Luyện đề** và **Ôn câu sai** sử dụng.

*(Không lưu file `TOEIC_*_LandingPage.html` trùng lặp trong `src/data/topics/` nữa.)*

## Quy trình thêm chuyên đề mới (2 bước)

### Bước 1: Chạy script import tự động
```powershell
npm.cmd run import-topic -- --html "Đường\dẫn\TOEIC_TenChuyenDe_LandingPage.html" --slug ten_chuyen_de
```
Script sẽ tự động:
- Copy file HTML vào `public/landing/<slug>.html`
- Sinh file `src/data/topics/<slug>.ts`

### Bước 2: Đăng ký vào `src/data/topics/index.ts`
Thêm 1 dòng vào `loaders` và 1 mục `TopicMeta` vào mảng `TOPICS` theo hướng dẫn in ra trên màn hình.

### Bước 3: Kiểm tra dữ liệu
```powershell
npm.cmd run check
```
Lệnh này kiểm tra sự khớp nhau giữa `TOPICS`, `loaders`, `<slug>.ts`, `public/landing/<slug>.html` và đếm lại số bài / số câu hỏi / đáp án của từng chuyên đề.
