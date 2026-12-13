/*
 * Phần 5 (Từ vựng) của Landing Page – hiển thị gọn + nhãn trạng thái ôn tập.
 *
 * - Mỗi thẻ từ chỉ hiện: từ, phiên âm, nghĩa. Chip đồng nghĩa (≈) và câu ví dụ thu gọn, bấm để mở.
 * - Nhãn trạng thái (Mới / Đến hạn / Hay quên / Đang nhớ / Vững) đọc từ tiến độ của app
 *   (localStorage "toeicpart7:progress:v1") qua bảng tra "toeicpart7:vocab-index:<slug>"
 *   do trang /chuyen-de/<slug> ghi ra (src/routes/chuyen-de.$slug.tsx).
 * - Nút "Ôn N từ của bài này" mở thẳng flashcard của bài trong app.
 *
 * Được chèn vào mọi file landing bằng scripts/patch-landing.mjs (import-topic.mjs tự chèn cho chuyên đề mới).
 */
(function () {
  if (window.__vocabEnhance) return;
  window.__vocabEnhance = true;

  var m = location.pathname.match(/\/landing\/([a-z0-9_]+)\.html/);
  var slug = m ? m[1] : "";
  var PROGRESS_KEY = "toeicpart7:progress:v1";
  var INDEX_KEY = "toeicpart7:vocab-index:" + slug;

  function norm(s) {
    return (s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  }
  function readJSON(k) {
    try {
      return JSON.parse(localStorage.getItem(k) || "null");
    } catch (e) {
      return null;
    }
  }
  // Giống vocabStatus() trong src/lib/progress.ts
  function statusOf(rec, now) {
    if (!rec) return "new";
    var struggling = rec.lapses >= 2 || rec.lastRating <= 2;
    if (rec.nextReviewAt <= now) return struggling ? "weak" : "due";
    if (rec.reps >= 2 && !struggling) return "mastered";
    return "learning";
  }
  var LABEL = {
    new: "🆕 Mới",
    weak: "💪 Hay quên",
    due: "🔥 Đến hạn",
    learning: "⏳ Đang nhớ",
    mastered: "🌟 Vững",
  };

  var css =
    ".vocab .vc{gap:10px!important;padding:18px 20px!important}" +
    ".vocab .vc-h{display:flex!important;flex-wrap:wrap!important;align-items:baseline!important;gap:6px 10px!important}" +
    ".vocab .vc .chips{display:flex!important;flex-wrap:wrap;gap:6px}" +
    ".vocab .vc .ex{display:flex!important;flex-direction:column!important;gap:6px!important}" +
    ".vocab .vc .ex i{display:block!important}" +
    ".vocab .vc .ex .vi-t,.vocab .vc .ex .vx-vi{display:block!important;padding-left:10px;border-left:2px solid rgba(148,163,184,.35);font-style:normal}" +
    ".vocab .vc .vx-mean-main{display:block}" +
    ".vocab .vc .vx-mean-list{margin:4px 0 0;padding-left:0;list-style:none;display:flex;flex-direction:column;gap:3px}" +
    ".vocab .vc.vx-done{opacity:.88}" +
    ".vx-more{align-self:flex-start;border:1px solid var(--line);background:transparent;color:var(--muted);border-radius:999px;padding:2px 10px;font:600 11.5px/1.6 inherit;cursor:pointer}" +
    ".vx-more:hover{color:var(--c,var(--brand));border-color:currentColor}" +
    ".vx-st{display:inline-block;border-radius:999px;padding:1px 8px;font:700 10.5px/1.6 system-ui,sans-serif;white-space:nowrap;margin-left:auto}" +
    ".vx-st.new{background:#f1f5f9;color:#475569}.vx-st.weak{background:#ffe4e6;color:#be123c}" +
    ".vx-st.due{background:#ffedd5;color:#c2410c}.vx-st.learning{background:#e0f2fe;color:#0369a1}" +
    ".vx-st.mastered{background:#d1fae5;color:#047857}" +
    ".vx-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:0 0 12px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface);font-size:13px}" +
    ".vx-bar .vx-sum{display:flex;flex-wrap:wrap;gap:4px 10px;color:var(--muted)}" +
    ".vx-bar .vx-sum b{color:inherit}" +
    ".vx-bar .vx-act{display:flex;gap:6px;margin-left:auto}" +
    ".vx-btn{border:1px solid var(--line);background:transparent;border-radius:8px;padding:5px 10px;font:600 12.5px/1.3 inherit;color:inherit;cursor:pointer;text-decoration:none;white-space:nowrap}" +
    ".vx-btn.go{background:var(--c,var(--brand));border-color:transparent;color:#fff}" +
    ".vx-btn:hover{filter:brightness(1.08)}";
  var st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);

  function lessonInfo(vocabEl) {
    var sec = vocabEl.closest("section.part");
    var mm = sec && sec.id.match(/^b(\d+)-p/);
    var n = mm ? mm[1] : "1";
    var idx = readJSON(INDEX_KEY);
    var lessonIdx = idx && idx.lessons && idx.lessons[n] !== undefined ? idx.lessons[n] : Number(n) - 1;
    return { n: n, lessonIdx: lessonIdx, index: idx };
  }

  // Tìm mã thẻ: khớp đúng tên trong bài → khớp tên ở bài khác → khớp tiền tố dài nhất (vd "Accommodate / Accommodation")
  function findId(info, t) {
    var idx = info.index;
    if (!idx || !idx.terms || !t) return undefined;
    var exact = idx.terms[info.lessonIdx + "|" + t];
    if (exact) return exact;
    var best, bestLen = 0, sameLesson = false;
    for (var k in idx.terms) {
      var bar = k.indexOf("|");
      var li = Number(k.slice(0, bar));
      var a = k.slice(bar + 1);
      if (a.length < 4) continue;
      var hit = a === t || t.indexOf(a) === 0 || a.indexOf(t) === 0;
      if (!hit) continue;
      var same = li === info.lessonIdx;
      var len = Math.min(a.length, t.length);
      if ((same && !sameLesson) || (same === sameLesson && len > bestLen)) {
        best = idx.terms[k];
        bestLen = len;
        sameLesson = same;
      }
    }
    return best;
  }

  function paint(vocabEl) {
    var info = lessonInfo(vocabEl);
    var prog = readJSON(PROGRESS_KEY);
    var vocab = (prog && prog.vocab) || {};
    var now = Date.now();
    var c = { new: 0, weak: 0, due: 0, learning: 0, mastered: 0 };
    var known = 0;
    var cards = vocabEl.querySelectorAll(".vc");
    cards.forEach(function (card) {
      var h5 = card.querySelector(".vc-h h5");
      var id = findId(info, norm(h5 ? h5.textContent : ""));
      var badge = card.querySelector(".vx-st");
      if (!id) {
        if (badge) badge.remove();
        return;
      }
      known++;
      var s = statusOf(vocab[id], now);
      c[s]++;
      if (!badge) {
        badge = document.createElement("span");
        card.querySelector(".vc-h").appendChild(badge);
      }
      badge.className = "vx-st " + s;
      badge.textContent = LABEL[s];
      card.classList.toggle("vx-done", s === "mastered");
    });

    var bar = vocabEl.previousElementSibling;
    if (!bar || !bar.classList.contains("vx-bar")) return;
    var sum = bar.querySelector(".vx-sum");
    var review = c.weak + c.due;
    if (known === 0) {
      sum.innerHTML = "<span><b>" + cards.length + "</b> từ</span><span>Mở chuyên đề trong app để xem trạng thái ôn tập</span>";
    } else {
      sum.innerHTML =
        "<span><b>" + cards.length + "</b> từ</span>" +
        (c.weak ? "<span style='color:#be123c'>💪 <b>" + c.weak + "</b> hay quên</span>" : "") +
        "<span style='color:#c2410c'>🔥 <b>" + c.due + "</b> đến hạn</span>" +
        "<span>🆕 <b>" + c.new + "</b> mới</span>" +
        "<span style='color:#047857'>🌟 <b>" + c.mastered + "</b> vững</span>";
    }
    var go = bar.querySelector(".vx-btn.go");
    go.textContent = review > 0 ? "🔥 Ôn " + review + " từ đến hạn →" : c.new > 0 ? "Học " + c.new + " từ mới →" : "Ôn từ của bài này →";
    go.href = "/chuyen-de/" + slug + "?tab=vocab&lesson=" + info.lessonIdx;
  }

  function formatCardText(card) {
    var mean = card.querySelector(".mean");
    if (mean && !mean.dataset.vxFmt) {
      mean.dataset.vxFmt = "1";
      var raw = (mean.textContent || "").trim();
      var parts = raw.split(/\s*;\s+/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (parts.length > 1) {
        mean.textContent = "";
        var main = document.createElement("span");
        main.className = "vx-mean-main";
        main.textContent = parts[0];
        mean.appendChild(main);
        var ul = document.createElement("ul");
        ul.className = "vx-mean-list";
        for (var i = 1; i < parts.length; i++) {
          var li = document.createElement("li");
          li.textContent = "- " + parts[i];
          ul.appendChild(li);
        }
        mean.appendChild(ul);
      }
    }
    var ex = card.querySelector(".ex");
    if (ex && !ex.dataset.vxFmt) {
      ex.dataset.vxFmt = "1";
      var vi = ex.querySelector(".vi-t, span");
      if (vi) {
        var vRaw = (vi.textContent || "").trim();
        var vParts = vRaw.split(/\s*;\s+/).map(function (s) { return s.trim(); }).filter(Boolean);
        if (vParts.length > 1) {
          vi.textContent = "";
          vParts.forEach(function (vp, idx) {
            var line = document.createElement("div");
            line.textContent = idx === 0 ? vp : "- " + vp;
            vi.appendChild(line);
          });
        }
      }
    }
  }

  function enhance(vocabEl) {
    if (vocabEl.dataset.vx) return;
    vocabEl.dataset.vx = "1";

    vocabEl.querySelectorAll(".vc").forEach(formatCardText);

    var bar = document.createElement("div");
    bar.className = "vx-bar";
    bar.innerHTML =
      "<div class='vx-sum'></div><div class='vx-act'>" +
      "<a class='vx-btn go' target='_top'></a></div>";
    vocabEl.parentNode.insertBefore(bar, vocabEl);

    paint(vocabEl);
  }

  function scan() {
    document.querySelectorAll(".vocab").forEach(enhance);
  }
  function repaintAll() {
    document.querySelectorAll(".vocab[data-vx]").forEach(paint);
  }

  scan();
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  // Cập nhật nhãn khi app (trang cha hoặc tab khác) ghi tiến độ / bảng tra mới
  window.addEventListener("storage", function (e) {
    if (!e.key || e.key === PROGRESS_KEY || e.key === INDEX_KEY) repaintAll();
  });
  window.addEventListener("focus", repaintAll);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) repaintAll();
  });
})();
