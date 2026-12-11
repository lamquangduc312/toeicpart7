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

  var FS_KEY = "rx-fs", QFS_KEY = "rx-qfs", VIEW_KEY = "rx-view", QUIZ_KEY = "rx-quiz", SPLIT_KEY = "rx-split", THEME_KEY = "rx-theme";
  // mặc định lần đầu mở: nền sáng, chữ văn bản 20, chữ câu hỏi 20, cuộn liền, đọc + làm bài
  var FS_MIN = 14, FS_MAX = 28, FS_DEF = 20;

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
    ".q-stem{font-size:calc(var(--rx-qfs) + .5px)}.opt,.rx-qvi-opt{font-size:calc(var(--rx-qfs) - .5px)!important}" +
    ".q-fb{font-size:calc(var(--rx-qfs) - 2px)}" +
    ".rx-fsl{font-size:11.5px;color:var(--muted);margin-right:2px}" +
    ".rx-theme{font-size:14px;line-height:1.3;padding:4px 10px}" +
    ".bar-in .rx-theme{flex:0 0 auto}" +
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
    ".rx-title{flex:0 1 auto;cursor:default}" +
    ".rx-b.rx-ic{min-width:32px;padding:4px 9px;text-align:center}" +
    ".rx-help{font-family:var(--f-mono);font-size:11.5px;color:var(--muted);padding:6px 14px;border-bottom:1px solid var(--line);background:var(--surface)}" +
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
    ".rx-hint{font-family:var(--f-mono);font-size:11px;color:var(--muted);padding:0 14px 8px}" +
    "@media (max-width:900px){.rx-reader.with-quiz .rx-body{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) minmax(0,1fr)}" +
    ".rx-reader.with-quiz .rx-split-h{display:none}.rx-quiz{border-top:1px solid var(--line)}.rx-hint{display:none}.rx-title small{display:none}" +
    ".rx-top{padding:8px 10px;gap:6px}.rx-title{flex:1 1 100%;font-size:16px}.rx-b{padding:4px 9px}.rx-cols{padding:10px 8px;gap:8px}.rx-dtabs{padding:8px 8px 0}}" +
    /* câu hỏi song ngữ */
    ".quiz{container-type:inline-size}" +
    ".q.rx-bi{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 18px;align-items:start}" +
    ".rx-qen{display:flex;flex-direction:column;gap:8px;min-width:0}" +
    ".rx-qvi{border-left:1px dashed var(--line);padding-left:16px;display:flex;flex-direction:column;gap:6px;min-width:0;color:var(--vi)}" +
    ".rx-qvi-stem{font-weight:600;font-size:calc(var(--rx-qfs) + .5px);line-height:1.45}" +
    ".rx-qvi-opts{display:grid;gap:6px}" +
    ".rx-qvi-opt{display:flex;gap:10px;align-items:flex-start;padding:8px 12px;border:1px solid transparent;border-radius:7px;line-height:1.45}" +
    ".rx-qvi-opt .k{font-family:var(--f-mono);font-weight:500;font-size:13px;color:var(--c);flex:0 0 auto;margin-top:1px}" +
    ".rx-qvi-opt.en{color:var(--muted);font-style:italic}" +
    ".q.rx-answered .rx-qvi-opt.correct{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 10%,transparent)}" +
    ".q.rx-answered .rx-qvi-opt.correct .k{color:var(--ok)}" +
    ".rx-qvi-hold{font-size:12.5px;color:var(--muted);font-style:italic}" +
    ".q.rx-hold:not(.rx-answered) .rx-qvi-opts{display:none}.q.rx-answered .rx-qvi-hold{display:none}" +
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
    D + ".box.on{background:#2563EB!important}" + D + ".box.on .n{color:#fff!important}" +
    // dịch tiếng Việt: kem ấm, tách bạch với tiếng Anh trắng
    D + ".rx-qvi," + D + ".vi-t," + D + ".pair .vi," + D + "td.m{color:var(--vi)}" +
    D + ".pair .vi{background:color-mix(in srgb,var(--vi) 4%,transparent)}" +
    D + ".rx-qvi-opt.en{color:#9CA3AF}" +
    D + ".opt.rx-pick{background:color-mix(in srgb,#2563EB 28%,var(--surface))}" + D + ".opt.rx-pick .k{color:#BFD5FF!important}";

  /* banner chuyên đề gọn: bỏ dòng "Chuyên đề…" và dòng mô tả phương pháp, tiêu đề 1 dòng,
     số liệu 1 hàng, 9 bài thành nút nhỏ 1 dòng (số + tên, bỏ mã câu) */
  var H = ".hero-band ";
  var cssHero =
    H + ".hero{padding-block:14px!important;gap:clamp(14px,2vw,28px)!important;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr)!important}" +
    // bỏ dòng "Chuyên đề…", mô tả phương pháp và hàng số liệu (9 bài · 45 câu hỏi · …)
    H + ".eyebrow," + H + ".en-sub," + H + ".stats{display:none!important}" +
    H + ".hero h1{font-size:clamp(19px,1.8vw,28px)!important;line-height:1.2!important;margin-top:0!important}" +
    H + ".hero h1 br{display:none}" + H + ".hero h1 span::before{content:'\\00a0'}" +
    H + ".yard{gap:6px!important;max-width:none!important;width:100%}" +
    H + ".box{min-height:0!important;padding:6px 10px!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;text-align:left!important;gap:8px!important;border-radius:9px!important}" +
    H + ".box:hover{transform:translateY(-1px)!important}" +
    H + ".box .n{font-size:15px!important;order:-1;flex:0 0 auto}" +
    H + ".box .qr{display:none!important}" +
    H + ".box .code{display:block!important;-webkit-line-clamp:unset!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12.5px!important;min-width:0}" +
    // 10 bài: 2 hàng × 5 cột, tên được xuống 2 dòng
    "@media (min-width:1600px){" + H + ".yard.rx-y10{grid-template-columns:repeat(5,minmax(0,1fr))!important}" +
    H + ".yard.rx-y10 .code{display:-webkit-box!important;-webkit-box-orient:vertical;-webkit-line-clamp:2!important;white-space:normal;line-height:1.25}}" +
    "@media (max-width:1020px){" + H + ".hero{grid-template-columns:minmax(0,1fr)!important}" + H + ".yard{justify-self:stretch!important}}";

  /* đầu bài gọn: bỏ "BÀI THỰC HÀNH", số bài thành huy hiệu cùng hàng tiêu đề, tiêu đề tiếng Anh ghép vào cùng câu
     sau dấu "—" (nhỏ, nhạt), hộp "NGUỒN …" dài thay bằng 2 nhãn ngắn: số văn bản · dải câu (nguồn đầy đủ ở tooltip) */
  var LH = ".lesson-head.rx-lh";
  var cssHead =
    LH + "{display:flex!important;align-items:center!important;gap:12px!important;padding-bottom:12px!important;border-bottom-width:1px!important}" +
    LH + " .big-n{flex:0 0 auto;font-size:22px!important;line-height:1!important;padding:7px 11px;border-radius:10px;background:var(--brand);color:#fff!important;letter-spacing:0!important}" +
    LH + " .big-n small," + LH + " .en-t," + LH + " .src{display:none!important}" +
    LH + ">div:last-child{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;min-width:0}" +
    LH + " h2{font-size:clamp(18px,1.6vw,24px)!important;line-height:1.25!important;min-width:0}" +
    LH + " h2 .rx-en{font-size:.68em;font-weight:600;letter-spacing:.03em;color:var(--muted);white-space:normal}" +
    LH + " h2 .rx-en::before{content:'— ';color:var(--line)}" +
    // tiêu đề PHẦN / mục: "Tiếng Việt (ENGLISH)" → "Tiếng Việt — English" nhỏ, nhạt, liền một câu
    ".part-h h3 .rx-en,.sub-h .rx-en{font-size:.72em;font-weight:600;letter-spacing:.03em;color:var(--muted)}" +
    ".part-h h3 .rx-en::before,.sub-h .rx-en::before{content:'— ';color:var(--line)}" +
    // trang tổng hợp: bỏ dòng "Bảng tổng hợp N thuật ngữ vàng · Nạp Anki"
    "#panel-paraphrase .lesson-head .en-t{display:none!important}" +
    ".rx-chips{display:flex;gap:6px;flex-wrap:wrap}" +
    ".rx-chip{font:500 12px/1.7 var(--f-mono);border:1px solid var(--line);background:var(--surface);color:var(--muted);border-radius:999px;padding:0 10px;white-space:nowrap;cursor:default}" +
    ".rx-chip b{color:var(--ink);font-weight:600}";

  var st = document.createElement("style");
  st.textContent = css + cssDark + cssHero + cssHead;
  document.head.appendChild(st);

  /* ---------- cỡ chữ ---------- */
  // hai cỡ chữ riêng: "doc" = văn bản (--rx-fs), "q" = câu hỏi (--rx-qfs)
  function clampFs(v) { return Math.min(FS_MAX, Math.max(FS_MIN, parseFloat(v) || FS_DEF)); }
  var FS = {
    doc: { key: FS_KEY, css: "--rx-fs", v: clampFs(get(FS_KEY, FS_DEF)), labels: [], name: "Văn bản" },
    q: { key: QFS_KEY, css: "--rx-qfs", v: clampFs(get(QFS_KEY, FS_DEF)), labels: [], name: "Câu hỏi" }
  };
  function applyFs() {
    ["doc", "q"].forEach(function (k) {
      var f = FS[k];
      document.documentElement.style.setProperty(f.css, f.v + "px");
      f.labels.forEach(function (l) { l.textContent = f.v + "px"; });
    });
  }
  function bumpFs(k, d) { var f = FS[k]; f.v = clampFs(f.v + d); set(f.key, String(f.v)); applyFs(); }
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
    // mặc định nền sáng (không theo cài đặt máy); chỉ tối khi người dùng đã chọn tối
    var t = get(THEME_KEY, "");
    document.documentElement.setAttribute("data-theme", t === "dark" ? "dark" : "light");
  })();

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
    var bFull = btn("rx-b", "⛶", "Toàn màn hình");
    var bClose = btn("rx-b pri", "✕ Đóng", "Thoát phòng đọc (Esc)");
    var tm = timerUI(quiz);
    var qfs = fsGroup("q", true);
    if (!quiz) qfs.hidden = true;
    [title, tm.box, seg, fsGroup("doc", true), qfs, bQuiz, themeBtn(), bFull, bHelp, bClose].forEach(function (x) { top.appendChild(x); });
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
      var card = resultCard(ms, LIMIT, score, rows, pauses, hist);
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

  function resultCard(ms, limit, score, rows, pauses, hist) {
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

  // "Tiếng Việt (ENGLISH)" ở cuối tiêu đề → tách phần tiếng Anh thành <span class="rx-en"> liền sau, bỏ ngoặc
  function mergeHeadings(panel) {
    panel.querySelectorAll(".part-h h3, .sub-h > span:nth-child(2)").forEach(function (h) {
      if (h.querySelector(".rx-en") || h.children.length) return;
      var m = h.textContent.match(/^(.*\S)\s*\(([^()]+)\)\s*$/);
      if (!m || /[À-ỹĐđ]/.test(m[2]) || !/[A-Za-z]{3}/.test(m[2])) return;
      h.textContent = m[1] + " ";
      h.appendChild(el("span", "rx-en", m[2].trim()));
    });
  }

  function enhancePanel(panel) {
    compactHead(panel);
    mergeHeadings(panel);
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
  // banner: 10 bài → 2 hàng × 5 cột trên màn rộng (thay vì 4 hàng × 3 cột)
  function markYard() {
    var yard = document.querySelector(".hero-band .yard");
    if (yard && yard.children.length === 10) yard.classList.add("rx-y10");
  }

  function init() {
    markYard();
    // nút tối/sáng trên thanh tab, cạnh "Song ngữ / Che bản dịch"
    var barIn = document.querySelector(".bar-in");
    if (barIn && !barIn.querySelector(".rx-theme")) barIn.appendChild(themeBtn());
    scan();
    var main = document.getElementById("main");
    if (main) new MutationObserver(scan).observe(main, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
