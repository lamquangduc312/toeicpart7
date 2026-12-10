// Chèn script nâng cấp Phần 5 (vocab-enhance.js) vào các Landing Page trong public/landing.
// Chạy lại an toàn: file đã có thẻ script sẽ được bỏ qua.
//   node scripts/patch-landing.mjs            → vá tất cả
//   node scripts/patch-landing.mjs <slug>     → vá 1 chuyên đề
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LANDING_DIR = path.join(__dirname, "..", "public", "landing");
export const ENHANCE_TAG = '<script src="vocab-enhance.js" defer></script>';

/** Trả về HTML đã chèn thẻ script (hoặc nguyên bản nếu đã có). */
export function injectEnhance(html) {
  if (html.includes("vocab-enhance.js")) return html;
  const i = html.toLowerCase().lastIndexOf("</body>");
  if (i < 0) return html + "\n" + ENHANCE_TAG + "\n";
  return html.slice(0, i) + ENHANCE_TAG + "\n" + html.slice(i);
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
  console.log(`✅ Đã chèn vocab-enhance.js vào ${changed}/${files.length} landing page.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
