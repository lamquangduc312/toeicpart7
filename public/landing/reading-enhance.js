/*
 * Đọc thoải mái cho Landing Page (Phần 1) + banner chuyên đề gọn (bỏ dòng "Chuyên đề…", mô tả phương pháp, nút bài 1 dòng).
 *
 * A. "Phòng đọc" toàn màn hình cho 1.1 Đề gốc:
 *    - mỗi văn bản một cột cuộn riêng (hẹp quá thì tự chuyển sang tab VB1 | VB2 | VB3)
 *    - A− / A+ đổi cỡ chữ (nhớ lại cho lần sau), áp dụng cả trên trang thường
 *    - "Đọc + làm bài": văn bản bên trái, câu hỏi bên phải
 *    - phím tắt: 1/2/3 nhảy văn bản, +/− cỡ chữ, Q bật/tắt câu hỏi, T bấm giờ, P tạm dừng, Esc thoát
 *    - bấm giờ ~1 phút/câu (5 câu = 5 phút): đếm ngược rồi đếm phần vượt, tạm dừng làm mờ bài,
 *      ẩn bản dịch khi đang làm, chọn đủ câu là tự dừng và chấm; bảng kết quả + 5 lượt gần nhất
 *      (localStorage "rx-hist:<slug>:panel-baiN")
 * B. 1.2 Câu hỏi gốc: bản dịch tiếng Việt (lấy từ mục "Dịch câu hỏi") nằm ngay bên phải mỗi câu,
 *    không đánh dấu đáp án đúng cho tới khi đã chọn; theo nút "Che bản dịch" như phần còn lại.
 *
 * Được chèn vào mọi file landing bằng scripts/patch-landing.mjs (import-topic.mjs tự chèn cho chuyên đề mới).
 */
(function () {
  if (window.__readingEnhance) return;
  window.__readingEnhance = true;

  // Đồng bộ font chữ với ET24 / Chuyên đề / Từ vựng / Tiến độ (Be Vietnam Pro + Baloo 2)
  if (document.head && !document.querySelector('link[href*="Baloo+2"]')) {
    var fontLink = document.createElement("link");
    fontLink.rel = "stylesheet";
    fontLink.href = "https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&display=swap";
    document.head.appendChild(fontLink);
  }

  var FS_KEY = "rx-fs", QFS_KEY = "rx-qfs", VIEW_KEY = "rx-view", QUIZ_KEY = "rx-quiz", SPLIT_KEY = "rx-split", THEME_KEY = "rx-theme";
  // mặc định theo màn hình (phương án A): iPhone 17/17, iPad·Laptop 18/17, Desktop 19/18
  var FS_MIN = 14, FS_MAX = 28;
  function defFsFor(k) {
    var w = window.innerWidth || 1280;
    if (w < 640) return 17;
    if (w < 1280) return k === "q" ? 17 : 18;
    return k === "q" ? 18 : 19;
  }

  function get(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, title) { var b = el("button", cls, text); b.type = "button"; if (title) { b.title = title; b.setAttribute("aria-label", title); } return b; }

  var css =
    /* cỡ chữ dùng chung – phương án A */
    ".paper{font-size:var(--rx-fs)!important;line-height:1.7;max-width:72ch}" +
    ".paper .ln-kv,.paper .ln-concl,.paper .ln-sub{font-size:calc(var(--rx-fs) - 1px)!important}" +
    ".paper .ln-kv b{font-size:calc(var(--rx-fs) - 2px)!important}" +
    ".paper .ln-caps{font-size:calc(var(--rx-fs) + 4px)!important}" +
    ".q-stem{font-size:var(--rx-qfs);line-height:1.5}.opt,.rx-qvi-opt{font-size:calc(var(--rx-qfs) - 1px)!important;line-height:1.5;min-height:44px}" +
    ".q-fb{font-size:clamp(15px,calc(14px + 0.15625vw),16px);line-height:1.6}" +
    ".rx-fsl{font-size:12px;color:var(--muted);margin-right:2px}" +
    ".rx-theme{font-size:14px;line-height:1.3;padding:4px 10px}" +
    ".bar-in .rx-theme{flex:0 0 auto}" +
    /* nút trên tiêu đề mục */
    ".sub-h{flex-wrap:wrap}" +
    ".rx-tools{margin-left:auto;display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-weight:400}" +
    ".rx-b{border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:999px;padding:4px 12px;font:500 12.5px/1.5 var(--f-body);cursor:pointer;white-space:nowrap}" +
    ".rx-b:hover{border-color:var(--brand);color:var(--brand)}" +
    ".rx-b.pri{background:var(--brand);border-color:var(--brand);color:#fff}.rx-b.pri:hover{color:#fff;filter:brightness(1.08)}" +
    ".rx-b[aria-pressed=true]{background:var(--navy);border-color:var(--navy);color:#fff}" +
    ".rx-fsv{font-family:var(--f-mono);font-size:12px;color:var(--muted);min-width:34px;text-align:center}" +
    /* phòng đọc */
    ".rx-reader{position:fixed;inset:0;z-index:1000;background:var(--bg);display:flex;flex-direction:column;color:var(--ink)}" +
    ".rx-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 14px;border-bottom:1px solid var(--line);background:var(--surface)}" +
    ".rx-title{font-family:var(--f-display);font-weight:700;font-size:18px;letter-spacing:.02em;text-transform:uppercase;color:var(--navy-ink);margin-right:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".rx-title{flex:0 1 auto;cursor:default}" +
    ".rx-b.rx-ic{min-width:32px;padding:4px 9px;text-align:center}" +
    ".rx-help{font-family:var(--f-mono);font-size:12px;color:var(--muted);padding:6px 14px;border-bottom:1px solid var(--line);background:var(--surface)}" +
    ".rx-top>.rx-timer{margin-left:auto}" +
    ".rx-grp{display:flex;align-items:center;gap:4px}" +
    ".rx-body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr)}" +
    ".rx-reader.with-quiz .rx-body{grid-template-columns:minmax(0,calc(var(--rx-split,60) * 1%)) 10px minmax(0,1fr)}" +
    ".rx-split-h{display:none;cursor:col-resize;position:relative;touch-action:none;user-select:none}" +
    ".rx-reader.with-quiz .rx-split-h{display:block}" +
    ".rx-split-h::before{content:'';position:absolute;top:0;bottom:0;left:4px;width:2px;background:var(--line)}" +
    ".rx-split-h::after{content:'⋮';position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);background:var(--surface);border:1px solid var(--line);border-radius:6px;padding:6px 1px;font-size:13px;line-height:1;color:var(--muted)}" +
    ".rx-split-h:hover::before,.rx-split-h.drag::before{background:var(--brand)}" +
    ".rx-split-h:hover::after,.rx-split-h.drag::after{border-color:var(--brand);color:var(--brand)}" +
    ".rx-reader.dragging{cursor:col-resize;user-select:none}.rx-reader.dragging iframe{pointer-events:none}" +
    ".rx-docs{min-height:0;display:flex;flex-direction:column}" +
    ".rx-dtabs{display:none;gap:6px;padding:10px 14px 0;flex-wrap:wrap}" +
    ".rx-reader.tabs .rx-dtabs,.rx-reader.scroll .rx-dtabs{display:flex}" +
    ".rx-cols{flex:1;min-height:0;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:12px;padding:12px 14px;position:relative}" +
    ".rx-col{min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:2px 4px 16px;border-radius:6px;outline:none}" +
    ".rx-col .paper{min-height:calc(100% - 4px)}" +
    ".rx-col.flash .paper{animation:rxflash 1s ease}" +
    "@keyframes rxflash{0%{box-shadow:0 0 0 3px var(--brand)}100%{box-shadow:var(--shadow)}}" +
    ".rx-reader.tabs .rx-cols{grid-auto-flow:row;grid-template-columns:minmax(0,1fr)}" +
    ".rx-reader.tabs .rx-col{display:none}.rx-reader.tabs .rx-col.on{display:block}" +
    /* cuộn liền: 3 văn bản nối tiếp trong một khung cuộn */
    ".rx-reader.scroll .rx-cols{display:block;overflow-y:auto;overscroll-behavior:contain;scroll-behavior:auto}" +
    ".rx-reader.scroll .rx-col{overflow:visible;padding:2px 0 14px}" +
    ".rx-reader.scroll .rx-col .paper{min-height:0}" +
    ".rx-quiz{display:none;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:12px 14px 24px}" +
    ".rx-reader.with-quiz .rx-quiz{display:block}" +
    ".rx-hint{font-family:var(--f-mono);font-size:12px;color:var(--muted);padding:0 14px 8px}" +
    "@media (max-width:900px){.rx-reader.with-quiz .rx-body{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) minmax(0,1fr)}" +
    ".rx-reader.with-quiz .rx-split-h{display:none}.rx-quiz{border-top:1px solid var(--line)}.rx-hint{display:none}.rx-title small{display:none}" +
    ".rx-top{padding:8px 10px;gap:6px}.rx-title{flex:1 1 100%;font-size:16px}.rx-b{padding:4px 9px}.rx-cols{padding:10px 8px;gap:8px}.rx-dtabs{padding:8px 8px 0}}" +
    /* câu hỏi song ngữ */
    ".quiz{container-type:inline-size}" +
    ".q.rx-bi{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 18px;align-items:start}" +
    ".rx-qen{display:flex;flex-direction:column;gap:8px;min-width:0}" +
    ".rx-qvi{border-left:1px dashed var(--line);padding-left:16px;display:flex;flex-direction:column;gap:6px;min-width:0;color:var(--vi)}" +
    ".rx-qvi-stem{font-weight:600;font-size:var(--rx-qfs);line-height:1.5}" +
    ".rx-qvi-opts{display:grid;gap:6px}" +
    ".rx-qvi-opt{display:flex;gap:10px;align-items:flex-start;padding:8px 12px;border:1px solid transparent;border-radius:7px;line-height:1.5;min-height:44px}" +
    ".rx-qvi-opt .k{font-family:var(--f-mono);font-weight:500;font-size:13px;color:var(--c);flex:0 0 auto;margin-top:1px}" +
    ".rx-qvi-opt.en{color:var(--muted);font-style:italic}" +
    ".q.rx-answered .rx-qvi-opt.correct{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 10%,transparent)}" +
    ".q.rx-answered .rx-qvi-opt.correct .k{color:var(--ok)}" +
    ".rx-qvi-hold{font-size:12.5px;color:var(--muted);font-style:italic}" +
    ".q.rx-hold:not(.rx-answered) .rx-qvi-opts{display:none}.q.rx-answered .rx-qvi-hold{display:none}" +
    /* gợi ý dịch hover + song ngữ + selection bar + tra từ + chẩn đoán */
    ".rx-tip{position:sticky;bottom:8px;margin:0 14px 8px;padding:10px 14px;border-radius:12px;border:1px solid var(--brand);background:var(--surface);box-shadow:var(--shadow);font-size:clamp(15px,calc(14px + 0.15625vw),16px);line-height:1.6;color:var(--vi);z-index:5;display:none}" +
    ".rx-tip.on{display:flex;gap:10px;align-items:flex-start;justify-content:space-between}" +
    ".rx-bi-pane{display:none;max-height:36%;overflow-y:auto;border-top:1px solid var(--line);background:var(--surface-2);padding:12px 16px;font-size:clamp(15px,calc(14px + 0.15625vw),16px);line-height:1.6}" +
    ".rx-bi-pane.on{display:block}" +
    ".rx-bi-item{padding:6px 0;border-bottom:1px dashed var(--line)}.rx-bi-item:last-child{border-bottom:0}" +
    ".rx-bi-item .en{color:var(--ink);font-weight:500}.rx-bi-item .vi{color:var(--vi);margin-top:2px}" +
    ".rx-qpeek{margin-left:auto;border:1px solid var(--line);background:var(--surface);color:var(--muted);border-radius:999px;padding:2px 9px;font-size:12px;cursor:pointer}" +
    ".rx-qpeek:hover,.rx-q.peek-vi .rx-qpeek{border-color:var(--brand);color:var(--brand)}" +
    ".q.peek-vi .rx-qvi{display:flex!important}" +
    ".rx-selbar{display:none;align-items:center;gap:6px;flex-wrap:wrap;padding:6px 14px;border-bottom:1px solid var(--line);background:var(--ochre-soft);font-size:12.5px}" +
    ".rx-selbar.on{display:flex}" +
    ".rx-selbar .term{font-weight:700;color:var(--ink);max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-right:auto}" +
    ".rx-modal-bg{position:fixed;inset:0;z-index:1100;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:14px}" +
    ".rx-modal{width:100%;max-width:620px;max-height:88vh;display:flex;flex-direction:column;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);overflow:hidden}" +
    ".rx-modal-h{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 16px;border-bottom:1px solid var(--line);background:var(--surface-2)}" +
    ".rx-modal-b{flex:1;overflow-y:auto;padding:16px;font-size:15px;line-height:1.6}" +
    "@media (max-width:767px){.rx-modal input,.rx-modal textarea,.rx-modal select{font-size:16px!important}}" +
    ".rx-modal-f{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 16px;border-top:1px solid var(--line);background:var(--surface-2)}" +
    ".rx-tag{display:inline-block;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:600;border:1px solid var(--line);background:var(--surface);margin:2px;cursor:pointer}" +
    ".rx-tag.syn{border-color:#c7d2fe;color:#3730a3;background:#eef2ff}" +
    ".rx-tag.ant{border-color:#fecdd3;color:#9f1239;background:#fff1f2}" +
    ".rx-diag{margin-top:12px;padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:var(--surface-2);font-size:13px;line-height:1.5}" +
    ".rx-diag h4{margin:0 0 6px;font-size:13.5px;font-weight:700;color:var(--navy-ink)}" +
    ".rx-diag ul{margin:0;padding-left:18px;display:grid;gap:4px}" +
    ".rx-diag-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}" +
    /* 7 dạng câu hỏi + thanh nhịp 4 chặng + đánh dấu điểm giao thoa + ẩn 1.3 */
    ".rx-qtype{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:1px 8px;font-size:11.5px;font-weight:600;border:1px solid var(--line);background:var(--surface-2);color:var(--muted);margin-left:6px;white-space:nowrap}" +
    ".rx-qtype.p1{border-color:#6ee7b7;color:#047857;background:rgba(16,185,129,.12)}" +
    ".rx-qtype.p2{border-color:#93c5fd;color:#1d4ed8;background:rgba(59,130,246,.12)}" +
    ".rx-qtype.p3{border-color:#fcd34d;color:#b45309;background:rgba(245,158,11,.12)}" +
    "[data-theme=dark] .rx-qtype.p1{color:#6ee7b7}[data-theme=dark] .rx-qtype.p2{color:#93c5fd}[data-theme=dark] .rx-qtype.p3{color:#fcd34d}" +
    ".rx-quiz-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px}" +
    ".rx-pace{display:none;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin-bottom:8px;font-size:11.5px}" +
    ".rx-pace.on{display:grid}" +
    ".rx-pace-s{padding:4px 6px;border-radius:7px;border:1px solid var(--line);background:var(--surface);color:var(--muted);text-align:center;line-height:1.25}" +
    ".rx-pace-s b{display:block;font-family:var(--f-mono);font-size:11px}" +
    ".rx-pace-s.now{border-color:var(--brand);background:color-mix(in srgb,var(--brand) 14%,var(--surface));color:var(--ink)}" +
    "mark.rx-pin{background:#fef08a;color:#0f172a;padding:0 3px;border-radius:4px;cursor:pointer}" +
    "[data-theme=dark] mark.rx-pin{background:#eab308;color:#0f172a}" +
    ".rx-sub13-hold{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;border-radius:10px;border:1px dashed var(--line);background:var(--surface);color:var(--muted);font-size:14px}" +
    ".rx-sub13-masked>*:not(.sub-h):not(.rx-sub13-hold){display:none!important}" +
    ".rx-plan{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:7px 10px;margin-bottom:8px;border-radius:10px;border:1px solid var(--line);background:var(--surface);font-size:12.5px}" +
    ".rx-plan-lbl{font-weight:700;color:var(--ink);margin-right:2px}" +
    ".rx-plan-chip{display:inline-flex;align-items:center;gap:4px;border:1px solid var(--line);background:var(--surface-2);color:var(--ink);border-radius:999px;padding:2px 9px;font-size:12px;cursor:pointer}" +
    ".rx-plan-chip:hover{border-color:var(--brand);color:var(--brand)}" +
    ".rx-plan-chip.done{opacity:.5;text-decoration:line-through}";
    /* bấm giờ */
    ".rx-b.rx-go{background:var(--emerald);border-color:var(--emerald);color:#fff}.rx-b.rx-go:hover{color:#fff;filter:brightness(1.08)}" +
    ".rx-sum{font-family:var(--f-mono);font-size:11.5px}.rx-sum.bad{color:var(--bad)}.rx-sum.good{color:var(--ok)}" +
    ".rx-timer .rx-clock,.rx-timer .rx-tbar,.rx-timer .rx-tcount,.rx-timer .rx-run{display:none}" +
    ".rx-timer.on .rx-go{display:none}" +
    ".rx-timer.on .rx-clock,.rx-timer.on .rx-tbar,.rx-timer.on .rx-tcount,.rx-timer.on .rx-run{display:inline-flex}" +
    ".rx-timer.done .rx-clock{display:inline-flex;color:var(--muted)}" +
    ".rx-clock{font-family:var(--f-mono);font-weight:500;font-size:20px;min-width:66px;justify-content:center;color:var(--ink);font-variant-numeric:tabular-nums}" +
    ".rx-timer.over .rx-clock{color:var(--bad)}" +
    ".rx-tbar{width:90px;height:6px;border-radius:3px;background:var(--surface-2);overflow:hidden;border:1px solid var(--line)}" +
    ".rx-tbar i{display:block;height:100%;width:0;background:var(--emerald);transition:width .25s linear}" +
    ".rx-timer.over .rx-tbar i{background:var(--bad)}" +
    ".rx-tcount{font-family:var(--f-mono);font-size:12px;color:var(--muted);min-width:30px}" +
    ".rx-timing .rx-qvi{display:none!important}.rx-timing .q.rx-bi{grid-template-columns:minmax(0,1fr)}" +
    ".rx-timing .quiz-top .btn{display:none}" +
    ".opt.rx-pick{border-color:var(--brand);background:color-mix(in srgb,var(--brand) 14%,var(--surface))}.opt.rx-pick .k{color:var(--brand);font-weight:700}" +
    ".rx-paused .rx-cols,.rx-paused .rx-quiz{filter:blur(9px);pointer-events:none;user-select:none}" +
    ".rx-paused .rx-body{position:relative}" +
    ".rx-paused .rx-body::after{content:'⏸ Đang tạm dừng · bấm Tiếp tục (P) để làm tiếp';position:absolute;top:40%;left:50%;transform:translate(-50%,-50%);background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow);border-radius:10px;padding:14px 20px;font-weight:600}" +
    ".rx-result{border:1px solid var(--line);border-left:4px solid var(--brand);background:var(--surface);border-radius:10px;padding:14px 16px;display:flex;flex-direction:column;gap:12px}" +
    ".rx-res-big{display:flex;flex-wrap:wrap;gap:10px 26px}" +
    ".rx-stat{display:flex;flex-direction:column}.rx-stat b{font-family:var(--f-display);font-size:30px;line-height:1;font-variant-numeric:tabular-nums}" +
    ".rx-stat span{font-size:12px;color:var(--muted)}.rx-stat.bad b{color:var(--bad)}.rx-stat.good b{color:var(--ok)}" +
    ".rx-splits{display:flex;flex-wrap:wrap;gap:6px}" +
    ".rx-split{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:7px;padding:5px 10px;font-size:12.5px;min-width:120px}" +
    ".rx-split b{font-family:var(--f-mono);font-weight:500}.rx-split.ok b{color:var(--ok)}.rx-split.bad b{color:var(--bad)}" +
    ".rx-split span{color:var(--muted)}.rx-split.slow{background:var(--ochre-soft);border-color:var(--ochre)}" +
    ".rx-hist{display:flex;flex-direction:column;gap:3px;font-size:13px;border-top:1px dashed var(--line);padding-top:10px}" +
    ".rx-hrow{display:grid;grid-template-columns:90px 50px minmax(0,1fr) auto;gap:10px;color:var(--muted)}" +
    ".rx-hrow b{font-family:var(--f-mono);font-weight:500;color:var(--ink)}.rx-hrow .bad{color:var(--bad)}.rx-hrow .good{color:var(--ok)}" +
    ".rx-hrow.now{color:var(--ink);font-weight:600}" +
    "@container (max-width:700px){.q.rx-bi{grid-template-columns:minmax(0,1fr)}.rx-qvi{border-left:0;border-top:1px dashed var(--line);padding:10px 0 0;margin-top:6px}}";

  /* nền tối: giữ navy, nâng mọi chữ lên tối thiểu 4.5:1 (đo trên nền thẻ #111827) */
  var D = ':root[data-theme="dark"] ';
  var accentText = [".q-no", ".opt .k", ".q-fb a", ".paper-tag", ".strat-t", ".sub-h .sn", ".src b", ".toc a b", ".lesson-head:not(.rx-lh) .big-n", ".lesson-head .en-t",
    ".box .n", ".ln-num b", ".ln-concl b", ".qt-opt .k", ".mx-l .i", ".an-h .no", ".lbl", ".fstep h5 span", ".rx-qvi-opt .k", ".tab .door", ".step .when b", ".bi-doc"];
  var cssDark =
    D + "{--vi:#F3E3B5;--brand:#2563EB;--bad:#FF7A93;--ok:#34D399;--accent-t:#8AB4FF}" +
    accentText.map(function (s) { return D + s; }).join(",") + "{color:var(--accent-t)!important}" +
    D + ".paper-tag{border-color:color-mix(in srgb,var(--accent-t) 45%,transparent)!important}" +
    // nền đặc có chữ trắng: dùng tông đậm để chữ trắng đạt ≥4.5:1
    D + ".rx-b.pri," + D + ".vx-btn.go{background:#2563EB!important;border-color:#2563EB!important;color:#fff!important}" +
    D + ".rx-b.rx-go{background:#047857!important;border-color:#047857!important}" +
    D + ".part-h .pn{background:#C8102E!important}" +
    D + ".an-h .key," + D + ".qt-opt.correct .k{background:#047857!important;color:#fff!important}" +
    D + ".tab[aria-selected=\"true\"]{background:#2563EB!important;border-color:#2563EB!important}" +
    D + ".tab[aria-selected=\"true\"] .door{color:#fff!important;background:rgba(0,0,0,.28)!important}" +
    D + ".box.on{background:#fff!important;border-color:#fff!important;color:#0f172a!important}" + D + ".box.on .n{color:#2563EB!important}" + D + ".box.on .code{color:#0f172a!important}";
    // dịch tiếng Việt: kem ấm, tách bạch với tiếng Anh trắng
    D + ".rx-qvi," + D + ".vi-t," + D + ".pair .vi," + D + "td.m{color:var(--vi)}" +
    D + ".pair .vi{background:color-mix(in srgb,var(--vi) 4%,transparent)}" +
    D + ".rx-qvi-opt.en{color:#9CA3AF}" +
    D + ".opt.rx-pick{background:color-mix(in srgb,#2563EB 28%,var(--surface))}" + D + ".opt.rx-pick .k{color:#BFD5FF!important}";

  /* banner chuyên đề gọn: bỏ dòng "Chuyên đề…" và dòng mô tả phương pháp, tiêu đề 1 dòng,
     số liệu 1 hàng, 9 bài thành nút nhỏ 1 dòng (số + tên, bỏ mã câu) */
  var H = ".hero-band ";
  var cssHero =
    ":root{--f-display:\"Baloo 2\",\"Be Vietnam Pro\",ui-sans-serif,system-ui,sans-serif;--f-body:\"Be Vietnam Pro\",ui-sans-serif,system-ui,-apple-system,\"Segoe UI\",sans-serif}" +
    H + ".hero{padding-block:8px!important;gap:8px!important;display:flex!important;align-items:center!important;justify-content:space-between!important;flex-wrap:nowrap!important;overflow-x:auto!important;scrollbar-width:none}" +
    H + ".hero::-webkit-scrollbar{display:none}" +
    H + ".hero>div:first-child{display:flex;align-items:center;gap:8px;min-width:0;flex:1 1 auto}" +
    // bỏ dòng "Chuyên đề…", mô tả phương pháp và hàng số liệu (9 bài · 45 câu hỏi · …)
    H + ".eyebrow," + H + ".en-sub," + H + ".stats," + H + ".hero h1{display:none!important}" +
    H + ".yard{display:flex!important;flex-wrap:nowrap!important;align-items:center!important;gap:4px!important;padding:3px;border-radius:999px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);max-width:none!important;width:auto!important;overflow-x:auto!important}" +
    H + ".box{min-height:0!important;height:28px;padding:0 10px!important;flex:0 0 auto!important;flex-direction:row!important;align-items:center!important;justify-content:center!important;gap:6px!important;border-radius:999px!important;background:transparent!important;border:1px solid transparent!important;color:rgba(255,255,255,.85)!important;transition:all .15s ease}" +
    H + ".box:hover{transform:none!important;background:rgba(255,255,255,.16)!important;color:#fff!important}" +
    H + ".box .n{font-size:13px!important;font-weight:700;color:inherit!important;order:-1;flex:0 0 auto}" +
    H + ".box.on{background:#fff!important;color:#0f172a!important;box-shadow:0 2px 8px rgba(0,0,0,.22)}" +
    H + ".box.on .n{color:#2563EB!important}" +
    H + ".box .qr{display:none!important}" +
    H + ".box .code{display:none!important}" +
    H + ".box.on .code{display:block!important;-webkit-line-clamp:unset!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:130px;font-size:12px!important;font-weight:700!important;color:#0f172a!important}" +
    H + ".box.rx-adj{background:rgba(255,255,255,.12)!important;border-color:rgba(255,255,255,.22)!important}" +
    H + ".box.rx-adj .code{display:none!important}" +
    "@media (min-width:1540px){" + H + ".box.rx-adj .code{display:block!important;-webkit-line-clamp:unset!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:105px;font-size:12px!important;color:rgba(255,255,255,.9)!important}}" +
    // căn lề 2 bên gọn tối đa để bài đọc và 2 cột câu hỏi rộng rãi hơn
    ".wrap{max-width:100%!important;padding-left:12px!important;padding-right:12px!important}" +
    // bỏ thanh tab lặp lại bên dưới banner; gộp Song ngữ / Che bản dịch + Sáng/Tối lên banner
    ".bar{display:none!important}" +
    ".rx-hero-ctrls{display:flex;flex-wrap:nowrap;align-items:center;gap:6px;margin-top:0;flex:0 0 auto}" +
    ".rx-hero-ctrls .mode{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.22)}" +
    ".rx-hero-ctrls .mode button{color:rgba(255,255,255,.85);padding:4px 10px;font-size:12px}" +
    ".rx-hero-ctrls .mode button[aria-pressed=\"true\"]{background:#fff;color:var(--navy);font-weight:700}" +
    ".rx-hero-ctrls .rx-theme{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.22);color:#fff;padding:4px 10px;font-size:12px}" +
    ".rx-hero-ctrls .rx-para-btn{border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.12);color:#fff;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap}" +
    ".rx-hero-ctrls .rx-para-btn:hover{background:rgba(255,255,255,.22)}" +
    "@media (min-width:960px){.rx-in-iframe " + H + ".hero h1{display:none!important}}" +
    H + ".hero .rx-tools{margin-left:auto;gap:5px;flex:0 0 auto}" +
    H + ".hero .rx-tools .rx-b{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.25);color:#fff;padding:4px 9px;font-size:12px}" +
    H + ".hero .rx-tools .rx-b.pri{background:#2563EB;border-color:#60A5FA;color:#fff}" +
    H + ".hero .rx-tools .rx-fsl," + H + ".hero .rx-tools .rx-fsv{color:rgba(255,255,255,.85)}" +
    // mục lục trái: thu gọn chiều ngang còn 46px (chỉ hiện số 1..5) để mở rộng không gian đọc
    ".layout{transition:grid-template-columns .18s ease,gap .18s ease;margin-top:8px!important;gap:12px!important}" +
    "main{padding-top:8px!important}" +
    ".rx-inline-left .paper{max-width:none!important;padding:16px 18px!important}" +
    ".toc{top:16px!important}" +
    ".rx-toc-btn{align-self:flex-start;margin-bottom:6px;border:1px solid var(--line);background:var(--surface);color:var(--muted);border-radius:8px;padding:4px 10px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap}" +
    ".rx-toc-btn:hover{border-color:var(--brand);color:var(--brand)}" +
    "@media (min-width:961px){" +
    "html.rx-toc-mini .layout{grid-template-columns:46px minmax(0,1fr)!important;gap:16px!important}" +
    "html.rx-toc-mini .toc{align-items:center}" +
    "html.rx-toc-mini .toc .rx-toc-btn{padding:4px 0;width:36px;text-align:center}" +
    "html.rx-toc-mini .toc .toc-sub{display:none!important}" +
    "html.rx-toc-mini .toc a{width:36px;height:34px;padding:0!important;justify-content:center;align-items:center!important;overflow:hidden;font-size:0!important;gap:0!important}" +
    "html.rx-toc-mini .toc a b{min-width:0;font-size:16px;line-height:1}" +
    "}" +
    "@media (max-width:960px){.rx-toc-btn{display:none!important}}" +
    // bố cục 2 cột ngay trên trang Landing: trái = Văn bản 1-2-3 xếp dọc cuộn được, phải = Câu hỏi + dịch tiếng Việt, giữa = thanh kéo đổi kích thước
    ".rx-inline-split{display:grid;grid-template-columns:minmax(0,calc(var(--rx-inline-split,50) * 1%)) 10px minmax(0,1fr);gap:0;align-items:start;margin-top:4px}" +
    ".rx-inline-left{min-width:0;padding-right:8px}" +
    ".rx-inline-left .papers{display:flex!important;flex-direction:column!important;gap:14px!important;grid-template-columns:none!important}" +
    ".rx-inline-right{min-width:0;padding-left:8px;position:sticky;top:12px;align-self:start}" +
    ".rx-inline-right .q.rx-bi{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:0 14px!important;padding:12px 14px!important}" +
    ".rx-inline-right .rx-qvi{border-left:1px dashed var(--line)!important;border-top:0!important;padding-left:14px!important;padding-top:0!important}" +
    ".rx-inline-right .q-stem,.rx-inline-right .rx-qvi-stem{font-size:clamp(14.5px,1.05vw,16px)!important;line-height:1.45!important}" +
    ".rx-inline-right .opt,.rx-inline-right .rx-qvi-opt{font-size:clamp(13.5px,.98vw,15px)!important;line-height:1.45!important;padding:6px 10px!important;min-height:36px!important}" +
    ".rx-inline-right .quiz-h{margin:0!important;padding:0!important;border:0!important}" +
    "@media (max-width:720px){.rx-inline-right .q.rx-bi{grid-template-columns:minmax(0,1fr)!important;gap:10px!important}.rx-inline-right .rx-qvi{border-left:0!important;border-top:1px dashed var(--line)!important;padding-left:0!important;padding-top:10px!important}}" +
    ".rx-inline-resizer{height:100%;min-height:240px;cursor:col-resize;position:relative;touch-action:none;user-select:none}" +
    ".rx-inline-resizer::before{content:'';position:absolute;top:0;bottom:0;left:4px;width:2px;background:var(--line)}" +
    ".rx-inline-resizer::after{content:'⋮';position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);background:var(--surface);border:1px solid var(--line);border-radius:6px;padding:6px 1px;font-size:13px;line-height:1;color:var(--muted)}" +
    ".rx-inline-resizer:hover::before,.rx-inline-resizer.drag::before{background:var(--brand)}" +
    ".rx-inline-resizer:hover::after,.rx-inline-resizer.drag::after{border-color:var(--brand);color:var(--brand)}" +
    ".rx-inline-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap}" +
    ".rx-inline-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:2px 0 8px;border-bottom:1px solid var(--line);margin-bottom:6px}" +
    ".rx-inline-toolbar .rx-tools{margin-left:auto}" +
    ".rx-part1-hide,.rx-sub11-hide{gap:6px!important}" +
    ".rx-part1-hide .part-h,.rx-sub11-hide .sub-h{display:none!important}" +
    "@media (min-width:768px){.rx-in-iframe " + LH + "{padding-right:104px!important}}" +
    ".rx-inline-bi{display:none;margin-top:12px;padding:12px 14px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2);font-size:clamp(15px,calc(14px + 0.15625vw),16px);line-height:1.6}" +
    ".rx-inline-bi.on{display:block}" +
    "@media (max-width:960px){.rx-inline-split{grid-template-columns:minmax(0,1fr)!important;gap:16px}.rx-inline-resizer{display:none}.rx-inline-left,.rx-inline-right{position:static;padding:0}}";

  /* đầu bài gọn: bỏ "BÀI THỰC HÀNH", số bài thành huy hiệu cùng hàng tiêu đề, tiêu đề tiếng Anh ghép vào cùng câu
     sau dấu "—" (nhỏ, nhạt), hộp "NGUỒN …" dài thay bằng 2 nhãn ngắn: số văn bản · dải câu (nguồn đầy đủ ở tooltip) */
  var LH = ".lesson-head.rx-lh";
  var cssHead =
    LH + "{display:none!important}" +
    LH + " .big-n{flex:0 0 auto;font-size:18px!important;line-height:1!important;padding:6px 10px;border-radius:9px;background:var(--brand);color:#fff!important;letter-spacing:0!important}" +
    LH + " .big-n small," + LH + " .en-t," + LH + " .src{display:none!important}" +
    LH + ">div:last-child{display:flex;flex:1 1 auto;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 10px;min-width:0}" +
    LH + " h2{font-size:clamp(16px,1.35vw,21px)!important;line-height:1.2!important;min-width:0}" +
    LH + " h2 .rx-en{font-size:.68em;font-weight:600;letter-spacing:.03em;color:var(--muted)}" +
    LH + " h2 .rx-en::before{content:'— ';color:var(--line)}" +
    "@media (min-width:768px){" +
    LH + ">div:last-child{flex-wrap:nowrap!important}" +
    LH + " h2{flex:1 1 auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    LH + " .rx-chips{flex:0 0 auto;flex-wrap:nowrap}" +
    "}" +
    // tiêu đề PHẦN / mục: "Tiếng Việt (ENGLISH)" → "Tiếng Việt — English" nhỏ, nhạt, liền một câu
    ".part-h h3 .rx-en,.sub-h .rx-en{font-size:.72em;font-weight:600;letter-spacing:.03em;color:var(--muted)}" +
    ".part-h h3 .rx-en::before,.sub-h .rx-en::before{content:'— ';color:var(--line)}" +
    // trang tổng hợp: bỏ dòng "Bảng tổng hợp N thuật ngữ vàng · Nạp Anki"
    "#panel-paraphrase .lesson-head .en-t{display:none!important}" +
    ".rx-chips{display:flex;gap:6px;flex-wrap:wrap}" +
    ".rx-chip{font:500 12px/1.7 var(--f-mono);border:1px solid var(--line);background:var(--surface);color:var(--muted);border-radius:999px;padding:0 10px;white-space:nowrap;cursor:default}" +
    ".rx-chip b{color:var(--ink);font-weight:600}" +
    // Cỡ chữ 18–20px cho toàn bộ nội dung từ mục 1.3, 1.4, 2, 3, 4, 5
    ".step h5,.step p,.pair .en,.pair .vi,.bi-row,.bi-pair,.qt-card .stem,.qt-card .vi-t,.qt-opt,.qt-opt>div,.recall li,.ar-q,.ar-a,.ans,.an-body,.an-body p,.an-body div:not(.lbl),.an-w,.an-w div,.why,.trace,.para,.mx-l,.mx-r,.mx-r div,.fstep,.fstep p,.fstep div:not(.lbl),.feyn,.flow,.ba,.part:not(.rx-part1-hide) p,.part:not(.rx-part1-hide) li,.part:not(.rx-part1-hide) td,.part:not(.rx-part1-hide) th,.sub:not(.rx-sub11-hide) p,.sub:not(.rx-sub11-hide) li,.sub:not(.rx-sub11-hide) td,.sub:not(.rx-sub11-hide) th{font-size:clamp(18px,calc(17px + 0.12vw),20px)!important;line-height:1.65!important}" +
    ".an-h,.fstep h5{font-size:clamp(19px,1.5vw,21px)!important;line-height:1.35!important}" +
    ".lbl{font-size:13px!important;line-height:1.4!important}" +
    ".sub:not(.rx-sub11-hide) .sub-h{font-size:clamp(18px,1.4vw,21px)!important}" +
    ".vocab .vc .w,.vocab .vc .vc-h h5{font-size:20px!important;line-height:1.35!important}" +
    ".vocab .vc .m,.vocab .vc .mean,.vocab .vc .mean li{font-size:18px!important;line-height:1.65!important}" +
    ".vocab .vc .ex,.vocab .vc .ex i,.vocab .vc .ex span,.vocab .vc .ex div{font-size:18px!important;line-height:1.65!important}" +
    ".vocab .vc .ipa{font-size:16px!important}" +
    ".vocab .vc .chip{font-size:15px!important}" +
    ".rx-step-lead{font-weight:700;margin-bottom:6px}" +
    ".rx-step-list{margin:4px 0 0;padding-left:20px;display:flex;flex-direction:column;gap:6px}" +
    ".rx-step-list li{font-size:clamp(18px,calc(17px + 0.12vw),20px);line-height:1.65}";

  var st = document.createElement("style");
  st.textContent = css + cssDark + cssHero + cssHead;
  document.head.appendChild(st);

  /* ---------- cỡ chữ ---------- */
  // hai cỡ chữ riêng: "doc" = văn bản (--rx-fs), "q" = câu hỏi (--rx-qfs)
  function clampFs(v, k) { var d = defFsFor(k); var n = parseFloat(v); return Math.min(FS_MAX, Math.max(FS_MIN, isFinite(n) ? n : d)); }
  var FS = {
    doc: { key: FS_KEY, css: "--rx-fs", v: clampFs(get(FS_KEY, null), "doc"), labels: [], name: "Văn bản" },
    q: { key: QFS_KEY, css: "--rx-qfs", v: clampFs(get(QFS_KEY, null), "q"), labels: [], name: "Câu hỏi" }
  };
  function applyFs() {
    ["doc", "q"].forEach(function (k) {
      var f = FS[k];
      document.documentElement.style.setProperty(f.css, f.v + "px");
      f.labels.forEach(function (l) { l.textContent = f.v + "px"; });
    });
  }
  function bumpFs(k, d) { var f = FS[k]; f.v = clampFs(f.v + d, k); set(f.key, String(f.v)); applyFs(); }
  function fsGroup(k, withName) {
    var f = FS[k];
    var g = el("span", "rx-grp");
    if (withName) g.appendChild(el("span", "rx-fsl", f.name));
    var a = btn("rx-b", "A−", "Giảm cỡ chữ " + f.name.toLowerCase()), v = el("span", "rx-fsv"), b = btn("rx-b", "A+", "Tăng cỡ chữ " + f.name.toLowerCase());
    a.onclick = function () { bumpFs(k, -1); };
    b.onclick = function () { bumpFs(k, 1); };
    f.labels.push(v);
    g.appendChild(a); g.appendChild(v); g.appendChild(b);
    return g;
  }
  applyFs();

  /* ---------- tối / sáng ---------- */
  var themeBtns = [];
  var mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function isDark() {
    var t = document.documentElement.getAttribute("data-theme");
    return t ? t === "dark" : !!(mq && mq.matches);
  }
  function paintTheme() {
    var d = isDark();
    themeBtns.forEach(function (b) {
      b.textContent = d ? "☀" : "☾";
      b.title = d ? "Chuyển sang nền sáng" : "Chuyển sang nền tối";
      b.setAttribute("aria-label", b.title);
    });
  }
  function toggleTheme() {
    var t = isDark() ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", t);
    set(THEME_KEY, t);
    paintTheme();
  }
  function themeBtn() { var b = btn("rx-b rx-theme", "☾"); b.onclick = toggleTheme; themeBtns.push(b); paintTheme(); return b; }
  (function () {
    // mặc định nền tối; chỉ chuyển sáng khi người dùng đã chọn sáng
    var t = get(THEME_KEY, "");
    document.documentElement.setAttribute("data-theme", t === "light" ? "light" : "dark");
  })();

  /* ---------- Phân loại 7 dạng câu hỏi & Cẩm nang chiến thuật ---------- */
  var Q_TYPES = {
    purpose:{ label: "Mục đích",      time: "25–35s", pri: 1, cls: "p1", tip: "Ưu tiên #1: Thường nằm ở 3–5 dòng đầu Văn bản 1 (tiêu đề, SUBJECT, mở đầu)." },
    detail: { label: "Chi tiết",      time: "35–50s", pri: 2, cls: "p1", tip: "Ưu tiên #2: Gạch từ khóa câu hỏi, nhảy thẳng tới đoạn chứa từ khóa & đối chiếu paraphrase." },
    vocab:  { label: "Từ vựng",       time: "20–30s", pri: 3, cls: "p2", tip: "Ưu tiên #3: Đọc 1 câu chứa từ, che từ tự đoán nghĩa rồi lắp 4 đáp án." },
    insert: { label: "Điền câu",      time: "35–45s", pri: 4, cls: "p2", tip: "Ưu tiên #4: Bắt đại từ (this, these, such) và từ nối, đọc kẹp câu trước & sau." },
    not:    { label: "NOT TRUE",      time: "55–65s", pri: 5, cls: "p3", tip: "Ưu tiên #5: Kiểm tra số liệu/tên riêng trước, gạch bỏ 3 phương án đúng." },
    infer:  { label: "Suy luận",      time: "60–70s", pri: 6, cls: "",   tip: "Suy luận 1 bước từ dữ kiện; tránh đáp án cực đoan (all, always, never, only)." },
    cross:  { label: "Liên kết chéo", time: "60–75s", pri: 7, cls: "",   tip: "Tìm mẩu tin gốc ở Văn bản 2–3 rồi bắc cầu ngược lên bảng/lịch ở Văn bản 1." }
  };

  function guessPassageHint(stem, qt, idx, total, nDocs) {
    var s = (stem || "").toLowerCase();
    var m = s.match(/\b(?:document|passage|text)\s*([1-3])\b/i);
    if (m) return "Văn bản " + m[1];
    if (qt.pri === 1) return "Văn bản 1";
    if (qt.pri === 7) return nDocs >= 3 ? "Văn bản 3 + đối chiếu 1–2" : "Văn bản 2 + đối chiếu 1";
    if (idx <= 1) return "Văn bản 1";
    if (nDocs >= 3 && idx === 2) return "Văn bản 2";
    if (nDocs >= 3 && idx >= 3) return "Văn bản 2–3";
    return nDocs >= 2 && idx >= 2 ? "Văn bản 2" : "Văn bản 1";
  }

  function classifyQuestion(stem, idx, total) {
    var s = (stem || "").toLowerCase();
    if (/closest in meaning|the word\s+["'“]|the phrase\s+["'“]/.test(s)) return Q_TYPES.vocab;
    if (/positions?\s+marked|\[\s*1\s*\]|sentence best belong/.test(s)) return Q_TYPES.insert;
    if (/\bnot\b|except\b|not true|not mentioned|not indicated/.test(s)) return Q_TYPES.not;
    if (/purpose|why\s+(?:did|was|is|has|are)|mainly\s+about|intended\s+for/.test(s)) return Q_TYPES.purpose;
    if (/infer|imply|suggest|most likely|probably/.test(s)) return Q_TYPES.infer;
    if (/\bboth\b|documents\b|according to the .*(?:and|with)/.test(s) || (total >= 4 && idx >= total - 2)) return Q_TYPES.cross;
    return Q_TYPES.detail;
  }

  function openStrategyModal() {
    var bg = el("div", "rx-modal-bg");
    var m = el("div", "rx-modal");
    var h = el("div", "rx-modal-h");
    h.appendChild(el("strong", null, "⚡ Chiến thuật Thực chiến Đoạn đôi & Đoạn ba (5 phút)"));
    var bClose = btn("rx-b rx-ic", "✕");
    bClose.onclick = function () { bg.remove(); };
    h.appendChild(bClose);
    var b = el("div", "rx-modal-b");
    b.innerHTML =
      "<p style='font-weight:700;margin-bottom:6px'>Quy trình 4 bước cuốn chiếu (tổng 5:00 – 5:15)</p>" +
      "<ul style='margin:0 0 14px;padding-left:18px;display:grid;gap:4px'>" +
      "<li><b>0:00–0:15 · Bản đồ văn bản:</b> Lướt tiêu đề, người gửi/nhận để biết vai trò từng văn bản.</li>" +
      "<li><b>0:15–1:45 · Văn bản 1 + Câu 1–2:</b> Đọc câu hỏi 1–2 trước, đọc kỹ Văn bản 1 để chốt ngay.</li>" +
      "<li><b>1:45–3:30 · Văn bản 2 + Câu 3:</b> Đọc câu 3, đọc Văn bản 2 & 📌 Đánh dấu điểm giao thoa (giá, ngày, mã, tên).</li>" +
      "<li><b>3:30–5:15 · Văn bản 3 + Câu 4–5:</b> Đọc Văn bản 3 và bắc cầu ngược lên Văn bản 1–2 cho câu liên kết chéo.</li>" +
      "</ul>" +
      "<p style='font-weight:700;margin-bottom:6px'>Thứ tự ưu tiên 7 dạng câu hỏi</p>" +
      "<ul style='margin:0;padding-left:18px;display:grid;gap:5px'>" +
      "<li><b>#1 Mục đích / Ý chính (25–35s):</b> Xem 3–5 dòng đầu Văn bản 1 (SUBJECT, mở đầu).</li>" +
      "<li><b>#2 Chi tiết trực tiếp (35–50s):</b> Bắt từ khóa, nhảy thẳng tới câu chứa tin & paraphrase.</li>" +
      "<li><b>#3 Từ vựng (20–30s):</b> Đọc 1 câu chứa từ, che từ tự đoán nghĩa rồi thay 4 đáp án.</li>" +
      "<li><b>#4 Điền câu [1]–[4] (35–45s):</b> Bắt đại từ/từ nối, đọc kẹp câu trước & câu sau.</li>" +
      "<li><b>#5 NOT TRUE (55–65s):</b> Kiểm tra số liệu/tên riêng trước, gạch bỏ 3 phương án đúng.</li>" +
      "<li><b>#6 Suy luận (60–70s):</b> Suy luận 1 bước trực tiếp; loại bỏ từ cực đoan (all, always, never).</li>" +
      "<li><b>#7 Liên kết chéo (60–75s):</b> Tìm tin ở Văn bản 2–3 rồi bắc cầu ngược lên bảng/lịch Văn bản 1.</li>" +
      "</ul>";
    m.appendChild(h); m.appendChild(b); bg.appendChild(m);
    bg.onclick = function (e) { if (e.target === bg) bg.remove(); };
    document.body.appendChild(bg);
  }

  function pinSelection(container) {
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed) return false;
    var r = sel.getRangeAt(0);
    if (!container.contains(r.commonAncestorContainer)) return false;
    try {
      var mark = document.createElement("mark");
      mark.className = "rx-pin";
      mark.title = "Điểm giao thoa (bấm để bỏ đánh dấu)";
      mark.onclick = function () {
        var p = mark.parentNode;
        while (mark.firstChild) p.insertBefore(mark.firstChild, mark);
        p.removeChild(mark);
        p.normalize();
      };
      r.surroundContents(mark);
      sel.removeAllRanges();
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ---------- B. bản dịch câu hỏi bên phải ---------- */
  function enhanceQuiz(quiz) {
    if (quiz.dataset.rx) return;
    quiz.dataset.rx = "1";
    var panel = quiz.closest("section[role=tabpanel]") || document;
    var qList = quiz.querySelectorAll(".q");
    qList.forEach(function (q, qIdx) {
      var noEl = q.querySelector(".q-no");
      var no = noEl ? noEl.textContent.trim() : "";
      var stemText = (q.querySelector(".q-stem") ? q.querySelector(".q-stem").textContent : "");
      var qt = classifyQuestion(stemText, qIdx, qList.length);
      var nDocs = panel.querySelectorAll(".papers .paper").length || 1;
      var pHint = guessPassageHint(stemText, qt, qIdx, qList.length, nDocs);
      q.dataset.rxPri = String(qt.pri);
      q.dataset.rxType = qt.label;
      q.dataset.rxTime = qt.time;
      q.dataset.rxDoc = pHint;
      var card = no && panel.querySelector('.qt-card[data-no="' + no + '"]');
      if (!card) return;
      var stemVi = card.querySelector(".stem .vi-t");
      var extra = card.querySelectorAll(":scope > p.vi-t");
      var en = el("div", "rx-qen");
      while (q.firstChild) en.appendChild(q.firstChild);
      var vi = el("div", "rx-qvi");
      if (stemVi) vi.appendChild(el("div", "rx-qvi-stem vi-r", stemVi.textContent));
      extra.forEach(function (p) { vi.appendChild(el("div", "vi-r", p.textContent)); });
      var opts = el("div", "rx-qvi-opts");
      var all = true, any = false;
      card.querySelectorAll(".qt-opt").forEach(function (o) {
        var k = o.querySelector(".k"), t = o.querySelector(".vi-t");
        var row = el("div", "rx-qvi-opt" + (o.classList.contains("correct") ? " correct" : "") + (t ? "" : " en"));
        row.appendChild(el("span", "k", k ? k.textContent : ""));
        var txt = t ? t.textContent : (o.querySelector(":scope > div") || o).textContent;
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
      var qHead = en.querySelector(".q-head");
      if (qHead) {
        var qtPill = el("span", "rx-qtype " + qt.cls, qt.label + " · " + qt.time + " · " + pHint);
        qtPill.title = qt.tip;
        qHead.insertBefore(qtPill, qHead.querySelector(".rx-qpeek") || null);
        var pk = btn("rx-qpeek", "💡", "Xem nhanh bản dịch câu hỏi");
        pk.onclick = function (e) { e.stopPropagation(); q.classList.toggle("peek-vi"); };
        qHead.appendChild(pk);
      }
      q.appendChild(en);
      q.appendChild(vi);
    });
    quiz.addEventListener("click", function (e) {
      var o = e.target.closest(".opt");
      if (o) { var q = o.closest(".q"); if (q) q.classList.add("rx-answered"); return; }
      if (e.target.closest(".quiz-top .btn")) {
        quiz.querySelectorAll(".q").forEach(function (q) { q.classList.remove("rx-answered"); });
        var r = quiz.querySelector(".rx-result");
        if (r) r.remove();
      }
    });
  }

  /* ---------- A. phòng đọc ---------- */
  var R = null; // trạng thái phòng đọc đang mở

  function openReader(panel, withQuiz, timed) {
    if (R) return;
    function onSummary() { updateSummary(panel); }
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
    // 1 dòng: tiêu đề ngắn (tên đầy đủ khi di chuột), phím tắt gom vào nút "?"
    var title = el("div", "rx-title", n ? "Bài " + n : "Phòng đọc");
    title.title = lesson ? lesson.textContent : "";
    var HELP = "Phím tắt: 1/2/3 nhảy văn bản · +/− cỡ chữ văn bản · Q bật/tắt câu hỏi · T bấm giờ · P tạm dừng · Esc thoát";
    var bHelp = btn("rx-b rx-ic", "?", HELP);
    var help = el("div", "rx-help", HELP);
    help.hidden = true;
    bHelp.onclick = function () { help.hidden = !help.hidden; };
    var view = get(VIEW_KEY, "scroll");
    if (!/^(cols|tabs|scroll)$/.test(view)) view = "cols";
    var seg = el("span", "rx-grp");
    var bCols = btn("rx-b rx-ic", "▥", "Cột song song: mỗi văn bản một cột");
    var bTabs = btn("rx-b rx-ic", "▭", "Từng văn bản: xem một văn bản mỗi lần");
    var bScroll = btn("rx-b rx-ic", "↕", "Cuộn liền: 3 văn bản nối tiếp, lăn chuột từ trên xuống");
    seg.appendChild(bCols); seg.appendChild(bTabs); seg.appendChild(bScroll);
    var bQuiz = btn("rx-b", "☰ Đọc + làm bài", "Hiện câu hỏi bên phải (Q)");
    var bHover = btn("rx-b", "💡 Dịch", "Rê chuột/chạm đoạn văn để xem gợi ý dịch");
    var bSide = btn("rx-b", "📖 Song ngữ", "Mở bản dịch đối chiếu bên dưới bài đọc");
    var bFull = btn("rx-b", "⛶", "Toàn màn hình");
    var bClose = btn("rx-b pri", "✕ Đóng", "Thoát phòng đọc (Esc)");
    var tm = timerUI(quiz);
    var qfs = fsGroup("q", true);
    if (!quiz) qfs.hidden = true;
    [title, tm.box, seg, fsGroup("doc", true), qfs, bHover, bSide, bQuiz, themeBtn(), bFull, bHelp, bClose].forEach(function (x) { top.appendChild(x); });
    applyFs();

    var body = el("div", "rx-body");
    var docs = el("div", "rx-docs");
    var selBar = el("div", "rx-selbar");
    var dtabs = el("div", "rx-dtabs");
    var cols = el("div", "rx-cols");
    var tipBox = el("div", "rx-tip");
    var biPane = el("div", "rx-bi-pane");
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
    docs.appendChild(selBar);
    docs.appendChild(dtabs);
    docs.appendChild(cols);
    docs.appendChild(tipBox);
    docs.appendChild(biPane);

    // Gợi ý dịch (Hover / Chạm) & Song ngữ cạnh bên
    var biPairs = extractBiPairs(panel);
    biPairs.forEach(function (pair) {
      var item = el("div", "rx-bi-item");
      item.appendChild(el("div", "en", pair.en));
      item.appendChild(el("div", "vi", pair.vi));
      biPane.appendChild(item);
    });
    var hoverOn = false;
    bHover.onclick = function () {
      hoverOn = !hoverOn;
      bHover.setAttribute("aria-pressed", hoverOn ? "true" : "false");
      if (!hoverOn) tipBox.classList.remove("on");
    };
    bSide.onclick = function () {
      var on = !biPane.classList.contains("on");
      biPane.classList.toggle("on", on);
      bSide.setAttribute("aria-pressed", on ? "true" : "false");
    };
    function showParaTip(target) {
      if (!hoverOn) return;
      var pEl = target && target.closest ? target.closest(".paper p, .paper .ln-kv, .paper .ln-sub") : null;
      if (!pEl) return;
      var txt = (pEl.textContent || "").trim();
      if (txt.length < 12) return;
      var found = findTranslation(txt, biPairs);
      tipBox.innerHTML = "";
      if (!found) return;
      var span = el("div", null, found);
      var x = btn("rx-b rx-ic", "✕");
      x.onclick = function () { tipBox.classList.remove("on"); };
      tipBox.appendChild(span);
      tipBox.appendChild(x);
      tipBox.classList.add("on");
    }
    cols.addEventListener("mouseover", function (e) { showParaTip(e.target); });
    cols.addEventListener("click", function (e) { showParaTip(e.target); });

    // Bôi đen từ mới trong bài đọc -> Đọc · Tra từ · Thêm từ
    function onSelectPassage() {
      var sel = window.getSelection();
      var raw = sel ? sel.toString().trim() : "";
      if (!raw || raw.length > 60 || /[\r\n]/.test(raw)) return;
      var anchor = sel && sel.anchorNode ? sel.anchorNode.textContent || "" : "";
      var sents = anchor.split(/(?<=[.!?])\s+/);
      var ex = sents.find(function (s) { return s.toLowerCase().indexOf(raw.toLowerCase()) >= 0; }) || anchor;
      ex = ex.trim().slice(0, 260);
      selBar.innerHTML = "";
      selBar.appendChild(el("span", "term", "“" + raw + "”"));
      var bSpk = btn("rx-b", "🔊 Đọc");
      bSpk.onclick = function () { speakEn(raw, 1.0); };
      var bDic = btn("rx-b", "Tra từ");
      bDic.onclick = function () { openDictModal(raw, ex, panel, n); };
      var bAdd = btn("rx-b pri", "Thêm từ");
      bAdd.onclick = function () { openAddWordModal(raw, ex, null, panel, n); };
      var bPin = btn("rx-b", "📌 Đánh dấu", "Tô sáng điểm giao thoa (giá, ngày, tên, mã)");
      bPin.onclick = function () { pinSelection(cols); selBar.classList.remove("on"); };
      var bX = btn("rx-b rx-ic", "✕");
      bX.onclick = function () { selBar.classList.remove("on"); };
      [bSpk, bDic, bAdd, bPin, bX].forEach(function (b) { selBar.appendChild(b); });
      selBar.classList.add("on");
    }
    cols.addEventListener("mouseup", onSelectPassage);
    cols.addEventListener("touchend", onSelectPassage);
    var qbox = el("div", "rx-quiz");
    var splitter = el("div", "rx-split-h");
    splitter.title = "Kéo để đổi độ rộng văn bản / câu hỏi (nhấp đúp: về 60/40)";
    body.appendChild(docs);
    body.appendChild(splitter);
    body.appendChild(qbox);
    var split = Math.min(80, Math.max(30, parseFloat(get(SPLIT_KEY, "60")) || 60));
    ov.style.setProperty("--rx-split", String(split));
    splitter.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      splitter.setPointerCapture(e.pointerId);
      splitter.classList.add("drag");
      ov.classList.add("dragging");
      var rect = body.getBoundingClientRect();
      function move(ev) {
        split = Math.min(80, Math.max(30, ((ev.clientX - rect.left) / rect.width) * 100));
        ov.style.setProperty("--rx-split", split.toFixed(1));
        layout();
      }
      function up() {
        splitter.classList.remove("drag");
        ov.classList.remove("dragging");
        splitter.removeEventListener("pointermove", move);
        splitter.removeEventListener("pointerup", up);
        splitter.removeEventListener("pointercancel", up);
        set(SPLIT_KEY, split.toFixed(1));
      }
      splitter.addEventListener("pointermove", move);
      splitter.addEventListener("pointerup", up);
      splitter.addEventListener("pointercancel", up);
    });
    splitter.addEventListener("dblclick", function () { split = 60; ov.style.setProperty("--rx-split", "60"); set(SPLIT_KEY, "60"); layout(); });
    ov.appendChild(top);
    ov.appendChild(help);
    ov.appendChild(body);

    var marker = null;
    if (quiz) { marker = document.createComment("rx-quiz"); quiz.parentNode.insertBefore(marker, quiz); }

    var cur = 0;
    function layout() {
      var scroll = view === "scroll";
      // cột song song quá hẹp (dưới 380px/cột) thì tạm xem từng văn bản
      var tabs = view === "tabs" || (view === "cols" && colEls.length > 1 && cols.clientWidth / colEls.length < 380);
      ov.classList.toggle("tabs", tabs);
      ov.classList.toggle("scroll", scroll);
      bCols.setAttribute("aria-pressed", String(view === "cols"));
      bTabs.setAttribute("aria-pressed", String(view === "tabs"));
      bScroll.setAttribute("aria-pressed", String(scroll));
      colEls.forEach(function (c, i) { c.classList.toggle("on", i === cur); });
      tabEls.forEach(function (t, i) { t.setAttribute("aria-pressed", String(i === cur)); });
    }
    function focusDoc(i) {
      if (i < 0 || i >= colEls.length) return;
      cur = i;
      layout();
      var c = colEls[i];
      if (view === "scroll") cols.scrollTo({ top: c.offsetTop - 10 });
      c.focus({ preventScroll: true });
      c.classList.remove("flash"); void c.offsetWidth; c.classList.add("flash");
    }
    // cuộn liền: sáng nút của văn bản đang đọc
    cols.addEventListener("scroll", function () {
      if (view !== "scroll") return;
      var y = cols.scrollTop + 60, k = 0;
      colEls.forEach(function (c, i) { if (c.offsetTop <= y) k = i; });
      if (cols.scrollTop + cols.clientHeight >= cols.scrollHeight - 4) k = colEls.length - 1;
      if (k !== cur) { cur = k; layout(); }
    }, { passive: true });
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
    bScroll.onclick = function () { view = "scroll"; set(VIEW_KEY, view); layout(); focusDoc(cur); };
    bQuiz.onclick = function () { setQuiz(!ov.classList.contains("with-quiz")); };
    if (!quiz) bQuiz.hidden = true;
    bFull.onclick = function () {
      if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
      else if (ov.requestFullscreen) ov.requestFullscreen().catch(function () {});
    };
    bClose.onclick = closeReader;

    /* ----- bấm giờ làm bài ----- */
    var qs = quiz ? [].slice.call(quiz.querySelectorAll(".q")) : [];
    var LIMIT = Math.max(1, qs.length) * 60000; // ~1 phút/câu như Part 7 thật
    var histKey = "rx-hist:" + (location.pathname.split("/").pop() || "").replace(/\.html$/, "") + ":" + panel.id;
    var T = { run: false };
    function noOf(q) { var x = q.querySelector(".q-no"); return x ? x.textContent.trim() : ""; }
    function elapsed() { return T.acc + (T.run && !T.paused ? Date.now() - T.since : 0); }
    function tick() {
      var ms = elapsed(), rem = LIMIT - ms;
      tm.clock.textContent = rem >= 0 ? fmt(Math.ceil(rem / 1000)) : "+" + fmt(Math.floor(-rem / 1000));
      tm.box.classList.toggle("over", rem < 0);
      tm.fill.style.width = Math.min(100, (ms / LIMIT) * 100) + "%";
      tm.count.textContent = Object.keys(T.picks).length + "/" + qs.length;
    }
    function startTimer() {
      if (!quiz) return;
      if (T.run && !confirm("Bắt đầu lại từ đầu? Lượt đang làm sẽ bị huỷ.")) return;
      stopTimer();
      setQuiz(true);
      var reset = quiz.querySelector(".quiz-top .btn");
      if (reset) reset.click(); // xoá đáp án cũ
      var old = quiz.querySelector(".rx-result");
      if (old) old.remove();
      T = { run: true, paused: false, acc: 0, since: Date.now(), picks: {}, at: {}, pauses: 0 };
      T.iv = setInterval(tick, 250);
      ov.classList.add("rx-timing");
      tm.box.classList.add("on");
      tm.box.classList.remove("done");
      tm.pause.textContent = "⏸ Tạm dừng";
      qbox.scrollTop = 0;
      colEls.forEach(function (c) { c.scrollTop = 0; });
      cols.scrollTop = 0;
      tick();
      focusDoc(0);
    }
    function stopTimer() {
      if (T.iv) clearInterval(T.iv);
      T.run = false;
      ov.classList.remove("rx-timing", "rx-paused");
      quiz && quiz.querySelectorAll(".rx-pick").forEach(function (b) { b.classList.remove("rx-pick"); });
    }
    function togglePause() {
      if (!T.run) return;
      if (T.paused) { T.since = Date.now(); T.paused = false; }
      else { T.acc += Date.now() - T.since; T.paused = true; T.pauses++; }
      ov.classList.toggle("rx-paused", T.paused);
      tm.pause.textContent = T.paused ? "▶ Tiếp tục" : "⏸ Tạm dừng";
      tick();
    }
    function onPick(e) {
      if (!T.run) return;
      var b = e.target.closest(".opt");
      if (!b) return;
      e.stopPropagation(); // chưa chấm: chặn phần báo đúng/sai ngay của trang
      e.preventDefault();
      if (T.paused) return;
      var q = b.closest(".q"), no = noOf(q);
      q.querySelectorAll(".opt").forEach(function (x) { x.classList.remove("rx-pick"); });
      b.classList.add("rx-pick");
      T.picks[no] = b;
      T.at[no] = elapsed();
      tick();
      if (Object.keys(T.picks).length >= qs.length) {
        // dừng đồng hồ ngay; chấm ở lượt sau vì trình duyệt bỏ qua click() lên nút đang trong sự kiện click
        var endMs = elapsed();
        T.acc = endMs; T.paused = true;
        setTimeout(function () { finish(endMs); }, 0);
      }
    }
    function finish(endMs) {
      if (!T.run) return;
      var ms = endMs || elapsed(), picks = T.picks, at = T.at, pauses = T.pauses;
      stopTimer();
      // chấm như trang vẫn làm: bấm lại đúng đáp án đã chọn
      qs.forEach(function (q) { var b = picks[noOf(q)]; if (b) b.click(); });
      var rows = qs.map(function (q) {
        var no = noOf(q), b = picks[no];
        return { no: no, ok: !!(b && b.classList.contains("ok")), picked: !!b, at: at[no] };
      });
      var score = rows.filter(function (r) { return r.ok; }).length;
      var hist = readHist();
      hist.unshift({ d: Date.now(), ms: ms, s: score, n: qs.length, p: pauses });
      hist = hist.slice(0, 20);
      set(histKey, JSON.stringify(hist));
      var card = resultCard(ms, LIMIT, score, rows, pauses, hist, panel, n);
      var topEl = quiz.querySelector(".quiz-top");
      quiz.insertBefore(card, topEl ? topEl.nextSibling : quiz.firstChild);
      tm.box.classList.remove("on");
      tm.box.classList.add("done");
      tm.clock.textContent = fmt(Math.round(ms / 1000));
      tm.start.textContent = "⏱ Làm lại có bấm giờ";
      qbox.scrollTop = 0;
      if (R && R.onSummary) R.onSummary();
    }
    function readHist() { try { return JSON.parse(get(histKey, "[]")) || []; } catch (e) { return []; } }
    tm.start.onclick = startTimer;
    tm.pause.onclick = togglePause;
    tm.submit.onclick = function () {
      if (Object.keys(T.picks).length < qs.length && !confirm("Còn câu chưa chọn. Vẫn nộp bài?")) return;
      finish(elapsed());
    };
    if (quiz) quiz.addEventListener("click", onPick, true);
    function beforeClose() {
      if (T.run) {
        if (!confirm("Đang bấm giờ. Thoát sẽ huỷ lượt làm bài này. Vẫn thoát?")) return false;
        stopTimer();
      }
      if (quiz) quiz.removeEventListener("click", onPick, true);
      return true;
    }

    function onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === "Escape") { e.preventDefault(); closeReader(); }
      else if ((e.key === "p" || e.key === "P") && T.run) { e.preventDefault(); togglePause(); }
      else if ((e.key === "t" || e.key === "T") && !T.run && quiz) { e.preventDefault(); startTimer(); }
      else if (/^[1-9]$/.test(e.key)) { e.preventDefault(); focusDoc(+e.key - 1); }
      else if (e.key === "+" || e.key === "=") { e.preventDefault(); bumpFs("doc", 1); }
      else if (e.key === "-" || e.key === "_") { e.preventDefault(); bumpFs("doc", -1); }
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
    R = { ov: ov, quiz: quiz, marker: marker, onKey: onKey, layout: layout, from: document.activeElement, beforeClose: beforeClose, onSummary: onSummary };
    setQuiz(withQuiz == null ? get(QUIZ_KEY, "1") === "1" : withQuiz);
    layout();
    focusDoc(0);
    if (ov.requestFullscreen && !document.fullscreenElement) ov.requestFullscreen().catch(function () {});
    if (timed) startTimer();
  }

  function fmt(sec) { sec = Math.max(0, sec); return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"); }
  function fmtDiff(ms, limit) {
    var d = Math.round((ms - limit) / 1000);
    return d > 0 ? "Vượt " + fmt(d) : d < 0 ? "Nhanh hơn " + fmt(-d) : "Đúng mốc";
  }

  function timerUI(quiz) {
    var box = el("span", "rx-grp rx-timer");
    var start = btn("rx-b rx-go", "⏱ Bắt đầu bấm giờ", "Bấm giờ làm bài, ~1 phút/câu (T)");
    var clock = el("span", "rx-clock", "0:00");
    var bar = el("span", "rx-tbar"), fill = el("i");
    bar.appendChild(fill);
    var count = el("span", "rx-tcount");
    var pause = btn("rx-b rx-run", "⏸ Tạm dừng", "Tạm dừng / tiếp tục (P)");
    var submit = btn("rx-b rx-run", "Nộp bài", "Dừng đồng hồ và chấm ngay");
    [start, clock, bar, count, pause, submit].forEach(function (x) { box.appendChild(x); });
    if (!quiz) box.hidden = true;
    return { box: box, start: start, clock: clock, fill: fill, count: count, pause: pause, submit: submit };
  }

  function resultCard(ms, limit, score, rows, pauses, hist, panel, n) {
    var c = el("div", "rx-result");
    var over = ms > limit;
    var head = el("div", "rx-res-h");
    head.appendChild(el("span", "lbl", "Kết quả lượt bấm giờ"));
    var big = el("div", "rx-res-big");
    function stat(v, l, cls) { var s = el("div", "rx-stat" + (cls ? " " + cls : "")); s.appendChild(el("b", null, v)); s.appendChild(el("span", null, l)); big.appendChild(s); }
    stat(fmt(Math.round(ms / 1000)), "tổng thời gian");
    stat(fmtDiff(ms, limit).replace(/^(Vượt|Nhanh hơn) /, over ? "+" : "−"), "so với mốc " + fmt(limit / 1000), over ? "bad" : "good");
    stat(score + "/" + rows.length, "câu đúng", score === rows.length ? "good" : "");
    stat(String(pauses), "lần tạm dừng");
    c.appendChild(head);
    c.appendChild(big);
    // thời điểm chọn từng câu, theo thứ tự đã chọn
    var sp = el("div", "rx-splits");
    var done = rows.filter(function (r) { return r.picked; }).sort(function (a, b) { return a.at - b.at; });
    var prev = 0;
    done.forEach(function (r) {
      var s = el("div", "rx-split " + (r.ok ? "ok" : "bad"));
      var dur = r.at - prev; prev = r.at;
      s.appendChild(el("b", null, r.no + (r.ok ? " ✓" : " ✗")));
      s.appendChild(el("span", null, "chọn lúc " + fmt(Math.round(r.at / 1000)) + " · mất " + fmt(Math.round(dur / 1000))));
      if (dur > 75000) s.classList.add("slow");
      sp.appendChild(s);
    });
    rows.filter(function (r) { return !r.picked; }).forEach(function (r) {
      var s = el("div", "rx-split bad");
      s.appendChild(el("b", null, r.no + " —"));
      s.appendChild(el("span", null, "chưa chọn"));
      sp.appendChild(s);
    });
    c.appendChild(sp);
    // Đánh giá & Chẩn đoán sau làm bài
    var diag = buildDiagnosis(rows, done, panel, n);
    if (diag) c.appendChild(diag);
    // lịch sử
    if (hist.length) {
      var best = hist.slice().sort(function (a, b) { return b.s / b.n - a.s / a.n || a.ms - b.ms; })[0];
      var h = el("div", "rx-hist");
      h.appendChild(el("span", "lbl", "5 lượt gần nhất · tốt nhất " + fmt(Math.round(best.ms / 1000)) + " · " + best.s + "/" + best.n));
      hist.slice(0, 5).forEach(function (x, i) {
        var r = el("div", "rx-hrow" + (i === 0 ? " now" : ""));
        var d = new Date(x.d);
        r.appendChild(el("span", null, d.getDate() + "/" + (d.getMonth() + 1) + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0")));
        r.appendChild(el("b", null, fmt(Math.round(x.ms / 1000))));
        r.appendChild(el("span", x.ms > limit ? "bad" : "good", fmtDiff(x.ms, limit)));
        r.appendChild(el("span", null, x.s + "/" + x.n + " đúng"));
        h.appendChild(r);
      });
      c.appendChild(h);
    }
    return c;
  }

  function getTopicSlug() {
    var m = location.pathname.match(/\/landing\/([a-z0-9_]+)\.html/i);
    if (m) return m[1];
    try {
      var pm = window.parent && window.parent.location.pathname.match(/\/chuyen-de\/([a-z0-9_]+)/i);
      if (pm) return pm[1];
    } catch (e) {}
    return "toeic";
  }

  function normEn(s) {
    return (s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }

  function extractBiPairs(panel) {
    var pairs = [];
    var rows = panel.querySelectorAll(".bi-row, .bi-pair");
    rows.forEach(function (r) {
      var enEl = r.querySelector(".en, .bi-en, :first-child");
      var viEl = r.querySelector(".vi, .vi-t, .bi-vi, :last-child");
      if (enEl && viEl && enEl !== viEl) {
        var en = (enEl.textContent || "").trim();
        var vi = (viEl.textContent || "").trim();
        if (en && vi) pairs.push({ en: en, vi: vi, norm: normEn(en) });
      }
    });
    if (!pairs.length) {
      // Fallback: ghép các phần tử tiếng Anh liền trước phần tử .vi-t trong mục 1.3
      panel.querySelectorAll(".vi-t").forEach(function (viEl) {
        var prev = viEl.previousElementSibling;
        if (prev && !prev.classList.contains("vi-t")) {
          var en = (prev.textContent || "").trim();
          var vi = (viEl.textContent || "").trim();
          if (en.length >= 12 && vi) pairs.push({ en: en, vi: vi, norm: normEn(en) });
        }
      });
    }
    return pairs;
  }

  function findTranslation(enText, pairs) {
    var n = normEn(enText);
    if (!n) return "";
    var head = n.slice(0, 36);
    for (var i = 0; i < pairs.length; i++) {
      if (pairs[i].norm === n || pairs[i].norm.indexOf(head) >= 0 || n.indexOf(pairs[i].norm.slice(0, 36)) >= 0) {
        return pairs[i].vi;
      }
    }
    return "";
  }

  function cleanTerm(raw) {
    return (raw || "").split("/")[0].replace(/\([^)]*\)/g, " ").replace(/[^\w\s'-]/g, " ").replace(/\s+/g, " ").trim();
  }

  function speakEn(text, rate) {
    if (!("speechSynthesis" in window)) return;
    var c = cleanTerm(text) || text;
    if (!c) return;
    window.speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(c);
    u.lang = "en-US";
    u.rate = rate || 1.0;
    window.speechSynthesis.speak(u);
  }

  function openDictTab(url) {
    setTimeout(function () {
      var w = window.open(url, "toeic-dict");
      try { if (w) w.focus(); } catch (e) {}
    }, 0);
  }

  function longmanLink(t) {
    var c = cleanTerm(t);
    return !c ? "https://www.ldoceonline.com/dictionary" : c.indexOf(" ") < 0
      ? "https://www.ldoceonline.com/dictionary/" + encodeURIComponent(c.toLowerCase())
      : "https://www.ldoceonline.com/search/english/direct/?q=" + encodeURIComponent(c);
  }

  function oxfordLink(t) {
    var c = cleanTerm(t);
    return !c ? "https://www.oxfordlearnersdictionaries.com/" : c.indexOf(" ") < 0
      ? "https://www.oxfordlearnersdictionaries.com/definition/english/" + encodeURIComponent(c.toLowerCase())
      : "https://www.oxfordlearnersdictionaries.com/search/english/?q=" + encodeURIComponent(c);
  }

  function fetchDict(term, cb) {
    var c = cleanTerm(term).toLowerCase();
    var out = { term: cleanTerm(term) || term, ipa: "", pos: "", audio: "", vi: "", viDict: [], defs: [], syn: [], ant: [] };
    if (!c) { cb(out); return; }
    var syn = {}, ant = {};
    var pDict = fetch("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(c))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && data[0]) {
          var e = data[0];
          out.ipa = e.phonetic || (e.phonetics && (e.phonetics.find(function (p) { return p.text; }) || {}).text) || "";
          out.audio = (e.phonetics && (e.phonetics.find(function (p) { return p.audio; }) || {}).audio) || "";
          (e.meanings || []).forEach(function (m) {
            if (!out.pos && m.partOfSpeech) out.pos = m.partOfSpeech;
            (m.synonyms || []).forEach(function (s) { syn[s] = 1; });
            (m.antonyms || []).forEach(function (a) { ant[a] = 1; });
            (m.definitions || []).slice(0, 2).forEach(function (d) {
              if (d.definition) out.defs.push({ pos: m.partOfSpeech || "", text: d.definition, ex: d.example || "" });
              (d.synonyms || []).forEach(function (s) { syn[s] = 1; });
              (d.antonyms || []).forEach(function (a) { ant[a] = 1; });
            });
          });
        }
      }).catch(function () {});
    var pVi = fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&dt=bd&q=" + encodeURIComponent(c))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (vd) {
        if (!vd) return;
        if (Array.isArray(vd[0])) out.vi = vd[0].map(function (x) { return (x && x[0]) || ""; }).join("").trim();
        if (Array.isArray(vd[1])) {
          vd[1].forEach(function (g) {
            var gp = g && typeof g[0] === "string" ? g[0] : "";
            var gl = g && Array.isArray(g[1]) ? g[1].filter(Boolean).slice(0, 5) : [];
            if (gl.length) out.viDict.push({ pos: gp, list: gl });
          });
        }
        if (!out.vi && out.viDict[0] && out.viDict[0].list[0]) out.vi = out.viDict[0].list[0];
      }).catch(function () {});
    Promise.all([pDict, pVi]).finally(function () {
        var p1 = Object.keys(syn).length < 3 ? fetch("https://api.datamuse.com/words?rel_syn=" + encodeURIComponent(c) + "&max=6").then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }) : Promise.resolve([]);
        var p2 = Object.keys(ant).length < 2 ? fetch("https://api.datamuse.com/words?rel_ant=" + encodeURIComponent(c) + "&max=6").then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }) : Promise.resolve([]);
        Promise.all([p1, p2]).then(function (res) {
          res[0].forEach(function (x) { if (x.word) syn[x.word] = 1; });
          res[1].forEach(function (x) { if (x.word) ant[x.word] = 1; });
          delete syn[c]; delete ant[c];
          out.syn = Object.keys(syn).slice(0, 6);
          out.ant = Object.keys(ant).slice(0, 6);
          cb(out);
        });
      });
  }

  function openDictModal(term, example, panel, lessonNo) {
    var bg = el("div", "rx-modal-bg");
    var m = el("div", "rx-modal");
    var h = el("div", "rx-modal-h");
    var tWrap = el("div");
    var hTitle = el("strong", null, cleanTerm(term) || term);
    var hSub = el("div", null, "Đang tra...");
    hSub.style.fontSize = "12px"; hSub.style.color = "var(--muted)";
    tWrap.appendChild(hTitle); tWrap.appendChild(hSub);
    var hActs = el("div", "rx-grp");
    var bSpk = btn("rx-b", "🔊 Đọc");
    var bClose = btn("rx-b rx-ic", "✕");
    hActs.appendChild(bSpk); hActs.appendChild(bClose);
    h.appendChild(tWrap); h.appendChild(hActs);

    var b = el("div", "rx-modal-b", "Đang tải từ điển...");
    var f = el("div", "rx-modal-f");
    var fLeft = el("div", "rx-grp");
    var bLong = btn("rx-b", "Longman"); bLong.onclick = function () { openDictTab(longmanLink(term)); };
    var bOxf = btn("rx-b", "Oxford"); bOxf.onclick = function () { openDictTab(oxfordLink(term)); };
    fLeft.appendChild(bLong); fLeft.appendChild(bOxf);
    var bAdd = btn("rx-b pri", "Thêm từ");
    f.appendChild(fLeft); f.appendChild(bAdd);

    m.appendChild(h); m.appendChild(b); m.appendChild(f); bg.appendChild(m);
    document.body.appendChild(bg);

    var closedByPop = false;
    try { window.history.pushState({ rxDict: true }, ""); } catch (e) {}
    function close() {
      window.removeEventListener("popstate", onPop);
      bg.remove();
      try { if (!closedByPop && window.history.state && window.history.state.rxDict) window.history.back(); } catch (e) {}
    }
    function onPop() { closedByPop = true; close(); }
    window.addEventListener("popstate", onPop);
    bClose.onclick = close;
    bg.onclick = function (e) { if (e.target === bg) close(); };

    var dictData = null;
    bSpk.onclick = function () {
      if (dictData && dictData.audio) { new Audio(dictData.audio).play().catch(function () { speakEn(term, 1.0); }); }
      else speakEn(term, 1.0);
    };
    bAdd.onclick = function () {
      close();
      openAddWordModal(term, example, dictData, panel, lessonNo);
    };

    fetchDict(term, function (res) {
      dictData = res;
      hSub.textContent = (res.ipa ? res.ipa + " " : "") + (res.pos ? "(" + res.pos + ")" : "");
      b.innerHTML = "";
      if (res.vi || (res.viDict && res.viDict.length)) {
        var vw = el("div");
        vw.style.cssText = "margin-bottom:12px;padding:10px 12px;border-radius:10px;border:1px solid #a7f3d0;background:#ecfdf5;color:#064e3b";
        var vLbl = el("div", null, "Nghĩa tiếng Việt");
        vLbl.style.cssText = "font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#047857";
        vw.appendChild(vLbl);
        if (res.vi) {
          var vMain = el("div", null, res.vi);
          vMain.style.cssText = "font-size:16px;font-weight:700;margin-top:2px";
          vw.appendChild(vMain);
        }
        (res.viDict || []).forEach(function (g) {
          var gp = el("div", null, (g.pos ? "[" + g.pos + "] " : "") + g.list.join(", "));
          gp.style.cssText = "font-size:13px;margin-top:3px";
          vw.appendChild(gp);
        });
        b.appendChild(vw);
      }
      if (res.defs.length) {
        res.defs.slice(0, 4).forEach(function (d) {
          var p = el("p", null, (d.pos ? "[" + d.pos + "] " : "") + d.text);
          p.style.marginBottom = "6px";
          b.appendChild(p);
        });
      } else {
        b.appendChild(el("p", null, "Chưa có mục từ trực tiếp — bấm Longman hoặc Oxford bên dưới."));
      }
      if (res.syn.length) {
        var sw = el("div"); sw.style.marginTop = "10px";
        sw.appendChild(el("div", null, "≈ Đồng nghĩa:"));
        res.syn.forEach(function (s) {
          var tg = btn("rx-tag syn", s); tg.onclick = function () { speakEn(s, 1.0); };
          sw.appendChild(tg);
        });
        b.appendChild(sw);
      }
      if (res.ant.length) {
        var aw = el("div"); aw.style.marginTop = "10px";
        aw.appendChild(el("div", null, "≠ Trái nghĩa:"));
        res.ant.forEach(function (a) {
          var tg = btn("rx-tag ant", "≠ " + a); tg.onclick = function () { speakEn(a, 1.0); };
          aw.appendChild(tg);
        });
        b.appendChild(aw);
      }
    });
  }

  function saveCustomVocabToStorage(entry) {
    var KEY = "toeicpart7:progress:v1";
    try {
      var raw = localStorage.getItem(KEY);
      var store = raw ? JSON.parse(raw) : { version: 1, questions: {}, rounds: {}, vocab: {}, customVocab: {}, daily: { date: "", count: 0 } };
      if (!store.customVocab) store.customVocab = {};
      store.customVocab[entry.id] = entry;
      localStorage.setItem(KEY, JSON.stringify(store));
      window.dispatchEvent(new Event("toeicpart7:progress-changed"));
      try { if (window.parent && window.parent !== window) window.parent.dispatchEvent(new Event("toeicpart7:progress-changed")); } catch (e) {}
    } catch (e) {}
  }

  function openAddWordModal(term, example, prefill, panel, lessonNo) {
    var slug = getTopicSlug();
    var lessonIdx = lessonNo ? Math.max(0, Number(lessonNo) - 1) : 0;
    var head = panel && panel.querySelector(".lesson-head h2");
    var lessonLabel = "Bài " + (lessonIdx + 1) + (head ? " · " + (head.textContent || "").slice(0, 32) : "");

    var bg = el("div", "rx-modal-bg");
    var m = el("div", "rx-modal");
    var h = el("div", "rx-modal-h");
    h.appendChild(el("strong", null, "Thêm từ mới · Bài " + (lessonIdx + 1)));
    var bClose = btn("rx-b rx-ic", "✕");
    bClose.onclick = function () { bg.remove(); };
    h.appendChild(bClose);

    var b = el("div", "rx-modal-b");
    function field(lbl, val, ph) {
      var w = el("div"); w.style.marginBottom = "8px";
      var l = el("div", null, lbl); l.style.fontSize = "12px"; l.style.fontWeight = "600"; l.style.marginBottom = "2px";
      var inp = document.createElement("input");
      inp.value = val || ""; inp.placeholder = ph || "";
      inp.style.cssText = "width:100%;padding:6px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);font:inherit";
      w.appendChild(l); w.appendChild(inp); b.appendChild(w);
      return inp;
    }
    var iTerm = field("Từ / Cụm từ *", cleanTerm(term) || term);
    var iIpa = field("Phiên âm IPA", prefill ? prefill.ipa : "", "/.../");
    var iPos = field("Từ loại", prefill ? prefill.pos : "", "v, n, adj...");
    var iMean = field("Nghĩa tiếng Việt *", prefill ? prefill.vi : "", "Nhập nghĩa ngắn gọn...");
    var iSyn = field("≈ Đồng nghĩa", prefill ? (prefill.syn || []).join(", ") : "", "cách nhau dấu phẩy");
    var iAnt = field("≠ Trái nghĩa", prefill ? (prefill.ant || []).join(", ") : "", "cách nhau dấu phẩy");
    var iCol = field("Collocations", "", "cụm từ hay đi kèm");
    var iEx = field("Ví dụ ngữ cảnh", example || "");

    if (!prefill) {
      fetchDict(term, function (res) {
        if (res.ipa && !iIpa.value) iIpa.value = res.ipa;
        if (res.pos && !iPos.value) iPos.value = res.pos;
        if (res.vi && !iMean.value) iMean.value = res.vi;
        if (res.syn.length && !iSyn.value) iSyn.value = res.syn.join(", ");
        if (res.ant.length && !iAnt.value) iAnt.value = res.ant.join(", ");
      });
    }

    var f = el("div", "rx-modal-f");
    var fL = el("div", "rx-grp");
    var bL = btn("rx-b", "Longman"); bL.onclick = function () { openDictTab(longmanLink(iTerm.value)); };
    var bO = btn("rx-b", "Oxford"); bO.onclick = function () { openDictTab(oxfordLink(iTerm.value)); };
    fL.appendChild(bL); fL.appendChild(bO);
    var bSave = btn("rx-b pri", "Lưu từ");
    bSave.onclick = function () {
      var t = iTerm.value.trim();
      if (!t) return;
      var norm = t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      var now = Date.now();
      var split = function (s) { return s.split(/[,;]+/).map(function (x) { return x.trim(); }).filter(Boolean); };
      saveCustomVocabToStorage({
        id: "custom:" + slug + ":L" + lessonIdx + ":" + (norm || "term"),
        slug: slug,
        lessonIdx: lessonIdx,
        lessonLabel: lessonLabel,
        term: t,
        ipa: iIpa.value.trim(),
        pos: iPos.value.trim(),
        meaning: iMean.value.trim() || "(Chưa nhập nghĩa)",
        synonyms: split(iSyn.value),
        antonyms: split(iAnt.value),
        collocations: iCol.value.trim(),
        example: iEx.value.trim(),
        createdAt: now,
        updatedAt: now
      });
      bg.remove();
    };
    f.appendChild(fL); f.appendChild(bSave);
    m.appendChild(h); m.appendChild(b); m.appendChild(f); bg.appendChild(m);
    document.body.appendChild(bg);
    bg.onclick = function (e) { if (e.target === bg) bg.remove(); };
    setTimeout(function () { iMean.focus(); }, 30);
  }

  function extractTraps(panel) {
    var map = {};
    if (!panel) return map;
    var cards = panel.querySelectorAll(".ans-card");
    cards.forEach(function (card) {
      var noEl = card.querySelector(".ans-no, .q-no");
      var m = (noEl ? noEl.textContent : card.textContent || "").match(/\b(\d{3})\b/);
      if (!m) return;
      var no = m[1];
      var txt = card.textContent || "";
      var trapM = txt.match(/Bẫy ETS\s*:\s*([^\n\r]+)/i) || txt.match(/Bay ETS\s*:\s*([^\n\r]+)/i);
      var clueM = txt.match(/\[Dấu vết[^\]]*\]:?\s*([^\n\r]+)/i) || txt.match(/\[Dau vet[^\]]*\]:?\s*([^\n\r]+)/i);
      map[no] = {
        trap: trapM ? trapM[1].trim() : "",
        clue: clueM ? clueM[1].trim().slice(0, 140) : ""
      };
    });
    return map;
  }

  function buildDiagnosis(rows, done, panel, lessonNo) {
    var box = el("div", "rx-diag");
    box.appendChild(el("h4", null, "Đánh giá & Hướng cải thiện"));
    var ul = el("ul");
    var traps = extractTraps(panel);

    var prev = 0;
    var slowest = null;
    var rushedWrong = [];
    done.forEach(function (r) {
      var dur = r.at - prev; prev = r.at;
      if (!slowest || dur > slowest.dur) slowest = { no: r.no, dur: dur };
      if (!r.ok && dur < 20000) rushedWrong.push(r.no);
    });

    var wrongRows = rows.filter(function (r) { return r.picked && !r.ok; });
    if (!wrongRows.length) {
      ul.appendChild(el("li", null, "Chính xác 100%! Hãy chuyển sang ôn từ vựng bài này để giữ trí nhớ dài hạn."));
    } else {
      wrongRows.forEach(function (r) {
        var info = traps[r.no];
        var msg = "Câu " + r.no + " sai" + (info && info.trap ? " — " + info.trap : "") + (info && info.clue ? " (Dấu vết: " + info.clue + ")" : "");
        ul.appendChild(el("li", null, msg));
      });
    }
    if (slowest && slowest.dur > 75000) {
      ul.appendChild(el("li", null, "Câu " + slowest.no + " mất " + fmt(Math.round(slowest.dur / 1000)) + " (>75s) — nên luyện quét từ khóa & paraphrase."));
    }
    if (rushedWrong.length) {
      ul.appendChild(el("li", null, "Đọc hơi vội (<20s) ở câu: " + rushedWrong.join(", ") + " — dễ dính bẫy chi tiết."));
    }
    var byType = {};
    rows.forEach(function (r, idx) {
      var qEl = panel.querySelectorAll(".quiz .q")[idx];
      var qt = classifyQuestion(qEl && qEl.querySelector(".q-stem") ? qEl.querySelector(".q-stem").textContent : "", idx, rows.length);
      if (!byType[qt.label]) byType[qt.label] = { ok: 0, total: 0 };
      byType[qt.label].total++;
      if (r.ok) byType[qt.label].ok++;
    });
    var weakTypes = Object.keys(byType).filter(function (k) { return byType[k].ok < byType[k].total; });
    if (weakTypes.length) {
      ul.appendChild(el("li", null, "Dạng câu cần luyện thêm: " + weakTypes.map(function (k) { return k + " (" + byType[k].ok + "/" + byType[k].total + ")"; }).join(", ") + "."));
    }
    box.appendChild(ul);

    var acts = el("div", "rx-diag-acts");
    var slug = getTopicSlug();
    var idx = lessonNo ? Math.max(0, Number(lessonNo) - 1) : 0;
    var bVoc = btn("rx-b pri", "📚 Từ vựng Bài " + (idx + 1));
    bVoc.onclick = function () {
      var url = "/chuyen-de/" + slug + "?tab=vocab&lesson=" + idx;
      try { if (window.parent && window.parent !== window) { window.parent.location.href = url; return; } } catch (e) {}
      location.href = url;
    };
    acts.appendChild(bVoc);
    box.appendChild(acts);
    return box;
  }

  function closeReader() {
    if (!R) return;
    if (R.beforeClose && !R.beforeClose()) return;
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
    if (withQuiz) {
      var n = panel.querySelectorAll(".quiz .q").length;
      var go = btn("rx-b rx-go", "⏱ Bắt đầu làm bài " + n + " phút", "Mở phòng đọc và bấm giờ ngay");
      go.onclick = function () { openReader(panel, true, true); };
      t.appendChild(el("span", "rx-sum"));
      t.appendChild(go);
    }
    var open = btn("rx-b" + (withQuiz ? "" : " pri"), withQuiz ? "☰ Đọc + làm bài (không bấm giờ)" : "⛶ Phòng đọc toàn màn hình");
    // 1.1 mở theo lựa chọn đã nhớ (mặc định có câu hỏi); 1.2 luôn mở kèm câu hỏi
    open.onclick = function () { openReader(panel, withQuiz ? true : null); };
    t.appendChild(open);
    t.appendChild(fsGroup(withQuiz ? "q" : "doc", true));
    h.appendChild(t);
    applyFs();
    if (withQuiz) updateSummary(panel);
  }

  // dòng tóm tắt lượt bấm giờ gần nhất trên tiêu đề 1.2
  function updateSummary(panel) {
    var s = panel.querySelector(".rx-sum");
    if (!s) return;
    var key = "rx-hist:" + (location.pathname.split("/").pop() || "").replace(/\.html$/, "") + ":" + panel.id;
    var h = [];
    try { h = JSON.parse(get(key, "[]")) || []; } catch (e) {}
    if (!h.length) { s.textContent = ""; return; }
    var x = h[0], limit = x.n * 60000;
    s.textContent = "Lần gần nhất " + fmt(Math.round(x.ms / 1000)) + " (" + fmtDiff(x.ms, limit).toLowerCase() + ") · " + x.s + "/" + x.n + " đúng";
    s.className = "rx-sum " + (x.ms > limit ? "bad" : "good");
  }

  function compactHead(panel) {
    var head = panel.querySelector(".lesson-head");
    var nos = [].slice.call(panel.querySelectorAll(".quiz .q-no")).map(function (x) { return parseInt(x.textContent, 10); }).filter(function (v) { return v > 0; });
    if (!head || !nos.length || head.classList.contains("rx-lh")) return;
    head.classList.add("rx-lh");
    var h2 = head.querySelector("h2"), en = head.querySelector(".en-t"), src = head.querySelector(".src span");
    // ghép "tiêu đề Việt — tiêu đề Anh" thành một câu (bỏ ngoặc thừa nếu có)
    if (h2 && en && en.textContent.trim()) {
      var enText = en.textContent.trim().replace(/^\(|\)$/g, "");
      h2.appendChild(document.createTextNode(" "));
      h2.appendChild(el("span", "rx-en", enText));
    }
    var chips = el("span", "rx-chips");
    var nDocs = panel.querySelectorAll(".papers .paper").length;
    function chip(label, val) {
      var c = el("span", "rx-chip");
      c.appendChild(el("b", null, val));
      c.appendChild(document.createTextNode(" " + label));
      if (src) c.title = src.textContent.replace(/^Nguồn:\s*/, "");
      chips.appendChild(c);
    }
    if (nDocs) chip("văn bản", String(nDocs));
    var lo = Math.min.apply(null, nos), hi = Math.max.apply(null, nos);
    chip("", "Câu " + lo + (hi > lo ? "–" + hi : ""));
    if (h2) h2.parentNode.insertBefore(chips, h2.nextSibling);
  }

  // "Tiếng Việt (ENGLISH)" ở cuối tiêu đề → bỏ phần tiếng Anh trong ngoặc cho gọn
  function mergeHeadings(panel) {
    panel.querySelectorAll(".part-h h3, .sub-h > span:nth-child(2)").forEach(function (h) {
      if (h.querySelector(".rx-en") || h.children.length) return;
      var txt = h.textContent.replace(/\s*&?\s*BẢNG ÔN TẬP ĐỊNH KỲ ANKI/gi, "").trim();
      var m = txt.match(/^(.*\S)\s*\(([^()]+)\)\s*$/);
      if (m && !/[À-ỹĐđ]/.test(m[2]) && /[A-Za-z]{3}/.test(m[2])) {
        txt = m[1].trim();
      }
      h.textContent = txt.replace(/\s*&?\s*BẢNG ÔN TẬP ĐỊNH KỲ ANKI/gi, "").trim();
    });
  }

  function stripDocMarkers(panel) {
    var rmStrat = /Original ETS Passages|Original ETS Questions|Đề thi tiếng Anh gốc|Bấm chọn đáp án để tự kiểm tra|CHIẾN THUẬT 5 PHÚT/i;
    panel.querySelectorAll(".strat-t").forEach(function (t) {
      if (rmStrat.test(t.textContent || "")) t.remove();
    });
    var rmExact = /^(?:CHIẾN THUẬT 5 PHÚT TỐI ƯU:.*|FEYNMAN MULTI-PERSPECTIVE ANALYSIS|BA PERSPECTIVE|FIRE EVACUATION WORKFLOW|So do Quy trinh Luan chuyen Nghiep vu\s*\(Ban Tieng Viet\)|\(English Translation\)|ENGLISH|TIẾNG VIỆT)$/i;
    panel.querySelectorAll("p, h4, h5, div, span, th").forEach(function (elNode) {
      if (elNode.children.length) return;
      var txt = (elNode.textContent || "").trim();
      if (!txt) return;
      if (rmExact.test(txt) || /^CHIẾN THUẬT 5 PHÚT TỐI ƯU:/i.test(txt)) {
        elNode.remove();
      } else if (/\(English Translation\)/i.test(txt)) {
        elNode.textContent = txt.replace(/\s*\(English Translation\)/gi, "").trim();
      }
    });
    // Ẩn hàng tiêu đề bảng chỉ có ENGLISH | TIẾNG VIỆT
    panel.querySelectorAll("tr").forEach(function (tr) {
      var cells = tr.querySelectorAll("th, td");
      if (cells.length === 2) {
        var a = (cells[0].textContent || "").trim();
        var b = (cells[1].textContent || "").trim();
        if ((/^ENGLISH$/i.test(a) && /^TIẾNG VIỆT$/i.test(b)) || (!a && !b)) tr.remove();
      }
    });
    panel.querySelectorAll(".papers .paper").forEach(function (paper) {
      var w = document.createTreeWalker(paper, NodeFilter.SHOW_TEXT, null);
      var node, toRemove = [];
      while ((node = w.nextNode())) {
        if (!node.nodeValue || !/\(DOCUMENT\s+\d+\s+OF\s+\d+\)/i.test(node.nodeValue)) continue;
        if (node.parentElement && node.parentElement.closest(".paper-tag")) continue;
        node.nodeValue = node.nodeValue.replace(/\s*\(DOCUMENT\s+\d+\s+OF\s+\d+\)/gi, "");
        if (!node.nodeValue.trim() && node.parentElement && node.parentElement !== paper && !node.parentElement.children.length) {
          toRemove.push(node.parentElement);
        }
      }
      toRemove.forEach(function (elNode) { elNode.remove(); });
    });
  }

  function enhanceToc(panel) {
    var toc = panel.querySelector(".toc");
    if (!toc || toc.querySelector(".rx-toc-btn")) return;
    toc.querySelectorAll("a").forEach(function (a) {
      if (!a.title) a.title = (a.textContent || "").replace(/\s+/g, " ").trim();
    });
    var b = btn("rx-toc-btn", "", "Thu gọn / mở rộng mục lục");
    function paint() {
      var mini = document.documentElement.classList.contains("rx-toc-mini");
      b.textContent = mini ? "»" : "« Thu gọn";
      b.title = mini ? "Mở rộng mục lục" : "Thu gọn mục lục";
    }
    b.onclick = function () {
      var mini = !document.documentElement.classList.contains("rx-toc-mini");
      document.documentElement.classList.toggle("rx-toc-mini", mini);
      set("rx-toc", mini ? "1" : "0");
      document.querySelectorAll(".rx-toc-btn").forEach(function (x) {
        x.textContent = mini ? "»" : "« Thu gọn";
        x.title = mini ? "Mở rộng mục lục" : "Thu gọn mục lục";
      });
    };
    if (get("rx-toc", "0") === "1") document.documentElement.classList.add("rx-toc-mini");
    paint();
    toc.insertBefore(b, toc.firstChild);
  }

  function buildInlineSplit(panel) {
    var papers = panel.querySelector(".papers");
    var quiz = panel.querySelector(".quiz");
    if (!papers || !quiz || panel.querySelector(".rx-inline-split")) return;
    var split = el("div", "rx-inline-split");
    var saved = parseFloat(get("rx-inline-split", "50"));
    if (isFinite(saved)) split.style.setProperty("--rx-inline-split", String(Math.min(75, Math.max(35, saved))));

    var left = el("div", "rx-inline-left");
    var resizer = el("div", "rx-inline-resizer");
    resizer.title = "Kéo để điều chỉnh kích thước cột";
    var right = el("div", "rx-inline-right");

    var sub11 = papers.closest(".sub");
    var sub12 = quiz.closest(".sub");
    var part1 = papers.closest(".part");
    if (part1) part1.classList.add("rx-part1-hide");
    if (sub11) sub11.classList.add("rx-sub11-hide");
    if (sub12 && sub12 !== sub11) sub12.style.display = "none";
    panel.querySelectorAll(".toc a").forEach(function (a) {
      if (/^1\.2\b/.test((a.textContent || "").trim())) a.style.display = "none";
    });

    var tools11 = sub11 && sub11.querySelector(".sub-h .rx-tools");
    var heroEl = document.querySelector(".hero-band .hero");
    if (tools11 && heroEl) {
      panel._rxTools = tools11;
      var oldTools = heroEl.querySelector(".rx-tools");
      if (oldTools) oldTools.remove();
      heroEl.appendChild(tools11);
    } else if (tools11) {
      var toolbar = el("div", "rx-inline-toolbar");
      toolbar.appendChild(tools11);
      papers.parentNode.insertBefore(toolbar, papers);
    }

    // Chèn split vào vị trí của .papers
    papers.parentNode.insertBefore(split, papers);

    // Thanh chọn chữ ngay trên cột trái (Đọc · Tra từ · Thêm từ · 📌 Đánh dấu)
    var iSelBar = el("div", "rx-selbar");
    var lessonNo = (panel.id || "").replace(/\D+/g, "") || "1";
    function onInlineSelect() {
      var sel = window.getSelection();
      var raw = sel ? sel.toString().trim() : "";
      if (!raw || raw.length > 60 || /[\r\n]/.test(raw)) return;
      var anchor = sel && sel.anchorNode ? sel.anchorNode.textContent || "" : "";
      var sents = anchor.split(/(?<=[.!?])\s+/);
      var ex = sents.find(function (s) { return s.toLowerCase().indexOf(raw.toLowerCase()) >= 0; }) || anchor;
      ex = ex.trim().slice(0, 260);
      iSelBar.innerHTML = "";
      iSelBar.appendChild(el("span", "term", "“" + raw + "”"));
      var bS = btn("rx-b", "🔊 Đọc"); bS.onclick = function () { speakEn(raw, 1.0); };
      var bD = btn("rx-b", "Tra từ"); bD.onclick = function () { openDictModal(raw, ex, panel, lessonNo); };
      var bA = btn("rx-b pri", "Thêm từ"); bA.onclick = function () { openAddWordModal(raw, ex, null, panel, lessonNo); };
      var bP = btn("rx-b", "📌 Đánh dấu"); bP.onclick = function () { pinSelection(papers); iSelBar.classList.remove("on"); };
      var bC = btn("rx-b rx-ic", "✕"); bC.onclick = function () { iSelBar.classList.remove("on"); };
      [bS, bD, bA, bP, bC].forEach(function (x) { iSelBar.appendChild(x); });
      iSelBar.classList.add("on");
    }
    papers.addEventListener("mouseup", onInlineSelect);
    papers.addEventListener("touchend", onInlineSelect);

    // Thanh đầu cột phải: ⚡ Chiến thuật + ⏱ Bấm giờ 5 phút + Thanh nhịp 4 chặng
    var qBar = el("div", "rx-quiz-bar");
    var bStrat = btn("rx-b", "⚡ Chiến thuật", "Mở cẩm nang 4 bước cuốn chiếu & 7 dạng câu hỏi");
    bStrat.onclick = openStrategyModal;
    var bTimer = btn("rx-b rx-go", "⏱ Bấm giờ 5 phút", "Bắt đầu tính giờ theo 4 chặng cuốn chiếu");
    var paceBar = el("div", "rx-pace");
    var stages = [
      { t: "0:00–0:15", name: "Bản đồ 3 VB", max: 15 },
      { t: "0:15–1:45", name: "Văn bản 1 + C1–2", max: 105 },
      { t: "1:45–3:30", name: "Văn bản 2 + C3", max: 210 },
      { t: "3:30–5:15", name: "Văn bản 3 + C4–5", max: 9999 }
    ];
    var stageEls = stages.map(function (st) {
      var d = el("div", "rx-pace-s");
      d.appendChild(el("b", null, st.t));
      d.appendChild(el("span", null, st.name));
      paceBar.appendChild(d);
      return d;
    });
    var tClock = el("span", "rx-fsv");
    tClock.style.display = "none";
    var tId = 0, tSec = 0;
    function paintPace(sec) {
      var m = Math.floor(sec / 60), s = sec % 60;
      tClock.textContent = m + ":" + (s < 10 ? "0" : "") + s;
      var activeIdx = stages.findIndex(function (st) { return sec < st.max; });
      if (activeIdx < 0) activeIdx = 3;
      stageEls.forEach(function (d, i) { d.classList.toggle("now", i === activeIdx); });
    }
    bTimer.onclick = function () {
      if (tId) {
        clearInterval(tId); tId = 0;
        bTimer.textContent = "⏱ Bấm giờ 5 phút";
        paceBar.classList.remove("on");
        tClock.style.display = "none";
        return;
      }
      tSec = 0;
      bTimer.textContent = "⏹ Dừng";
      paceBar.classList.add("on");
      tClock.style.display = "inline";
      paintPace(0);
      tId = setInterval(function () { tSec++; paintPace(tSec); }, 1000);
    };
    qBar.appendChild(bStrat);
    qBar.appendChild(bTimer);
    qBar.appendChild(tClock);
    var quizH = quiz.querySelector(".quiz-h");
    if (quizH) {
      quizH.style.marginLeft = "auto";
      qBar.appendChild(quizH);
    }

    // Lộ trình làm bài gọn (1–2 dòng): Mục đích -> Chi tiết -> Từ vựng -> ...
    var planBar = el("div", "rx-plan");
    planBar.appendChild(el("span", "rx-plan-lbl", "🎯 Thứ tự:"));
    var planItems = Array.prototype.map.call(quiz.querySelectorAll(".q"), function (qEl, idx) {
      var noEl = qEl.querySelector(".q-no");
      return {
        qEl: qEl,
        idx: idx,
        no: noEl ? noEl.textContent.trim() : String(idx + 1),
        pri: Number(qEl.dataset.rxPri || 4),
        type: qEl.dataset.rxType || "Chi tiết",
        time: qEl.dataset.rxTime || "35–50s",
        doc: qEl.dataset.rxDoc || "Văn bản 1"
      };
    }).sort(function (a, b) { return a.pri - b.pri || a.idx - b.idx; });
    var planChips = planItems.map(function (it) {
      var shortDoc = it.doc.replace(/Văn bản\s*/g, "VB").replace(" + đối chiếu ", "+");
      var chip = btn("rx-plan-chip", it.no + " · " + it.type + " (" + shortDoc + ")", "Đọc " + it.doc + " · Định mức " + it.time);
      chip.onclick = function () {
        it.qEl.scrollIntoView({ behavior: "smooth", block: "center" });
      };
      planBar.appendChild(chip);
      return { qEl: it.qEl, chip: chip };
    });
    quiz.addEventListener("click", function () {
      setTimeout(function () {
        planChips.forEach(function (pc) {
          var answered = pc.qEl.classList.contains("rx-answered") || !!pc.qEl.querySelector(".opt.rx-pick, .opt.selected");
          pc.chip.classList.toggle("done", answered);
        });
      }, 40);
    });

    left.appendChild(iSelBar);
    left.appendChild(papers);
    right.appendChild(qBar);
    right.appendChild(paceBar);
    right.appendChild(planBar);
    right.appendChild(quiz);

    // Ẩn tóm tắt 1.3 lúc đang làm bài → tự mở khi làm xong hết câu hỏi (hoặc bấm Mở xem ngay)
    var sub13 = null;
    panel.querySelectorAll(".sub").forEach(function (s) {
      var h = s.querySelector(".sub-h");
      if (h && /^1\.3\b/.test((h.textContent || "").trim())) sub13 = s;
    });
    if (sub13 && !sub13.querySelector(".rx-sub13-hold")) {
      var hold = el("div", "rx-sub13-hold");
      hold.appendChild(el("span", null, "🔒 Tóm tắt & hướng dẫn 1.3 tự mở sau khi bạn hoàn thành các câu hỏi."));
      var bUnlock = btn("rx-b", "Mở xem ngay");
      function unlock13() {
        sub13.classList.remove("rx-sub13-masked");
        hold.style.display = "none";
      }
      bUnlock.onclick = unlock13;
      hold.appendChild(bUnlock);
      sub13.classList.add("rx-sub13-masked");
      sub13.appendChild(hold);
      quiz.addEventListener("click", function () {
        setTimeout(function () {
          var totalQ = quiz.querySelectorAll(".q").length;
          var doneQ = quiz.querySelectorAll(".q.rx-answered, .q .opt.rx-pick, .q .opt.selected").length;
          if (totalQ > 0 && doneQ >= totalQ) unlock13();
        }, 60);
      });
    }

    split.appendChild(left);
    split.appendChild(resizer);
    split.appendChild(right);

    // Kéo thanh chia cột
    var drag = false;
    resizer.addEventListener("pointerdown", function (e) {
      drag = true; resizer.classList.add("drag");
      try { resizer.setPointerCapture(e.pointerId); } catch (err) {}
    });
    resizer.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var rect = split.getBoundingClientRect();
      if (rect.width <= 0) return;
      var pct = Math.min(75, Math.max(35, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
      split.style.setProperty("--rx-inline-split", String(pct));
      set("rx-inline-split", String(pct));
    });
    var endDrag = function () { drag = false; resizer.classList.remove("drag"); };
    resizer.addEventListener("pointerup", endDrag);
    resizer.addEventListener("pointercancel", endDrag);
  }

  function formatStepParagraphs(panel) {
    panel.querySelectorAll(".step p").forEach(function (p) {
      if (p.dataset.rxFmt) return;
      var txt = (p.textContent || "").trim();
      if (!txt || txt.length < 60) return;

      var lead = "";
      var body = txt;
      var colonIdx = txt.indexOf(":");
      if (colonIdx > 0 && colonIdx < 80) {
        lead = txt.slice(0, colonIdx + 1).trim();
        body = txt.slice(colonIdx + 1).trim();
      }

      var items = [];
      if (/\s*[→➔➜➡]\s*/.test(body)) {
        items = body.split(/\s*[→➔➜➡]\s*/).map(function (s) { return s.trim(); }).filter(Boolean);
      } else if (/;\s*(?:Văn bản|Đoạn|Tài liệu)\s*\d+/i.test(body)) {
        items = body.split(/;\s*(?=(?:Văn bản|Đoạn|Tài liệu)\s*\d+)/i).map(function (s) { return s.replace(/;\s*$/, "").trim(); }).filter(Boolean);
      } else if ((body.match(/;/g) || []).length >= 2) {
        items = body.split(/\s*;\s*/).map(function (s) { return s.trim(); }).filter(Boolean);
      }
      if (items.length < 2) return;

      p.dataset.rxFmt = "1";
      p.textContent = "";
      if (lead) p.appendChild(el("div", "rx-step-lead", lead));
      var ul = el("ul", "rx-step-list");
      items.forEach(function (it) {
        var li = document.createElement("li");
        var m = it.match(/^((?:Văn bản|Đoạn|Tài liệu)\s*\d+\b(?:\s*(?:là|—|-|:))?)\s*(.*)$/i);
        if (m) {
          var label = m[1].replace(/\s+là$/i, "").trim();
          li.appendChild(el("strong", null, label + ": "));
          li.appendChild(document.createTextNode(m[2]));
        } else {
          li.textContent = it;
        }
        ul.appendChild(li);
      });
      p.appendChild(ul);
    });
  }

  function enhancePanel(panel) {
    compactHead(panel);
    mergeHeadings(panel);
    stripDocMarkers(panel);
    enhanceToc(panel);
    formatStepParagraphs(panel);
    var papers = panel.querySelector(".papers");
    if (papers) addTools(papers.closest(".sub"), panel, false);
    var quiz = panel.querySelector(".quiz");
    if (quiz) {
      enhanceQuiz(quiz);
      if (papers) addTools(quiz.closest(".sub"), panel, true);
    }
    buildInlineSplit(panel);
  }

  function scan() {
    document.querySelectorAll("section[role=tabpanel]").forEach(function (p) {
      if (p.firstChild && !p.dataset.rx) { p.dataset.rx = "1"; enhancePanel(p); }
    });
  }
  // banner: 10 bài → 2 hàng × 5 cột trên màn rộng (thay vì 4 hàng × 3 cột)
  function syncAdjacentYard() {
    var yard = document.querySelector(".hero-band .yard");
    if (!yard) return;
    var boxes = Array.prototype.slice.call(yard.querySelectorAll(".box"));
    var onIdx = boxes.findIndex(function (bx) { return bx.classList.contains("on"); });
    boxes.forEach(function (bx, i) {
      bx.classList.toggle("rx-adj", onIdx >= 0 && (i === onIdx - 1 || i === onIdx + 1));
    });
  }

  function markYard() {
    var yard = document.querySelector(".hero-band .yard");
    if (!yard) return;
    if (yard.children.length === 10) yard.classList.add("rx-y10");
    yard.querySelectorAll(".box").forEach(function (bx) {
      var n = bx.querySelector(".n");
      var c = bx.querySelector(".code");
      if (c && !bx.title) bx.title = (n ? n.textContent.trim() + " · " : "") + c.textContent.trim();
    });
    syncAdjacentYard();
    new MutationObserver(syncAdjacentYard).observe(yard, { attributes: true, subtree: true, attributeFilter: ["class"] });
  }

  function init() {
    if (window.parent && window.parent !== window) document.documentElement.classList.add("rx-in-iframe");
    markYard();
    // Gộp Song ngữ / Che bản dịch + Tối/Sáng (+ Tổng hợp nếu có) lên banner, bỏ thanh .bar lặp lại
    var heroLeft = document.querySelector(".hero-band .hero > div:first-child");
    var modeEl = document.querySelector(".bar .mode");
    var paraTab = document.getElementById("tab-paraphrase");
    if (heroLeft && !heroLeft.querySelector(".rx-hero-ctrls")) {
      var ctrls = el("div", "rx-hero-ctrls");
      if (window.parent !== window) {
        var backBtn = btn("rx-para-btn", "← Chuyên đề", "Quay lại danh sách chuyên đề");
        backBtn.onclick = function () { window.parent.postMessage({ type: "landing-go-topics" }, "*"); };
        ctrls.appendChild(backBtn);
      }
      if (modeEl) ctrls.appendChild(modeEl);
      ctrls.appendChild(themeBtn());
      if (paraTab) {
        var pb = btn("rx-para-btn", "★ Tổng hợp", "Mở bảng tổng hợp thuật ngữ / Paraphrase");
        pb.onclick = function () { paraTab.click(); };
        ctrls.appendChild(pb);
      }
      heroLeft.appendChild(ctrls);
    } else {
      var barIn = document.querySelector(".bar-in");
      if (barIn && !barIn.querySelector(".rx-theme")) barIn.appendChild(themeBtn());
    }
    scan();
    var main = document.getElementById("main");
    if (main) new MutationObserver(function () {
      scan();
      var heroEl = document.querySelector(".hero-band .hero");
      if (!heroEl) return;
      var active = main.querySelector("section[role=tabpanel]:not([hidden])");
      if (active && active._rxTools && active._rxTools.parentNode !== heroEl) {
        var oldT = heroEl.querySelector(".rx-tools");
        if (oldT) oldT.remove();
        heroEl.appendChild(active._rxTools);
      }
    }).observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
