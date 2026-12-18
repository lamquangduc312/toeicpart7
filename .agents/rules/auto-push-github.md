---
trigger: always_on
description: Tự động kiểm tra, commit và đẩy code lên GitHub (nhánh main) sau khi hoàn tất chỉnh sửa.
---

# Tự động đẩy code lên GitHub

Sau khi hoàn tất các thay đổi mã nguồn trong workspace này, hãy tự động thực hiện quy trình sau (không cần hỏi lại người dùng trừ khi gặp lỗi):

1. **Kiểm tra trước khi đẩy**:
   - Chạy `npx.cmd vitest run` (và `npm.cmd run build` nếu có thay đổi giao diện/cấu hình build).
   - Nếu có thay đổi nhìn thấy được trên trang: làm đủ `kiem-tra-giao-dien.md` (5 khổ màn hình × sáng/tối, `scripts/ui-check.js`).
   - Chỉ commit và push khi tất cả test, build và kiểm tra giao diện đều thành công.

2. **Commit & Push an toàn**:
   - Chạy `git status -sb` để kiểm tra danh sách file đã thay đổi.
   - Không commit các file nhạy cảm (`.env`, `.env.local`, khóa bí mật) hoặc file tạm.
   - Stage các file liên quan, tạo commit với thông điệp ngắn gọn theo chuẩn Conventional Commits (ví dụ: `feat: ...`, `fix: ...`, `style: ...`).
   - Chạy `git push origin main`.

3. **Bảo toàn lịch sử Git (tương thích Lovable)**:
   - **TUYỆT ĐỐI KHÔNG** dùng `git push --force`, `git push -f`, `git rebase`, hay `git commit --amend` đối với các commit đã đẩy lên `origin`.
   - Nếu `git push` bị từ chối do remote có commit mới hơn, dừng lại báo cho người dùng hoặc `git pull --no-rebase` trước khi push lại.
