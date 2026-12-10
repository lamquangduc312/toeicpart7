import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { injectEnhance } from "./patch-landing.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const TOPICS_DIR = path.join(ROOT, "src", "data", "topics");
const PUBLIC_LANDING_DIR = path.join(ROOT, "public", "landing");

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : "true";
      args[key] = val;
    }
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv);
  if (!args.html || !args.slug) {
    console.log("Cách dùng:");
    console.log("  node scripts/import-topic.mjs --html <đường-dẫn-file.html> --slug <ten_chuyen_de>");
    console.log("\nVí dụ:");
    console.log('  node scripts/import-topic.mjs --html "E:\\TOEIC_Moi_LandingPage.html" --slug sanxuat_qa');
    process.exit(1);
  }

  const slug = args.slug.trim().toLowerCase();
  if (!/^[a-z0-9_]+$/.test(slug)) {
    console.error("❌ Slug chỉ được chứa chữ thường, số và dấu gạch dưới (_).");
    process.exit(1);
  }

  const htmlSrc = path.resolve(args.html);
  if (!fs.existsSync(htmlSrc)) {
    console.error(`❌ Không tìm thấy file: ${htmlSrc}`);
    process.exit(1);
  }

  const html = fs.readFileSync(htmlSrc, "utf8");
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const srcMatch = html.match(/<script[^>]*id=["']src["'][^>]*>([\s\S]*?)<\/script>/i);
  const labelsMatch = html.match(/<script[^>]*id=["']labels["'][^>]*>([\s\S]*?)<\/script>/i);

  if (!srcMatch) {
    console.error('❌ Không tìm thấy thẻ <script id="src"> chứa dữ liệu JSON trong file HTML.');
    process.exit(1);
  }

  const title = titleMatch ? titleMatch[1].trim() : slug;
  const raw = JSON.parse(srcMatch[1]);
  const labels = labelsMatch ? JSON.parse(labelsMatch[1]) : [];

  fs.mkdirSync(PUBLIC_LANDING_DIR, { recursive: true });
  const destHtml = path.join(PUBLIC_LANDING_DIR, `${slug}.html`);
  // Chép HTML và chèn script nâng cấp Phần 5 (thu gọn từ vựng + nhãn trạng thái ôn tập)
  fs.writeFileSync(destHtml, injectEnhance(html), "utf8");

  const payload = { title, labels, raw };
  const destTs = path.join(TOPICS_DIR, `${slug}.ts`);
  const tsContent =
    `// AUTO-GENERATED from ${path.basename(htmlSrc)} via scripts/import-topic.mjs. Do not edit by hand.\n` +
    `import type { TopicData } from "./index";\n\n` +
    `export default JSON.parse(\n` +
    `  ${JSON.stringify(JSON.stringify(payload))}\n` +
    `) as TopicData;\n`;
  fs.writeFileSync(destTs, tsContent, "utf8");

  console.log(`✅ Đã copy HTML -> public/landing/${slug}.html`);
  console.log(`✅ Đã tạo dữ liệu -> src/data/topics/${slug}.ts (${labels.length} bài)`);
  console.log("\n👉 Bước cuối: thêm 2 đoạn sau vào src/data/topics/index.ts (nếu là chuyên đề mới):");
  console.log(`1) Trong loaders:\n  ${slug}: () => import("./${slug}"),`);
  console.log(`2) Trong TOPICS:\n  {\n    slug: "${slug}",\n    name: "${title}",\n    title: "${title}",\n    enSub: "...",\n    desc: "...",\n    stats: { lessons: ${labels.length || 9}, questions: ${(labels.length || 9) * 5}, pairs: 50, pairsLabel: "thuật ngữ vàng" },\n    landingUrl: "/landing/${slug}.html",\n  },`);
  console.log("\nSau đó chạy: npm.cmd run check");
}

main();
