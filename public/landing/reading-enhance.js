/*
 * Đọc thoải mái cho Landing Page (Phần 1).
 *
 * A. "Phòng đọc" toàn màn hình cho 1.1 Đề gốc:
 *    - mỗi văn bản một cột cuộn riêng (hẹp quá thì tự chuyển sang tab VB1 | VB2 | VB3)
 *    - A− / A+ đổi cỡ chữ (nhớ lại cho lần sau), áp dụng cả trên trang thường
 *    - "Đọc + làm bài": văn bản bên trái, câu hỏi bên phải
 *    - phím tắt: 1/2/3 nhảy văn bản, +/− cỡ chữ, Q bật/tắt câu hỏi, Esc thoát
 * B. 1.2 Câu hỏi gốc: bản dịch tiếng Việt (lấy từ mục "Dịch câu hỏi") nằm ngay bên phải mỗi câu,
 *    không đánh dấu đáp án đúng cho tới khi đã chọn; theo nút "Che bản dịch" như phần còn lại.
 *
 * Được chèn vào mọi file landing bằng scripts/patch-landing.mjs (import-topic.mjs tự chèn cho chuyên đề mới).
 */
(function () {
  if (window.__readingEnhance) return;
  window.__readingEnhance = true;

  var FS_KEY = "rx-fs", VIEW_KEY = "rx-view", QUIZ_KEY = "rx-quiz";
  var FS_MIN = 14, FS_MAX = 22, FS_DEF = 16;

  function get(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, title) { var b = el("button", cls, text); b.type = "button"; if (title) { b.title = title; b.setAttribute("aria-label", title); } return b; }

  var css =
    /* cỡ chữ dùng chung */
    ".paper{font-size:var(--rx-fs)!important;line-height:1.65}" +
    ".paper .ln-kv,.paper .ln-concl,.paper .ln-sub{font-size:calc(var(--rx-fs) - 1px)!important}" +
    ".paper .ln-kv b{font-size:calc(var(--rx-fs) - 3px)!important}" +
    ".paper .ln-caps{font-size:calc(var(--rx-fs) + 4px)!important}" +
    ".q-stem{font-size:calc(var(--rx-fs) + .5px)}.opt,.rx-qvi-opt{font-size:calc(var(--rx-fs) - .5px)!important}" +
    /* nút trên tiêu đề mục */
    ".sub-h{flex-wrap:wrap}" +
    ".rx-tools{margin-left:auto;display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-weight:400}" +
    ".rx-b{border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:999px;padding:4px 12px;font:500 12.5px/1.5 var(--f-body);cursor:pointer;white-space:nowrap}" +
    ".rx-b:hover{border-color:var(--brand);color:var(--brand)}" +
    ".rx-b.pri{background:var(--brand);border-color:var(--brand);color:#fff}.rx-b.pri:hover{color:#fff;filter:brightness(1.08)}" +
    ".rx-b[aria-pressed=true]{background:var(--navy);border-color:var(--navy);color:#fff}" +
    ".rx-fsv{font-family:var(--f-mono);font-size:11.5px;color:var(--muted);min-width:34px;text-align:center}" +
    /* phòng đọc */
    ".rx-reader{position:fixed;inset:0;z-index:1000;background:var(--bg);display:flex;flex-direction:column;color:var(--ink)}" +
    ".rx-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 14px;border-bottom:1px solid var(--line);background:var(--surface)}" +
    ".rx-title{font-family:var(--f-display);font-weight:700;font-size:18px;letter-spacing:.02em;text-transform:uppercase;color:var(--navy-ink);margin-right:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".rx-title small{font-family:var(--f-mono);font-weight:400;font-size:11px;color:var(--muted);letter-spacing:.06em;margin-left:8px;text-transform:none}" +
    ".rx-grp{display:flex;align-items:center;gap:4px}" +
    ".rx-body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr)}" +
    ".rx-reader.with-quiz .rx-body{grid-template-columns:minmax(0,3fr) minmax(0,2fr)}" +
    ".rx-docs{min-height:0;display:flex;flex-direction:column}" +
    ".rx-dtabs{display:none;gap:6px;padding:10px 14px 0;flex-wrap:wrap}" +
    ".rx-reader.tabs .rx-dtabs{display:flex}" +
    ".rx-cols{flex:1;min-height:0;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:12px;padding:12px 14px}" +
    ".rx-col{min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:2px 4px 16px;border-radius:6px;outline:none}" +
    ".rx-col .paper{min-height:calc(100% - 4px)}" +
    ".rx-col.flash .paper{animation:rxflash 1s ease}" +
    "@keyframes rxflash{0%{box-shadow:0 0 0 3px var(--brand)}100%{box-shadow:var(--shadow)}}" +
    ".rx-reader.tabs .rx-cols{grid-auto-flow:row;grid-template-columns:minmax(0,1fr)}" +
    ".rx-reader.tabs .rx-col{display:none}.rx-reader.tabs .rx-col.on{display:block}" +
    ".rx-reader.tabs .rx-col .paper{max-width:900px;margin:0 auto}" +
    ".rx-quiz{display:none;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:12px 14px 24px;border-left:1px solid var(--line)}" +
    ".rx-reader.with-quiz .rx-quiz{display:block}" +
    ".rx-hint{font-family:var(--f-mono);font-size:11px;color:var(--muted);padding:0 14px 8px}" +
    "@media (max-width:900px){.rx-reader.with-quiz .rx-body{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) minmax(0,1fr)}" +
    ".rx-quiz{border-left:0;border-top:1px solid var(--line)}.rx-hint{display:none}.rx-title small{display:none}" +
    ".rx-top{padding:8px 10px;gap:6px}.rx-title{flex:1 1 100%;font-size:16px}.rx-b{padding:4px 9px}.rx-cols{padding:10px 8px;gap:8px}.rx-dtabs{padding:8px 8px 0}}" +
    /* câu hỏi song ngữ */
    ".quiz{container-type:inline-size}" +
    ".q.rx-bi{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 18px;align-items:start}" +
    ".rx-qen{display:flex;flex-direction:column;gap:8px;min-width:0}" +
    ".rx-qvi{border-left:1px dashed var(--line);padding-left:16px;display:flex;flex-direction:column;gap:6px;min-width:0;color:var(--vi)}" +
    ".rx-qvi .lang{display:block}" +
    ".rx-qvi-stem{font-weight:600;font-size:calc(var(--rx-fs) + .5px);line-height:1.45}" +
    ".rx-qvi-opts{display:grid;gap:6px}" +
    ".rx-qvi-opt{display:flex;gap:10px;align-items:flex-start;padding:8px 12px;border:1px solid transparent;border-radius:7px;line-height:1.45}" +
    ".rx-qvi-opt .k{font-family:var(--f-mono);font-weight:500;font-size:13px;color:var(--c);flex:0 0 auto;margin-top:1px}" +
    ".rx-qvi-opt.en{color:var(--muted);font-style:italic}" +
    ".q.rx-answered .rx-qvi-opt.correct{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 10%,transparent)}" +
    ".q.rx-answered .rx-qvi-opt.correct .k{color:var(--ok)}" +
    ".rx-qvi-hold{font-size:12.5px;color:var(--muted);font-style:italic}" +
    ".q.rx-hold:not(.rx-answered) .rx-qvi-opts{display:none}.q.rx-answered .rx-qvi-hold{display:none}" +
    "@container (max-width:700px){.q.rx-bi{grid-template-columns:minmax(0,1fr)}.rx-qvi{border-left:0;border-top:1px dashed var(--line);padding:10px 0 0;margin-top:6px}}";

  var st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);

  /* ---------- cỡ chữ ---------- */
  var fs = Math.min(FS_MAX, Math.max(FS_MIN, parseFloat(get(FS_KEY, FS_DEF)) || FS_DEF));
  var fsLabels = [];
  function applyFs() {
    document.documentElement.style.setProperty("--rx-fs", fs + "px");
    fsLabels.forEach(function (l) { l.textContent = fs + "px"; });
  }
  function bumpFs(d) { fs = Math.min(FS_MAX, Math.max(FS_MIN, fs + d)); set(FS_KEY, String(fs)); applyFs(); }
  function fsGroup() {
    var g = el("span", "rx-grp");
    var a = btn("rx-b", "A−", "Giảm cỡ chữ"), v = el("span", "rx-fsv"), b = btn("rx-b", "A+", "Tăng cỡ chữ");
    a.onclick = function () { bumpFs(-1); };
    b.onclick = function () { bumpFs(1); };
    fsLabels.push(v);
    g.appendChild(a); g.appendChild(v); g.appendChild(b);
    return g;
  }
  applyFs();

  /* ---------- B. bản dịch câu hỏi bên phải ---------- */
  function enhanceQuiz(quiz) {
    if (quiz.dataset.rx) return;
    quiz.dataset.rx = "1";
    var panel = quiz.closest("section[role=tabpanel]") || document;
    quiz.querySelectorAll(".q").forEach(function (q) {
      var noEl = q.querySelector(".q-no");
      var no = noEl ? noEl.textContent.trim() : "";
      var card = no && panel.querySelector('.qt-card[data-no="' + no + '"]');
      if (!card) return;
      var stemVi = card.querySelector(".stem .vi-t");
      var extra = card.querySelectorAll(":scope > p.vi-t");
      var en = el("div", "rx-qen");
      while (q.firstChild) en.appendChild(q.firstChild);
      var vi = el("div", "rx-qvi");
      vi.appendChild(el("span", "lang", "TIẾNG VIỆT"));
      if (stemVi) vi.appendChild(el("div", "rx-qvi-stem vi-r", stemVi.textContent));
      extra.forEach(function (p) { vi.appendChild(el("div", "vi-r", p.textContent)); });
      var opts = el("div", "rx-qvi-opts");
      var all = true, any = false;
      card.querySelectorAll(".qt-opt").forEach(function (o) {
        var k = o.querySelector(".k"), t = o.querySelector(".vi-t");
        var row = el("div", "rx-qvi-opt" + (o.classList.contains("correct") ? " correct" : "") + (t ? "" : " en"));
        row.appendChild(el("span", "k", k ? k.textContent : ""));
        var txt = t ? t.textContent : (o.querySelector("div > span, div") || o).textContent;
        row.appendChild(el("span", t ? "vi-r" : null, txt));
        if (t) any = true; else all = false;
        opts.appendChild(row);
      });
      if (opts.children.length) {
        vi.appendChild(opts);
        // chỉ một vài phương án có bản dịch → nhìn là đoán được đáp án, nên chờ chọn xong mới hiện
        if (!all && any) {
          q.classList.add("rx-hold");
          vi.appendChild(el("div", "rx-qvi-hold", "Chọn đáp án để xem bản dịch các phương án."));
        }
      }
      q.classList.add("rx-bi");
      q.appendChild(en);
      q.appendChild(vi);
    });
    quiz.addEventListener("click", function (e) {
      var o = e.target.closest(".opt");
      if (o) { var q = o.closest(".q"); if (q) q.classList.add("rx-answered"); return; }
      if (e.target.closest(".quiz-top .btn")) quiz.querySelectorAll(".q").forEach(function (q) { q.classList.remove("rx-answered"); });
    });
  }

  /* ---------- A. phòng đọc ---------- */
  var R = null; // trạng thái phòng đọc đang mở

  function openReader(panel, withQuiz) {
    if (R) return;
    var papers = panel.querySelectorAll(".papers .paper");
    if (!papers.length) return;
    var quiz = panel.querySelector(".quiz");
    var lesson = panel.querySelector(".lesson-head h2");
    var n = (panel.id.match(/bai(\d+)/) || [])[1];

    var ov = el("div", "rx-reader");
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-label", "Phòng đọc");
    var cs = getComputedStyle(panel.querySelector(".lesson-head") || panel);
    ov.style.setProperty("--c", cs.getPropertyValue("--c") || "var(--brand)");

    var top = el("div", "rx-top");
    var title = el("div", "rx-title", (n ? "Bài " + n + " · " : "") + (lesson ? lesson.textContent : "Phòng đọc"));
    title.appendChild(el("small", null, "1/2/3 văn bản · +/− cỡ chữ · Q câu hỏi · Esc thoát"));
    var view = get(VIEW_KEY, "cols");
    var seg = el("span", "rx-grp");
    var bCols = btn("rx-b", "▥ Cột song song", "Mỗi văn bản một cột");
    var bTabs = btn("rx-b", "▭ Từng văn bản", "Xem từng văn bản một");
    seg.appendChild(bCols); seg.appendChild(bTabs);
    var bQuiz = btn("rx-b", "☰ Đọc + làm bài", "Hiện câu hỏi bên phải (Q)");
    var bFull = btn("rx-b", "⛶", "Toàn màn hình");
    var bClose = btn("rx-b pri", "✕ Đóng", "Thoát phòng đọc (Esc)");
    [title, seg, fsGroup(), bQuiz, bFull, bClose].forEach(function (x) { top.appendChild(x); });
    applyFs();

    var body = el("div", "rx-body");
    var docs = el("div", "rx-docs");
    var dtabs = el("div", "rx-dtabs");
    var cols = el("div", "rx-cols");
    var colEls = [], tabEls = [];
    papers.forEach(function (p, i) {
      var c = el("div", "rx-col");
      c.tabIndex = 0;
      c.appendChild(p.cloneNode(true));
      cols.appendChild(c);
      colEls.push(c);
      var tag = p.querySelector(".paper-tag");
      var t = btn("rx-b", tag ? tag.textContent : "Văn bản " + (i + 1));
      t.onclick = function () { focusDoc(i); };
      dtabs.appendChild(t);
      tabEls.push(t);
    });
    docs.appendChild(dtabs);
    docs.appendChild(cols);
    var qbox = el("div", "rx-quiz");
    body.appendChild(docs);
    body.appendChild(qbox);
    ov.appendChild(top);
    ov.appendChild(body);

    var marker = null;
    if (quiz) { marker = document.createComment("rx-quiz"); quiz.parentNode.insertBefore(marker, quiz); }

    var cur = 0;
    function layout() {
      var tabs = view === "tabs" || (colEls.length > 1 && cols.clientWidth / colEls.length < 380);
      ov.classList.toggle("tabs", tabs);
      bCols.setAttribute("aria-pressed", String(view === "cols"));
      bTabs.setAttribute("aria-pressed", String(view === "tabs"));
      colEls.forEach(function (c, i) { c.classList.toggle("on", i === cur); });
      tabEls.forEach(function (t, i) { t.setAttribute("aria-pressed", String(i === cur)); });
    }
    function focusDoc(i) {
      if (i < 0 || i >= colEls.length) return;
      cur = i;
      layout();
      var c = colEls[i];
      c.focus({ preventScroll: true });
      c.classList.remove("flash"); void c.offsetWidth; c.classList.add("flash");
    }
    function setQuiz(on) {
      if (!quiz) on = false;
      ov.classList.toggle("with-quiz", on);
      bQuiz.setAttribute("aria-pressed", String(on));
      if (on && quiz.parentNode !== qbox) qbox.appendChild(quiz);
      set(QUIZ_KEY, on ? "1" : "0");
      requestAnimationFrame(layout);
    }
    bCols.onclick = function () { view = "cols"; set(VIEW_KEY, view); layout(); };
    bTabs.onclick = function () { view = "tabs"; set(VIEW_KEY, view); layout(); };
    bQuiz.onclick = function () { setQuiz(!ov.classList.contains("with-quiz")); };
    if (!quiz) bQuiz.hidden = true;
    bFull.onclick = function () {
      if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
      else if (ov.requestFullscreen) ov.requestFullscreen().catch(function () {});
    };
    bClose.onclick = closeReader;

    function onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === "Escape") { e.preventDefault(); closeReader(); }
      else if (/^[1-9]$/.test(e.key)) { e.preventDefault(); focusDoc(+e.key - 1); }
      else if (e.key === "+" || e.key === "=") { e.preventDefault(); bumpFs(1); }
      else if (e.key === "-" || e.key === "_") { e.preventDefault(); bumpFs(-1); }
      else if (e.key === "q" || e.key === "Q") { e.preventDefault(); setQuiz(!ov.classList.contains("with-quiz")); }
    }
    // "Che bản dịch": bấm để xem từng chỗ, như trên trang
    ov.addEventListener("click", function (e) {
      var a = e.target.closest(".q-fb a");
      if (a) { closeReader(); return; } // "Xem dấu vết truy xuất" nằm ở trang chính
      if (!document.body.classList.contains("recall")) return;
      var v = e.target.closest(".vi-r");
      if (v) v.classList.toggle("peek");
    }, true);

    document.body.appendChild(ov);
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", layout);
    R = { ov: ov, quiz: quiz, marker: marker, onKey: onKey, layout: layout, from: document.activeElement };
    setQuiz(withQuiz == null ? get(QUIZ_KEY, "0") === "1" : withQuiz);
    layout();
    focusDoc(0);
    if (ov.requestFullscreen && !document.fullscreenElement) ov.requestFullscreen().catch(function () {});
  }

  function closeReader() {
    if (!R) return;
    var r = R; R = null;
    if (r.quiz && r.marker && r.marker.parentNode) { r.marker.parentNode.insertBefore(r.quiz, r.marker); r.marker.remove(); }
    if (document.fullscreenElement === r.ov) document.exitFullscreen().catch(function () {});
    document.removeEventListener("keydown", r.onKey);
    window.removeEventListener("resize", r.layout);
    r.ov.remove();
    document.body.style.overflow = "";
    if (r.from && r.from.focus) try { r.from.focus({ preventScroll: true }); } catch (e) {}
  }

  function addTools(sub, panel, withQuiz) {
    var h = sub.querySelector(".sub-h");
    if (!h || h.querySelector(".rx-tools")) return;
    var t = el("span", "rx-tools");
    var open = btn("rx-b pri", withQuiz ? "☰ Đọc + làm bài toàn màn hình" : "⛶ Phòng đọc toàn màn hình");
    open.onclick = function () { openReader(panel, withQuiz); };
    t.appendChild(open);
    t.appendChild(fsGroup());
    h.appendChild(t);
    applyFs();
  }

  function enhancePanel(panel) {
    var papers = panel.querySelector(".papers");
    if (papers) addTools(papers.closest(".sub"), panel, false);
    var quiz = panel.querySelector(".quiz");
    if (quiz) {
      enhanceQuiz(quiz);
      if (papers) addTools(quiz.closest(".sub"), panel, true);
    }
  }

  function scan() {
    document.querySelectorAll("section[role=tabpanel]").forEach(function (p) {
      if (p.firstChild && !p.dataset.rx) { p.dataset.rx = "1"; enhancePanel(p); }
    });
  }
  function init() {
    scan();
    var main = document.getElementById("main");
    if (main) new MutationObserver(scan).observe(main, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
