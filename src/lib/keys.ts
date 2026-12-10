/** Kiểm tra người dùng đang nhập trong ô input/textarea/select để không chặn phím tắt. */
export function typingTarget(t: EventTarget | null): boolean {
  return (
    t instanceof HTMLElement &&
    (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))
  );
}

/** Phím 1–4 hoặc A–D -> chỉ số phương án (0..count-1), trả -1 nếu không khớp. */
export function optionKey(key: string, count: number): number {
  const i = /^[1-9]$/.test(key) ? Number(key) - 1 : "abcd".indexOf(key.toLowerCase());
  return key.length === 1 && i >= 0 && i < count ? i : -1;
}
