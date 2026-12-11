// Chèn các script nâng cấp vào các Landing Page trong public/landing:
//   vocab-enhance.js   → Phần 5 (Từ vựng)
//   reading-enhance.js → Phần 1 (Phòng đọc toàn màn hình, cỡ chữ, bản dịch cạnh câu hỏi gốc)
// Chạy lại an toàn: file đã có thẻ script sẽ được bỏ qua.
//   node scripts/patch-landing.mjs            → vá tất cả
//   node scripts/patch-landing.mjs <slug>     → vá 1 chuyên đề
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LANDING_DIR = path.join(__dirname, "..", "public", "landing");
export const ENHANCE_SCRIPTS = ["vocab-enhance.js", "reading-enhance.js"];

/** Trả về HTML đã chèn các thẻ script còn thiếu (hoặc nguyên bản nếu đã đủ). */
export function injectEnhance(html) {
  for (const src of ENHANCE_SCRIPTS) {
    if (html.includes(src)) continue;
    const tag = `<script src="${src}" defer></script>`;
    const i = html.toLowerCase().lastIndexOf("</body>");
    html = i < 0 ? html + "\n" + tag + "\n" : html.slice(0, i) + tag + "\n" + html.slice(i);
  }
  return html;
}

function main() {
  const only = process.argv[2];
  const files = fs
    .readdirSync(LANDING_DIR)
    .filter((f) => f.endsWith(".html") && (!only || f === `${only}.html`));
  let changed = 0;
  for (const f of files) {
    const p = path.join(LANDING_DIR, f);
    const html = fs.readFileSync(p, "utf8");
    const out = injectEnhance(html);
    if (out !== html) {
      fs.writeFileSync(p, out, "utf8");
      changed++;
    }
  }
  console.log(`✅ Đã chèn script nâng cấp vào ${changed}/${files.length} landing page.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
