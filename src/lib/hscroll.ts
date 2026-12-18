/**
 * Hàng chip / lựa chọn 1 dòng vuốt ngang trên MỌI màn hình (điện thoại, iPad, laptop, PC).
 * Gắn `data-hscroll` vào phần tử có `overflow-x-auto`, rồi gọi installHScroll() một lần (ở __root):
 *  - Cảm ứng / trackpad: vuốt ngang sẵn có của trình duyệt.
 *  - Chuột: kéo-thả để cuộn ngang (không mở chip khi vừa kéo xong); lăn chuột dọc → cuộn ngang
 *    (hết hàng thì trả lại cuộn trang bình thường).
 *  - Mép còn chip bị che sẽ mờ dần (CSS theo `data-hs="start|end|both"`) để biết còn kéo được.
 *  - Lần đầu hiện hàng: chip đang chọn (aria-current / aria-pressed="true" / data-active) tự cuộn vào giữa.
 */
const SEL = "[data-hscroll]";

function updateEdges(el: HTMLElement) {
  const max = el.scrollWidth - el.clientWidth;
  if (max <= 1) {
    el.removeAttribute("data-hs");
    return;
  }
  const start = el.scrollLeft > 2;
  const end = el.scrollLeft < max - 2;
  el.setAttribute("data-hs", start && end ? "both" : start ? "start" : end ? "end" : "none");
}

function centerActive(el: HTMLElement) {
  const a = el.querySelector<HTMLElement>('[aria-current]:not([aria-current="false"]), [aria-pressed="true"], [data-active="true"]');
  if (!a || el.scrollWidth <= el.clientWidth) return;
  el.scrollLeft = a.offsetLeft - el.clientWidth / 2 + a.offsetWidth / 2;
}

export function installHScroll(): () => void {
  if (typeof window === "undefined") return () => {};
  const seen = new WeakSet<HTMLElement>();
  const refresh = () => {
    document.querySelectorAll<HTMLElement>(SEL).forEach((el) => {
      if (!seen.has(el)) {
        seen.add(el);
        centerActive(el);
      }
      updateEdges(el);
    });
  };

  let raf = 0;
  const schedule = () => {
    if (raf) return;
    raf = window.requestAnimationFrame(() => {
      raf = 0;
      refresh();
    });
  };

  const onScroll = (e: Event) => {
    const t = e.target;
    if (t instanceof HTMLElement && t.matches(SEL)) updateEdges(t);
  };

  // Kéo bằng chuột
  let drag: { el: HTMLElement; x: number; left: number; moved: boolean } | null = null;
  const onDown = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = (e.target as Element | null)?.closest<HTMLElement>(SEL);
    if (!el || el.scrollWidth <= el.clientWidth) return;
    drag = { el, x: e.clientX, left: el.scrollLeft, moved: false };
  };
  const onMove = (e: PointerEvent) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 5) return;
    drag.moved = true;
    drag.el.style.cursor = "grabbing";
    drag.el.scrollLeft = drag.left - dx;
  };
  const onUp = () => {
    if (!drag) return;
    const { el, moved } = drag;
    el.style.cursor = "";
    drag = null;
    if (moved) {
      // Vừa kéo xong: chặn cú click kèm theo để không vô tình chọn chip
      const block = (ev: Event) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      el.addEventListener("click", block, { capture: true, once: true });
      window.setTimeout(() => el.removeEventListener("click", block, { capture: true }), 0);
    }
  };

  // Lăn chuột dọc trên hàng chip → cuộn ngang (trackpad vuốt ngang thì để trình duyệt tự xử lý)
  const onWheel = (e: WheelEvent) => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const el = (e.target as Element | null)?.closest<HTMLElement>(SEL);
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    if (max <= 1) return;
    const canMove = e.deltaY > 0 ? el.scrollLeft < max - 1 : el.scrollLeft > 0;
    if (!canMove) return;
    e.preventDefault();
    el.scrollLeft += e.deltaY;
  };

  const mo = new MutationObserver(schedule);
  mo.observe(document.body, { childList: true, subtree: true });
  document.addEventListener("scroll", onScroll, true);
  document.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  document.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("resize", schedule);
  refresh();

  return () => {
    mo.disconnect();
    if (raf) window.cancelAnimationFrame(raf);
    document.removeEventListener("scroll", onScroll, true);
    document.removeEventListener("pointerdown", onDown);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    document.removeEventListener("wheel", onWheel);
    window.removeEventListener("resize", schedule);
  };
}
