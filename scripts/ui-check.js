// Kiểm tra giao diện trong trình duyệt (dán vào console hoặc chạy qua công cụ trình duyệt của Claude).
// Dùng theo .agents/rules/kiem-tra-giao-dien.md. Trả về:
//   overflowX  – trang có tràn ngang không (scrollWidth > chiều rộng màn hình)
//   overflow   – các phần tử thò ra ngoài màn hình mà không nằm trong vùng cuộn ngang
//   lowContrast – chữ có độ tương phản < 4.5:1 (chữ thường) / < 3:1 (chữ ≥ 18.66px đậm hoặc ≥ 24px)
//   tinyText   – chữ nhỏ hơn 11px
(() => {
  // Tắt hiệu ứng chuyển màu khi đo: vừa đổi sáng/tối xong, màu đang "chạy" giữa hai chế độ sẽ cho kết quả sai
  const freeze = document.createElement("style");
  freeze.textContent = "*,*::before,*::after{transition:none!important;animation:none!important}";
  document.head.append(freeze);
  void document.body.offsetHeight;
  const vw = document.documentElement.clientWidth;
  // Tailwind v4 dùng oklch(): tô màu lên canvas rồi đọc lại điểm ảnh → RGBA chính xác với mọi định dạng màu
  const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const cache = new Map();
  const rgba = (c) => {
    if (cache.has(c)) return cache.get(c);
    cv.clearRect(0, 0, 1, 1);
    cv.fillStyle = c;
    cv.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = cv.getImageData(0, 0, 1, 1).data;
    const v = [r, g, b, a / 255];
    cache.set(c, v);
    return v;
  };
  const lum = ([r, g, b]) => {
    const f = (x) => ((x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const bgOf = (el) => {
    const layers = [];
    for (let p = el; p; p = p.parentElement) {
      const st = getComputedStyle(p);
      const c = rgba(st.backgroundColor);
      if (c[3] > 0) layers.push(c);
      if (c[3] >= 1) break;
      // Nền là ảnh / gradient (logo, thanh menu): không đọc được màu → bỏ qua phần tử, kiểm bằng mắt
      if (st.backgroundImage && st.backgroundImage !== "none") return null;
    }
    let base = [255, 255, 255];
    for (const c of layers.reverse()) base = base.map((v, i) => v * (1 - c[3]) + c[i] * c[3]);
    return base;
  };
  const inHScroll = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (/(auto|hidden|scroll|clip)/.test(getComputedStyle(p).overflowX)) return true;
    }
    return false;
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.2;
  };
  const label = (el) => `${el.tagName.toLowerCase()}.${String(el.className).split(" ").slice(0, 4).join(".")} "${(el.textContent || "").trim().slice(0, 30)}"`;

  const all = [...document.querySelectorAll("body *")].filter(visible);
  const out = all.filter((e) => {
    const r = e.getBoundingClientRect();
    return (r.right > vw + 1 || r.left < -1) && !inHScroll(e);
  });
  const overflow = out.filter((e) => !out.includes(e.parentElement)).slice(0, 10).map(label);

  const lowContrast = [];
  const tinyText = [];
  for (const el of all) {
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own || el.closest("[aria-hidden='true'], svg, mark")) continue;
    const s = getComputedStyle(el);
    const fs = parseFloat(s.fontSize);
    if (fs < 11) tinyText.push(`${label(el)} ${fs}px`);
    const fg = rgba(s.color);
    const bg = bgOf(el);
    if (!bg) continue;
    const fgMix = fg.slice(0, 3).map((v, i) => v * fg[3] + bg[i] * (1 - fg[3]));
    const [a, b] = [lum(fgMix), lum(bg)].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    const large = fs >= 24 || (fs >= 18.66 && Number(s.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5) && !el.closest("button:disabled, [disabled]")) {
      lowContrast.push(`${label(el)} ${ratio.toFixed(2)}:1`);
    }
  }
  freeze.remove();
  return {
    width: vw,
    theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
    overflowX: document.documentElement.scrollWidth > vw,
    overflow,
    lowContrast: lowContrast.slice(0, 15),
    lowContrastCount: lowContrast.length,
    tinyText: tinyText.slice(0, 10),
  };
})();
