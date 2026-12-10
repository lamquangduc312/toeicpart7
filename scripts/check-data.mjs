import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const TOPICS_DIR = path.join(ROOT, "src", "data", "topics");
const PUBLIC_LANDING_DIR = path.join(ROOT, "public", "landing");

const isStr = (x) => typeof x === "string";

/** Lightweight parser matching src/lib/topic-parser.ts to validate raw topic data. */
function parseTopicSummary(raw) {
  const raws = [];
  let cur = null;
  for (let i = 3; i < raw.length; i++) {
    const it = raw[i];
    if (isStr(it) && /^[=\-]{10,}$/.test(it)) continue;
    if (isStr(it) && /^BÀI THỰC HÀNH SỐ\s*\d+/.test(it)) {
      const t = it.replace(/^BÀI THỰC HÀNH SỐ\s*\d+\s*:?\s*/, "");
      cur = t ? [t] : [];
      raws.push(cur);
      continue;
    }
    if (isStr(it) && /^BÀI\s+\d+\s*:/.test(it)) {
      cur = [it.replace(/^BÀI\s+\d+\s*:\s*/, "")];
      raws.push(cur);
      continue;
    }
    if (isStr(it) && /^(BẢNG TỔNG HỢP|PHẦN TỔNG KẾT|PHAN TONG KET)/.test(it)) {
      cur = null;
      continue;
    }
    if (!cur) continue;
    cur.push(it);
  }

  let totalQuestions = 0;
  let totalAnswers = 0;
  const lessonIssues = [];

  raws.forEach((items, idx) => {
    const flat = items.slice(2);
    const start = flat.findIndex((x) => isStr(x) && /QUESTIONS/i.test(x) && /^\[/.test(x));
    const qs = [];
    if (start >= 0) {
      let q = null;
      for (const x of flat.slice(start + 1)) {
        if (!isStr(x)) break;
        if (/^\d\.\d\.?\s|^PHẦN|^\d\.\s+[A-ZĐ]{2}/.test(x)) break;
        const m = x.match(/^(?:Question\s*)?(\d{3})\.?(?:\s+(.*))?$/);
        if (m) {
          q = { no: m[1], stem: m[2] ?? "", options: [] };
          qs.push(q);
          continue;
        }
        const o = x.match(/^\(([A-D])\)\s*(.*)$/);
        if (o && q) {
          q.options.push({ k: o[1], t: o[2] });
          continue;
        }
        if (q && !q.options.length) q.stem += (q.stem ? " " : "") + x;
      }
    }
    const validQs = qs.filter((x) => x.options.length >= 2);

    // Count answers
    const ans = [];
    let prev = "";
    for (const s of flat) {
      if (!isStr(s)) continue;
      prev = s;
      if (/^PHẦN\s*\d|^\d\.\d\.?\s|^\d\.\s+[A-ZĐ]{2}/.test(s)) continue;
      let m = s.match(/^(\d{3})\.\s*\(([A-D])\)\s*(.*)$/);
      if (m) {
        ans.push({ no: m[1], k: m[2] });
        continue;
      }
      m = s.match(/^(?:Dap an dung|Đáp án đúng)\s*:\s*\(([A-D])\)\s*(.*)$/i);
      if (m) {
        const nm = prev.match(/^(\d{3})\.?\s+(.*)$/);
        const no = nm ? nm[1] : validQs[ans.length]?.no ?? String(ans.length + 1);
        ans.push({ no, k: m[1] });
      }
    }

    totalQuestions += validQs.length;
    totalAnswers += ans.length;
    if (validQs.length === 0) {
      lessonIssues.push(`Bài ${idx + 1}: không tìm thấy câu hỏi nào`);
    } else if (ans.length < validQs.length) {
      lessonIssues.push(`Bài ${idx + 1}: ${validQs.length} câu hỏi nhưng chỉ có ${ans.length} đáp án`);
    }
  });

  return { lessons: raws.length, questions: totalQuestions, answers: totalAnswers, lessonIssues };
}

function readTopicData(tsPath) {
  const content = fs.readFileSync(tsPath, "utf8");
  const match = content.match(/export default JSON\.parse\(\s*("(?:\\.|[^"\\])*")\s*\);?/s);
  if (!match) {
    throw new Error(`Không parse được JSON.parse(...) trong ${path.basename(tsPath)}`);
  }
  const jsonStr = JSON.parse(match[1]);
  return JSON.parse(jsonStr);
}

function main() {
  const indexContent = fs.readFileSync(path.join(TOPICS_DIR, "index.ts"), "utf8");

  // Extract slugs from loaders
  const loaderSlugs = [...indexContent.matchAll(/^\s*([a-z0-9_]+)\s*:\s*\(\)\s*=>\s*import\("\.\/([a-z0-9_]+)"\)/gm)].map(
    (m) => ({ key: m[1], file: m[2] })
  );

  // Extract TOPICS entries
  const topicMatches = [
    ...indexContent.matchAll(
      /slug:\s*"([^"]+)"[\s\S]*?stats:\s*\{\s*lessons:\s*(\d+)(?:,\s*questions:\s*(\d+))?/g
    ),
  ];

  const metaBySlug = new Map();
  let errors = 0;
  let warnings = 0;

  for (const m of topicMatches) {
    const slug = m[1];
    if (metaBySlug.has(slug)) {
      console.error(`❌ Trùng slug trong TOPICS: ${slug}`);
      errors++;
    }
    metaBySlug.set(slug, {
      lessons: Number(m[2]),
      questions: m[3] ? Number(m[3]) : undefined,
    });
  }

  for (const { key, file } of loaderSlugs) {
    if (key !== file) {
      console.error(`❌ Loader key "${key}" không khớp file "${file}"`);
      errors++;
    }
    if (!metaBySlug.has(key)) {
      console.error(`❌ Có loader "${key}" nhưng thiếu trong TOPICS`);
      errors++;
    }
  }

  const tsFiles = fs
    .readdirSync(TOPICS_DIR)
    .filter((f) => f.endsWith(".ts") && f !== "index.ts")
    .map((f) => f.replace(/\.ts$/, ""));

  const htmlFiles = fs.existsSync(PUBLIC_LANDING_DIR)
    ? fs
        .readdirSync(PUBLIC_LANDING_DIR)
        .filter((f) => f.endsWith(".html"))
        .map((f) => f.replace(/\.html$/, ""))
    : [];

  for (const f of tsFiles) {
    if (!metaBySlug.has(f)) {
      console.warn(`⚠️  File dư trong src/data/topics/: ${f}.ts (chưa đăng ký trong TOPICS)`);
      warnings++;
    }
  }
  for (const f of htmlFiles) {
    if (!metaBySlug.has(f)) {
      console.warn(`⚠️  File dư trong public/landing/: ${f}.html (chưa đăng ký trong TOPICS)`);
      warnings++;
    }
  }

  let sumLessons = 0;
  let sumQuestions = 0;

  for (const [slug, meta] of metaBySlug.entries()) {
    const tsPath = path.join(TOPICS_DIR, `${slug}.ts`);
    const htmlPath = path.join(PUBLIC_LANDING_DIR, `${slug}.html`);

    if (!loaderSlugs.some((l) => l.key === slug)) {
      console.error(`❌ Thiếu loader cho "${slug}" trong src/data/topics/index.ts`);
      errors++;
    }
    if (!fs.existsSync(tsPath)) {
      console.error(`❌ Thiếu file dữ liệu: src/data/topics/${slug}.ts`);
      errors++;
      continue;
    }
    if (!fs.existsSync(htmlPath)) {
      console.error(`❌ Thiếu landing page HTML: public/landing/${slug}.html`);
      errors++;
    }

    try {
      const data = readTopicData(tsPath);
      const parsed = parseTopicSummary(data.raw);
      sumLessons += parsed.lessons;
      sumQuestions += parsed.questions;

      if (parsed.lessons !== meta.lessons) {
        console.warn(`⚠️  [${slug}] TOPICS.lessons=${meta.lessons} nhưng thực tế parse được ${parsed.lessons} bài`);
        warnings++;
      }
      if (meta.questions !== undefined && parsed.questions !== meta.questions) {
        console.warn(`⚠️  [${slug}] TOPICS.questions=${meta.questions} nhưng thực tế parse được ${parsed.questions} câu`);
        warnings++;
      }
      if (parsed.lessonIssues.length > 0) {
        console.warn(`⚠️  [${slug}] ${parsed.lessonIssues.join("; ")}`);
        warnings++;
      }
    } catch (err) {
      console.error(`❌ [${slug}] Lỗi đọc dữ liệu:`, err.message);
      errors++;
    }
  }

  const vocabReport = checkVocabGroups();
  errors += vocabReport.errors;
  warnings += vocabReport.warnings;

  console.log(
    `\n📊 Tổng kết: ${metaBySlug.size} chuyên đề · ${sumLessons} bài · ${sumQuestions} câu hỏi ETS | ${vocabReport.groups} nhóm từ · ${vocabReport.terms} từ vựng`
  );
  if (errors === 0 && warnings === 0) {
    console.log("✅ Dữ liệu hoàn toàn hợp lệ, không có lỗi hay cảnh báo!");
  } else {
    console.log(`Kết quả: ${errors} lỗi, ${warnings} cảnh báo.`);
  }
  process.exit(errors > 0 ? 1 : 0);
}

function checkVocabGroups() {
  const vocabPath = path.join(ROOT, "src", "data", "vocab-groups.ts");
  if (!fs.existsSync(vocabPath)) return { groups: 0, terms: 0, errors: 0, warnings: 0 };

  const content = fs.readFileSync(vocabPath, "utf8");
  let errors = 0;
  let warnings = 0;

  const groupMatches = [...content.matchAll(/id:\s*"([^"]+)",\s*\r?\n\s*title:\s*"([^"]+)"/g)];
  const groupIds = new Set();
  for (const m of groupMatches) {
    if (groupIds.has(m[1])) {
      console.error(`❌ Trùng ID nhóm từ vựng: ${m[1]}`);
      errors++;
    }
    groupIds.add(m[1]);
  }

  const itemMatches = [
    ...content.matchAll(
      /\{\s*id:\s*"([^"]+)",\s*term:\s*"([^"]*)",\s*ipa:\s*"([^"]*)",\s*pos:\s*"([^"]*)",\s*meaning:\s*"([^"]*)",\s*collocations:\s*"([^"]*)"\s*\}/g
    ),
  ];

  const entryIds = new Set();
  const termToGroups = new Map();
  let currentGroup = "";
  const lines = content.split(/\r?\n/);

  for (const line of lines) {
    const gm = line.match(/title:\s*"([^"]+)"/);
    if (gm) currentGroup = gm[1];
    const im = line.match(/\{\s*id:\s*"([^"]+)",\s*term:\s*"([^"]*)"/);
    if (im) {
      const termNorm = im[2].split("/")[0].trim().toLowerCase();
      if (!termToGroups.has(termNorm)) termToGroups.set(termNorm, []);
      termToGroups.get(termNorm).push(currentGroup);
    }
  }

  for (const m of itemMatches) {
    const [, id, term, ipa, pos, meaning, collocations] = m;
    if (entryIds.has(id)) {
      console.error(`❌ Trùng ID từ vựng: ${id}`);
      errors++;
    }
    entryIds.add(id);
    if (!term || !ipa || !pos || !meaning || !collocations) {
      console.warn(`⚠️  Thiếu trường ở từ [${id}] (${term})`);
      warnings++;
    }
  }

  for (const [term, groups] of termToGroups.entries()) {
    if (groups.length > 1) {
      console.warn(`⚠️  Từ "${term}" xuất hiện ở ${groups.length} nhóm: ${groups.join(" | ")}`);
      warnings++;
    }
  }

  return { groups: groupMatches.length, terms: itemMatches.length, errors, warnings };
}

main();
