---
trigger: model_decision
description: Quy tắc bổ sung và ôn tập từ vựng theo Collocation từ các câu làm sai (ET24 & Chuyên đề).
---

# Quy tắc học & bổ sung từ vựng theo Collocation từ câu sai

Khi người dùng làm sai câu hỏi hoặc yêu cầu bổ sung từ vựng từ câu sai, hãy áp dụng quy tắc sau:

1. **Ưu tiên học theo cụm (Collocation), không học từ đơn lẻ**:
   - Ghi nhận cả cụm từ tự nhiên xuất hiện trong câu (ví dụ: `meet high standards`, thay vì chỉ ghi `standards`).
   - Kèm theo các collocation mở rộng cùng động từ/danh từ gốc trong trường `colloc` / `collocations` (ví dụ: `meet requirements / expectations / deadlines`).

2. **Đầy đủ công cụ ôn tập ngay tại chỗ & trong Từ vựng SM-2**:
   - Mọi từ/cụm từ trích từ câu sai (`q.vocab`) phải có đủ 3 công cụ tương tác:
     1. **Phát âm**: Nút nghe chuẩn (`1.0x`) và nghe chậm (`0.8x`) qua `speakEnglish`.
     2. **Tra từ điển**: Tra nhanh ngay trên app (`DictionaryModal`) và liên kết trực tiếp Longman / Oxford.
     3. **Lưu ôn lặp lại (SM-2)**: Nút `+ Lưu để ôn` dùng `saveCustomVocab` (lưu với `slug: "et24"`, kèm `meaning`, `collocations`, và câu ví dụ song ngữ từ câu sai) để tự động xuất hiện trong tab **Ôn hôm nay** của trang `/tu-vung`.

3. **Gợi ý phương pháp học cho người dùng**:
   - Đọc to cả cụm từ theo giọng đọc mẫu -> xem nghĩa & collocation mở rộng -> tra từ điển nếu cần kiểm tra ngữ cảnh dùng -> bấm **Lưu để ôn** để hệ thống lặp lại ngắt quãng (SM-2) nhắc ôn lại đúng hạn.
