import { Paperclip, User, Users } from "lucide-react";
import type { ReactNode } from "react";

export interface ClueMark {
  text: string;
  label: string;
}

const EMAIL_HEADER_RE = /^(To|From|Date|Sent|Subject|Re|Cc|Bcc|Attachments?|Đến|Từ|Ngày|Ngày gửi|Gửi|Chủ đề|Đính kèm|Tệp đính kèm|Bản sao):\s*(.*)$/i;
const CHAT_LINE_RE = /^([^:()[\]]+?)\s+([(\[]\d{1,2}:\d{2}(?:\s*(?:A\.?M\.?|P\.?M\.?|sáng|chiều|trưa|tối|SA|CH))?[)\]]|\d{1,2}:\d{2}(?:\s*(?:A\.?M\.?|P\.?M\.?|sáng|chiều|trưa|tối|SA|CH))?)\s*(?::\s*|\s+)(.+)$/i;
const PAIR_ROW_RE = /^(.+?)\s+—\s+(.+)$/;
const WEB_URL_RE = /^(?:https?:\/\/|www\.)\S+$/i;
const WEB_URL_WITH_TITLE_RE = /^((?:https?:\/\/|www\.)\S+)\s+—\s+(.+)$/i;

export function isCenteredPassageHeading(p: string, idx: number): boolean {
  const trimmed = p.trim();
  if (!trimmed || trimmed.length > 60) return false;
  if (/^(To|From|Date|Subject|Attachment):/i.test(trimmed)) return false;
  if (idx !== 0) return false;
  return /[A-Z]/.test(trimmed) && !/[a-z]/.test(trimmed);
}

function isBoldSubheading(p: string): boolean {
  const trimmed = p.trim();
  if (!trimmed || trimmed.length > 60) return false;
  return /[A-Z]/.test(trimmed) && !/[a-z]/.test(trimmed);
}

/** Dòng ngăn cách các văn bản trong cụm 2–3 văn bản: "────────" (ET24 T01–03, ET26 T02) hoặc "---" (các đề còn lại). */
export const SEGMENT_SEPARATOR = /^(?:─+|-{3,})$/;

export function splitPassageSegments(paragraphs: string[]): string[][] {
  const segments: string[][] = [];
  let cur: string[] = [];
  for (const p of paragraphs) {
    if (SEGMENT_SEPARATOR.test(p.trim())) {
      if (cur.length > 0) {
        segments.push(cur);
        cur = [];
      }
    } else {
      cur.push(p);
    }
  }
  if (cur.length > 0) segments.push(cur);
  return segments;
}

function parseEmailSegment(lines: string[]): {
  headers: { label: string; value: string; isAttachment: boolean }[];
  body: string[];
} | null {
  const headers: { label: string; value: string; isAttachment: boolean }[] = [];
  let idx = 0;
  // Skip optional "*E-mail*" or "E-Mail Message" banner line before headers
  if (lines.length > 1 && /^\*?e-?mail(?:\s+message)?\*?$/i.test(lines[0]!.trim())) {
    idx = 1;
  }
  if (idx < lines.length && lines[idx]!.includes("|") && EMAIL_HEADER_RE.test(lines[idx]!.split("|")[0]!.trim())) {
    const parts = lines[idx]!.split("|").map((s) => s.trim());
    if (parts.every((part) => EMAIL_HEADER_RE.test(part))) {
      for (const part of parts) {
        const m = part.match(EMAIL_HEADER_RE)!;
        const key = m[1]!;
        headers.push({
          label: `${key}:`,
          value: m[2] ?? "",
          isAttachment: /^(attachments?|đính kèm|tệp đính kèm)$/i.test(key),
        });
      }
      if (headers.length >= 2) return { headers, body: lines.slice(idx + 1) };
      headers.length = 0;
    }
  }
  while (idx < lines.length) {
    const m = lines[idx]!.trim().match(EMAIL_HEADER_RE);
    if (!m) break;
    const key = m[1]!;
    headers.push({
      label: `${key}:`,
      value: m[2] ?? "",
      isAttachment: /^(attachments?|đính kèm|tệp đính kèm)$/i.test(key),
    });
    idx++;
  }
  if (headers.length < 2) return null;
  return { headers, body: lines.slice(idx) };
}

const CHAT_HEADER_ONLY_RE = /^([^:()[\]]+?)\s+([(\[]?\d{1,2}:\d{2}(?:\s*(?:A\.?M\.?|P\.?M\.?|sáng|chiều|trưa|tối|SA|CH))?[)\]]?)$/i;

function parseChatSegment(lines: string[]): { sender?: string; time?: string; text: string }[] | null {
  if (lines.length < 2) return null;

  // Support 2-line format: "Sender (10:22 A.M.)" followed by message text on next line
  const twoLineItems: { sender?: string; time?: string; text: string }[] = [];
  let twoLineHeaders = 0;
  let k = 0;
  while (k < lines.length) {
    const hm = lines[k]!.trim().match(CHAT_HEADER_ONLY_RE);
    if (hm && k + 1 < lines.length) {
      twoLineHeaders++;
      twoLineItems.push({ sender: hm[1]!.trim(), time: hm[2]!.trim(), text: lines[k + 1]! });
      k += 2;
    } else {
      twoLineItems.push({ text: lines[k]! });
      k++;
    }
  }
  if (twoLineHeaders >= 2 && twoLineHeaders * 2 >= Math.ceil(lines.length * 0.7)) {
    return twoLineItems;
  }

  const parsed = lines.map((line) => {
    const m = line.trim().match(CHAT_LINE_RE);
    if (!m) return { text: line };
    return { sender: m[1]!.trim(), time: m[2]!.trim(), text: m[3]!.trim() };
  });
  const matchedCount = parsed.filter((x) => x.sender).length;
  if (matchedCount < 2 || matchedCount < Math.ceil(lines.length * 0.7)) return null;
  return parsed;
}

function renderScheduleCell(raw: string, revealedClues: ClueMark[]): ReactNode {
  const hasUnderline = /\(underlined\)/i.test(raw);
  const clean = raw.replace(/\s*\(underlined\)/gi, "").trim();
  const content = highlightClues(clean, revealedClues);
  return hasUnderline ? <span className="underline decoration-1 underline-offset-4">{content}</span> : content;
}

function renderDocumentBody(
  lines: string[],
  revealedClues: ClueMark[],
  isVi = false,
  options?: { centerFirstTitle?: boolean },
): ReactNode {
  const blocks: ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const cur = lines[i]!;
    // Multi-column pipe table (e.g. "Venue | City | Date | Time" with 2+ consecutive rows of equal column count)
    if (cur.includes("|") && !/^—\s*\[\d+\]\s*—$/.test(cur.trim())) {
      const firstCols = cur.split("|").map((s) => s.trim());
      if (firstCols.length >= 2) {
        const pipeRows: string[][] = [firstCols];
        let j = i + 1;
        while (j < lines.length && lines[j]!.includes("|")) {
          const cols = lines[j]!.split("|").map((s) => s.trim());
          if (cols.length !== firstCols.length) break;
          pipeRows.push(cols);
          j++;
        }
        if (pipeRows.length >= 2) {
          blocks.push(
            <div key={`ptbl-${i}`} className="my-2 overflow-x-auto">
              <table className="w-full border-collapse border border-slate-500 text-sm">
                <thead>
                  <tr className="bg-slate-50">
                    {pipeRows[0]!.map((col, cIdx) => (
                      <th key={cIdx} className="border border-slate-500 px-2.5 py-1.5 text-left font-bold text-slate-950">
                        {renderScheduleCell(col, revealedClues)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pipeRows.slice(1).map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="border border-slate-500 px-2.5 py-1.5 align-top text-slate-900">
                          {renderScheduleCell(cell, revealedClues)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>,
          );
          i = j;
          continue;
        }
      }
    }

    const isPairTableCandidate = (line: string) => {
      const t = line.trim();
      if (!t || /\[\d+\]/.test(t)) return null;
      const m = t.match(PAIR_ROW_RE);
      if (!m) return null;
      const left = m[1]!.trim();
      const right = m[2]!.trim();
      if (left.length > 75 && !right.includes("/")) return null;
      return { left, right, raw: t };
    };

    if (isPairTableCandidate(cur)) {
      const rows: { left: string; right: string; raw: string }[] = [];
      while (i < lines.length) {
        const parsed = isPairTableCandidate(lines[i]!);
        if (!parsed) break;
        rows.push(parsed);
        i++;
      }
      if (rows.length >= 2) {
        // Multi-column slash table (e.g. "Flavour — Taste / Texture / Sweetness / Colour")
        const isSlashTable =
          rows[0]!.right.includes("/") &&
          rows.every((r) => r.right.split("/").length === rows[0]!.right.split("/").length);
        if (isSlashTable) {
          const headerCols = rows[0]!.right.split("/").map((s) => s.trim());
          blocks.push(
            <div key={`tbl-${i}`} className="my-2 overflow-x-auto">
              <table className="w-full border-collapse border border-slate-500 text-sm">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="border border-slate-500 px-2.5 py-1.5 text-left font-bold text-slate-950">
                      {renderScheduleCell(rows[0]!.left, revealedClues)}
                    </th>
                    {headerCols.map((col, cIdx) => (
                      <th key={cIdx} className="border border-slate-500 px-2.5 py-1.5 text-center font-bold text-slate-950">
                        {renderScheduleCell(col, revealedClues)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(1).map((r, rIdx) => {
                    const vals = r.right.split("/").map((s) => s.trim());
                    return (
                      <tr key={rIdx}>
                        <td className="border border-slate-500 px-2.5 py-1 text-left text-slate-900">
                          {renderScheduleCell(r.left, revealedClues)}
                        </td>
                        {vals.map((v, vIdx) => (
                          <td key={vIdx} className="border border-slate-500 px-2.5 py-1 text-center tabular-nums text-slate-900">
                            {renderScheduleCell(v, revealedClues)}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>,
          );
          continue;
        }

        const firstIsHeader = !/\d/.test(rows[0]!.left) && !/\d/.test(rows[0]!.right);
        const isCurrencyTable =
          !firstIsHeader && rows.some((r) => /(?:S?\$|SGD|USD|EUR|VND)\s*[\d,.]+|[\d,.]+\s*(?:SGD|USD|đ)/i.test(r.right));

        if (isCurrencyTable) {
          blocks.push(
            <div key={`tbl-${i}`} className="my-2 w-full max-w-sm space-y-1 text-[15px]">
              {rows.map((r, rIdx) => {
                const isTotal = /^(total|tổng)/i.test(r.left);
                return (
                  <div
                    key={rIdx}
                    className={`flex items-baseline justify-between gap-6 ${
                      isTotal ? "border-t border-slate-500 pt-1 text-slate-950" : "text-slate-900"
                    }`}
                  >
                    <span>{renderScheduleCell(r.left, revealedClues)}</span>
                    <span className="text-right tabular-nums">{renderScheduleCell(r.right, revealedClues)}</span>
                  </div>
                );
              })}
            </div>,
          );
          continue;
        }

        blocks.push(
          <div
            key={`tbl-${i}`}
            className="mx-auto my-2 grid w-fit grid-cols-[auto_auto_auto] items-center gap-x-5 gap-y-1 text-[15px]"
          >
            {rows.map((r, rIdx) => {
              const isHdr = firstIsHeader && rIdx === 0;
              return (
                <div key={rIdx} className="contents">
                  <div className={isHdr ? "font-bold text-slate-900" : "text-center text-slate-900"}>
                    {renderScheduleCell(r.left, revealedClues)}
                  </div>
                  <div className="text-center text-slate-600">{isHdr ? "" : "—"}</div>
                  <div className={isHdr ? "font-bold text-slate-900" : "text-center text-slate-900"}>
                    {renderScheduleCell(r.right, revealedClues)}
                  </div>
                </div>
              );
            })}
          </div>,
        );
        continue;
      }
      blocks.push(
        <p
          key={`p-${i - 1}`}
          className={isCenteredPassageHeading(cur, i - 1) ? "text-center font-semibold tracking-wide" : undefined}
        >
          {highlightClues(cur, revealedClues)}
        </p>,
      );
      continue;
    }

    const trimmedCur = cur.trim();

    // Group consecutive email header lines (e.g. Part 6 emails: To/From/Date/Subject/Attachment) tightly
    if (EMAIL_HEADER_RE.test(trimmedCur)) {
      const hdrLines: string[] = [];
      while (i < lines.length && EMAIL_HEADER_RE.test(lines[i]!.trim())) {
        hdrLines.push(lines[i]!.trim());
        i++;
      }
      blocks.push(
        <div key={`ehdr-${i}`} className="space-y-0.5">
          {hdrLines.map((h, hIdx) => (
            <p key={hIdx}>{renderPassageText(h, revealedClues, isVi)}</p>
          ))}
        </div>,
      );
      continue;
    }

    // Pipe-separated Key: Value metadata line (e.g. "Date: 24 January | Company: Karabel Industries | Participant number: 54")
    if (trimmedCur.includes("|") && !EMAIL_HEADER_RE.test(trimmedCur.split("|")[0]!.trim())) {
      const pipeParts = trimmedCur.split("|").map((s) => s.trim());
      if (pipeParts.length >= 2 && pipeParts.every((p) => /^[^:]{2,40}:\s+\S/.test(p) || /^[☐☑]/.test(p))) {
        blocks.push(
          <div key={`p-${i}`} className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-900">
            {pipeParts.map((part, pIdx) => {
              const kv = part.match(/^([^:]{2,40}:)\s*(.+)$/);
              if (!kv) return <span key={pIdx}>{renderPassageText(part, revealedClues, isVi)}</span>;
              return (
                <span key={pIdx}>
                  <strong className="font-bold text-slate-950">{kv[1]}</strong>{" "}
                  <span className="border-b border-slate-400 pb-0.5">{renderPassageText(kv[2]!, revealedClues, isVi)}</span>
                </span>
              );
            })}
          </div>,
        );
        i++;
        continue;
      }
    }

    // Group consecutive Key: Value lines (3+ lines, e.g. receipt summary Name/Date/Code/Tour/Qty/Total/Payment)
    if (/^[^•:]{2,35}:\s+\S/.test(trimmedCur) && !/^https?:/i.test(trimmedCur) && !EMAIL_HEADER_RE.test(trimmedCur)) {
      const kvRows: { key: string; val: string }[] = [];
      let j = i;
      while (j < lines.length) {
        const t = lines[j]!.trim();
        const m = t.match(/^([^•:]{2,35}:)\s+(.+)$/);
        if (!m || /^https?:/i.test(m[1]!) || EMAIL_HEADER_RE.test(t)) break;
        kvRows.push({ key: m[1]!, val: m[2]! });
        j++;
      }
      if (kvRows.length >= 3) {
        blocks.push(
          <div key={`kv-${i}`} className="mx-auto my-2 grid w-fit grid-cols-[auto_auto] gap-x-6 gap-y-0.5 text-[15px]">
            {kvRows.map((row, rIdx) => (
              <div key={rIdx} className="contents">
                <span className="font-bold text-slate-950">{renderPassageText(row.key, revealedClues, isVi)}</span>
                <span className="text-slate-900">{renderPassageText(row.val, revealedClues, isVi)}</span>
              </div>
            ))}
          </div>,
        );
        i = j;
        continue;
      }
    }

    const bulletColon = trimmedCur.match(/^((?:•\s*)?[^:]{3,65}:)\s+(.+)$/);
    const isStandaloneHeadingColon =
      /^[^•:]{3,70}:$/.test(trimmedCur) && !EMAIL_HEADER_RE.test(trimmedCur) && !/^https?:/i.test(trimmedCur);
    const prevAllShortTitles = lines
      .slice(0, i)
      .every((l) => l.trim().length <= 80 && !/[.,;]$/.test(l.trim()) && !EMAIL_HEADER_RE.test(l.trim()));
    const isTitleLine =
      i <= 2 &&
      prevAllShortTitles &&
      trimmedCur.length <= 80 &&
      !/[.,;]$/.test(trimmedCur) &&
      !EMAIL_HEADER_RE.test(trimmedCur);
    const isMidSubheading =
      i > 0 &&
      i < lines.length - 1 &&
      trimmedCur.length <= 45 &&
      !/[.,;!?:"“”—]$/.test(trimmedCur) &&
      !EMAIL_HEADER_RE.test(trimmedCur) &&
      !/^(Sincerely|Best|Best regards|Kind regards|Regards|Trân trọng|Thân mến|Enclosure)/i.test(trimmedCur);

    if (bulletColon && !/^https?:/i.test(bulletColon[1]!) && !EMAIL_HEADER_RE.test(trimmedCur)) {
      blocks.push(
        <p key={`p-${i}`} className={`whitespace-pre-line ${trimmedCur.startsWith("•") ? "pl-2" : ""}`}>
          <strong className="font-bold text-slate-950">{renderPassageText(bulletColon[1]!, revealedClues, isVi)}</strong>{" "}
          {renderPassageText(bulletColon[2]!, revealedClues, isVi)}
        </p>,
      );
      i++;
      continue;
    }

    blocks.push(
      <p
        key={`p-${i}`}
        className={`whitespace-pre-line ${
          isCenteredPassageHeading(cur, i)
            ? "text-center font-semibold tracking-wide"
            : isTitleLine && options?.centerFirstTitle
            ? "text-center font-bold text-slate-950"
            : isBoldSubheading(cur) || isStandaloneHeadingColon || isMidSubheading
            ? "font-bold tracking-wide text-slate-950"
            : isTitleLine
            ? "font-bold text-slate-950"
            : ""
        }`.trim()}
      >
        {renderPassageText(cur, revealedClues, isVi)}
      </p>,
    );
    i++;
  }
  return blocks;
}

/** Hiển thị một văn bản (E-mail, Chat, Phone, Web, Invoice, Ticket, Forum, Article, Notice...) theo khung đề thi TOEIC. */
/** Tên ngắn của loại văn bản (cho thanh chuyển văn bản trên điện thoại). */
export function documentKind(lines: string[]): string {
  const first = (lines[0] ?? "").trim();
  const head = lines.slice(0, 6).join("\n");
  if (/e-?mail/i.test(first) || /^To:/m.test(head)) return "E-mail";
  if (/^(?:MEMO|BẢN GHI NHỚ)/i.test(first)) return "Memo";
  if (/^https?:\/\/|^www\./i.test(first)) return "Trang web";
  if (/\(\d{1,2}:\d{2}|\[\d{1,2}:\d{2}/.test(head)) return "Tin nhắn";
  if (/invoice|receipt|order number|hóa đơn/i.test(lines.slice(0, 12).join("\n"))) return "Hóa đơn";
  if (lines.some((l) => l.includes(" | "))) return "Bảng";
  if (/notice|announcement|thông báo/i.test(head)) return "Thông báo";
  if (/article|review|đánh giá/i.test(head)) return "Bài viết";
  return "Văn bản";
}

export function PassageDocumentSegment({
  lines,
  header = "",
  passageType = "single",
  revealedClues = [],
  isVi = false,
}: {
  lines: string[];
  header?: string;
  passageType?: "part6" | "single" | "double" | "triple";
  revealedClues?: ClueMark[];
  isVi?: boolean;
}) {
  if (passageType === "part6") {
    return (
      <div className="space-y-3 border border-slate-400 bg-white p-5 text-[15px] leading-relaxed text-slate-900 shadow-xs">
        {renderDocumentBody(lines, revealedClues, isVi)}
      </div>
    );
  }

  // MEMO frame (solid black "MEMO" badge + clean 2-column headers + body)
  if (
    lines.length >= 3 &&
    /^(?:MEMO|МЕМ[OО]|THÔNG BÁO NỘI BỘ|BẢN GHI NHỚ)$/i.test(lines[0]!.trim())
  ) {
    const memoParsed = parseEmailSegment(lines.slice(1));
    if (memoParsed) {
      return (
        <div className="space-y-4 border border-slate-500 bg-white p-5 text-[15px] leading-relaxed text-slate-900 shadow-xs">
          <div>
            <span className="inline-block bg-slate-950 px-3 py-0.5 font-display text-lg font-extrabold tracking-wider text-white">
              {lines[0]!.trim().replace(/[М]/g, "M").replace(/[Е]/g, "E").replace(/[О]/g, "O")}
            </span>
          </div>
          <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-0.5 text-[15px]">
            {memoParsed.headers.map((h, i) => (
              <div key={i} className="contents">
                <span className="font-medium text-slate-800">{h.label}</span>
                <span className="min-w-0 break-words text-slate-900">{highlightClues(h.value, revealedClues)}</span>
              </div>
            ))}
          </div>
          <div className="space-y-3">{renderDocumentBody(memoParsed.body, revealedClues, isVi)}</div>
        </div>
      );
    }
  }

  const email = parseEmailSegment(lines);
  if (email) {
    return (
      <div className="overflow-hidden border border-slate-400 bg-slate-200/80 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-400 bg-slate-300/75 px-2.5 py-1 text-xs font-bold text-slate-900">
          <span className="inline-block h-3 w-3 border border-slate-500 bg-slate-200" aria-hidden="true" />
          <span className="tracking-wide">*E-mail*</span>
          <span className="inline-block h-3 w-3 border border-slate-500 bg-slate-200" aria-hidden="true" />
        </div>

        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 px-3 py-2.5 text-sm">
          {email.headers.map((h, i) => (
            <div key={i} className="contents">
              <span className="font-medium text-slate-800">{h.label}</span>
              <div className="flex min-w-0 items-center gap-1.5 border border-slate-400 bg-white px-2.5 py-0.5 text-slate-900">
                {h.isAttachment ? <Paperclip className="h-3.5 w-3.5 shrink-0 text-slate-500" /> : null}
                <span className="min-w-0 break-words">{highlightClues(h.value, revealedClues)}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="mx-2.5 mb-2.5 space-y-3 border border-slate-400 bg-white p-4 text-[15px] leading-relaxed text-slate-900">
          {renderDocumentBody(email.body, revealedClues, isVi)}
        </div>
      </div>
    );
  }

  const chat = parseChatSegment(lines);
  if (chat) {
    const isOnlineChat =
      /online\s+chat|chat\s+discussion/i.test(header) ||
      chat.some((m) => m.time && (/^\[/.test(m.time) || !/^[(\[]/.test(m.time)));

    if (isOnlineChat) {
      return (
        <div className="overflow-hidden border border-slate-500 bg-white shadow-xs">
          <div className="flex items-center justify-end gap-0 border-b border-slate-500 bg-white px-4 py-2" aria-hidden="true">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-white">
              <User className="h-3.5 w-3.5" />
            </span>
            <span className="h-0.5 w-3 bg-slate-900" />
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-white">
              <Users className="h-3.5 w-3.5" />
            </span>
            <span className="h-0.5 w-3 bg-slate-900" />
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-900 bg-white text-slate-900">
              <Users className="h-3.5 w-3.5" />
            </span>
          </div>

          <div className="grid grid-cols-[1fr_14px]">
            <div className="space-y-3 p-4 text-[15px] leading-relaxed text-slate-900">
              {chat.map((msg, idx) => (
                <div key={idx}>
                  {msg.sender ? (
                    <div className="font-bold text-slate-900">
                      {msg.sender} {msg.time}
                    </div>
                  ) : null}
                  <div>{highlightClues(msg.text, revealedClues)}</div>
                </div>
              ))}
            </div>
            <div className="flex flex-col justify-between border-l border-slate-500 bg-slate-50" aria-hidden="true">
              <span className="h-3.5 border-b border-slate-400" />
              <span className="h-3.5 border-t border-slate-400" />
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-md rounded-[2rem] border-[3px] border-slate-800 bg-white px-3.5 py-3 shadow-sm">
        <div className="mb-2.5 flex flex-col items-center gap-1.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-slate-800" />
          <span className="h-1.5 w-12 rounded-full bg-slate-800" />
        </div>

        <div className="space-y-2 rounded-sm border-2 border-slate-700 bg-slate-200/75 p-2.5 text-[14.5px] leading-relaxed text-slate-900">
          {chat.map((msg, idx) => (
            <div key={idx} className="rounded-2xl border border-slate-400 bg-white px-3.5 py-2 shadow-2xs">
              {msg.sender ? (
                <div className="font-bold text-slate-900">
                  {msg.sender} {msg.time}
                </div>
              ) : null}
              <div>{highlightClues(msg.text, revealedClues)}</div>
            </div>
          ))}
        </div>

        <div className="mt-2.5 flex justify-center" aria-hidden="true">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-800">
            <span className="h-3 w-3 rounded-[2px] border border-white" />
          </div>
        </div>
      </div>
    );
  }

  // Single text message (e.g. "From Rambling River Festival, Sep 8, 9:14 A.M.")
  if (
    /\btext\s+message\b/i.test(header) &&
    !/\bchain\b/i.test(header) &&
    lines.length >= 2 &&
    /^(From|Từ)\s+.+\d{1,2}:\d{2}/i.test(lines[0]!.trim())
  ) {
    return (
      <div className="mx-auto max-w-lg rounded-[2rem] border-[3px] border-slate-800 bg-white px-4 py-3 shadow-sm">
        <div className="space-y-3 border-2 border-slate-700 bg-white p-4 text-[15px] leading-relaxed text-slate-900">
          <p className="border-b border-slate-400 pb-2 text-sm text-slate-700">
            {renderPassageText(lines[0]!, revealedClues, isVi)}
          </p>
          {renderDocumentBody(lines.slice(1), revealedClues, isVi)}
        </div>
      </div>
    );
  }

  // Web page browser frame (starts with URL, or "URL — Page Title")
  const urlWithTitle = lines.length >= 2 ? lines[0]!.trim().match(WEB_URL_WITH_TITLE_RE) : null;
  if (lines.length >= 2 && (WEB_URL_RE.test(lines[0]!.trim()) || urlWithTitle)) {
    const url = urlWithTitle ? urlWithTitle[1]! : lines[0]!.trim();
    const pageTitle = urlWithTitle ? urlWithTitle[2]!.trim() : null;
    let bodyStart = 1;

    // Detect browser navigation tabs on line 1 (e.g. "Basics | Photos | Resources | News")
    let navTabs: string[] | null = null;
    if (lines.length >= 3 && lines[1]!.includes("|")) {
      const candidateTabs = lines[1]!.split("|").map((s) => s.trim()).filter(Boolean);
      const nextIsPipeRow = lines[2]!.includes("|") && lines[2]!.split("|").length === candidateTabs.length;
      if (
        !nextIsPipeRow &&
        candidateTabs.length >= 2 &&
        candidateTabs.length <= 6 &&
        candidateTabs.every((t) => t.length <= 28 && !/[.!?]$/.test(t))
      ) {
        navTabs = candidateTabs;
        bodyStart = 2;
      }
    }

    // Detect bottom action bar (e.g. "Accept Invitation | Ignore Invitation | Reply to Don")
    let bodyEnd = lines.length;
    let actionBar: string[] | null = null;
    if (bodyEnd - bodyStart >= 2 && lines[bodyEnd - 1]!.includes("|")) {
      const candidateActions = lines[bodyEnd - 1]!.split("|").map((s) => s.trim()).filter(Boolean);
      if (
        candidateActions.length >= 2 &&
        candidateActions.length <= 5 &&
        candidateActions.every((a) => a.length <= 32 && !/[.!?]$/.test(a))
      ) {
        actionBar = candidateActions;
        bodyEnd -= 1;
      }
    }

    const innerLines = lines.slice(bodyStart, bodyEnd);
    let innerHeading: string | null = null;
    if (
      !pageTitle &&
      innerLines.length >= 2 &&
      innerLines[0]!.trim().length <= 65 &&
      !/[.,;]$/.test(innerLines[0]!.trim()) &&
      !EMAIL_HEADER_RE.test(innerLines[0]!.trim()) &&
      !innerLines[0]!.includes("|") &&
      !/^(Dear|Kính gửi|Posted on|Đăng lúc|http)/i.test(innerLines[0]!.trim()) &&
      !isBoldSubheading(innerLines[0]!)
    ) {
      innerHeading = innerLines[0]!.trim();
    }
    const bodyLines = innerHeading ? innerLines.slice(1) : innerLines;

    return (
      <div className="overflow-hidden border border-slate-500 bg-slate-200/85 shadow-xs">
        <div className="border-b border-slate-400 bg-slate-200/90 px-3 py-2">
          <div className="rounded-md border border-slate-400 bg-white px-3 py-1 text-sm text-slate-900">
            {highlightClues(url, revealedClues)}
          </div>
        </div>
        <div className="m-2 border border-slate-400 bg-white">
          {navTabs ? (
            <div className="grid border-b border-slate-400 bg-slate-100/90 text-center text-sm" style={{ gridTemplateColumns: `repeat(${navTabs.length}, minmax(0, 1fr))` }}>
              {navTabs.map((tab, tIdx) => {
                const isActive = /^\*.*\*/.test(tab) || (!navTabs!.some((x) => /^\*.*\*/.test(x)) && tIdx === 0);
                const label = tab.replace(/^\*|\*$/g, "").trim();
                return (
                  <div
                    key={tIdx}
                    className={
                      isActive
                        ? "-mb-px border-b border-white border-r border-slate-400 bg-white px-2 py-1.5 font-bold text-slate-950 last:border-r-0"
                        : "border-r border-slate-400 px-2 py-1.5 text-slate-800 last:border-r-0"
                    }
                  >
                    {highlightClues(label, revealedClues)}
                  </div>
                );
              })}
            </div>
          ) : null}
          <div className="grid grid-cols-[1fr_12px]">
            <div className="min-w-0 space-y-3 p-4 text-[15px] leading-relaxed text-slate-900">
              {pageTitle ? (
                <p className="text-center font-bold text-slate-950">{renderPassageText(pageTitle, revealedClues, isVi)}</p>
              ) : null}
              {innerHeading ? (
                <p className="font-bold text-slate-950">{renderPassageText(innerHeading, revealedClues, isVi)}</p>
              ) : null}
              {renderDocumentBody(bodyLines, revealedClues, isVi)}
              {actionBar ? (
                <div
                  className="mt-3 grid border border-slate-400 bg-slate-50/70 text-center text-sm font-medium text-slate-900"
                  style={{ gridTemplateColumns: `repeat(${actionBar.length}, minmax(0, 1fr))` }}
                >
                  {actionBar.map((act, aIdx) => (
                    <div key={aIdx} className="border-r border-slate-400 px-2 py-1.5 last:border-r-0">
                      {highlightClues(act, revealedClues)}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="flex flex-col justify-between border-l border-slate-400 bg-slate-100" aria-hidden="true">
              <span className="h-3 border-b border-slate-400 bg-slate-300/80" />
              <span className="h-3 border-t border-slate-400 bg-slate-300/80" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Ticket / Pass frame
  const isTicket =
    /\bticket\b/i.test(header) ||
    lines.some((l) => /^(Date of Issuance|Passenger Name|Boarding Pass|Departing|Ticket No)/i.test(l.trim()));
  if (isTicket) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border-[4px] border-slate-900 bg-white p-5 text-[15px] leading-relaxed text-slate-900 shadow-xs">
        <div className="space-y-2.5">
          {lines.map((line, idx) => {
            const trimmed = line.trim();
            if (idx === 0 && trimmed.length <= 60 && !trimmed.includes(":")) {
              return (
                <p key={idx} className="pb-1 text-center font-display text-lg font-extrabold text-slate-950">
                  {highlightClues(line, revealedClues)}
                </p>
              );
            }
            const kv = trimmed.match(/^([^:]{2,32}:)\s+(.+)$/);
            if (kv) {
              return (
                <div key={idx} className="grid grid-cols-[auto_1fr] gap-x-3">
                  <span className="font-medium text-slate-800">{highlightClues(kv[1]!, revealedClues)}</span>
                  <span className="text-slate-900">{highlightClues(kv[2]!, revealedClues)}</span>
                </div>
              );
            }
            return (
              <p key={idx} className="pt-1 text-slate-900">
                {highlightClues(line, revealedClues)}
              </p>
            );
          })}
        </div>
      </div>
    );
  }

  // Online forum posting frame
  const forumMetaIdx = lines.findIndex(
    (l) =>
      (/Posted on:/i.test(l) && /Posted by:/i.test(l)) ||
      (/(Đăng lúc|Ngày đăng|Đăng ngày):/i.test(l) && /(Đăng bởi|Người đăng):/i.test(l)),
  );
  if (forumMetaIdx >= 0) {
    const metaParts = lines[forumMetaIdx]!.split("|").map((s) => s.trim());
    return (
      <div className="overflow-hidden border border-slate-500 bg-white shadow-xs">
        <div className="h-2.5 border-b border-slate-500 bg-slate-300" aria-hidden="true" />
        <div className="space-y-3 p-4 text-[15px] leading-relaxed text-slate-900">
          {lines.slice(0, forumMetaIdx).map((t, idx) => (
            <p key={idx} className="font-bold text-slate-950">
              {highlightClues(t, revealedClues)}
            </p>
          ))}
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-900">
            {metaParts.map((part, pIdx) => {
              const kv = part.match(/^([^:]+:)\s*(.+)$/);
              if (!kv) return <span key={pIdx}>{highlightClues(part, revealedClues)}</span>;
              return (
                <span key={pIdx}>
                  <strong className="font-bold">{kv[1]}</strong> {highlightClues(kv[2]!, revealedClues)}
                </span>
              );
            })}
          </div>
          {renderDocumentBody(lines.slice(forumMetaIdx + 1), revealedClues, isVi)}
        </div>
      </div>
    );
  }

  // Newspaper / Magazine article with "Title — By Author" or 2-line "Title" + "By Author"
  const articleMatch =
    lines.length >= 2
      ? lines[0]!.trim().match(/^(.+?)\s+—\s+(By\s+.+|Tác giả:\s*.+)$/i) ??
        (/\barticle\b/i.test(header) && !/—\s*(Khách hàng|Client|Ngày|Date):/i.test(lines[0]!)
          ? lines[0]!.trim().match(/^(.+?)\s+—\s+([^|]{2,45})$/)
          : null)
      : null;
  const twoLineArticle =
    !articleMatch &&
    /(?:\barticle\b|\breview\b|\breport\b)/i.test(header) &&
    lines.length >= 3 &&
    lines[0]!.trim().length <= 70 &&
    !/[.,;]$/.test(lines[0]!.trim()) &&
    (/^By\s+.+$/i.test(lines[1]!.trim()) ||
      /^Tác giả:\s*.+$/i.test(lines[1]!.trim()) ||
      (/\barticle\b/i.test(header) && lines[1]!.trim().length <= 35 && !/[.,;]$/.test(lines[1]!.trim()) && /^[A-ZÀ-Ỹ]/.test(lines[1]!.trim())));
  if (articleMatch || twoLineArticle) {
    const artTitle = articleMatch ? articleMatch[1]! : lines[0]!.trim();
    const artAuthor = articleMatch ? articleMatch[2]! : lines[1]!.trim();
    const artBody = articleMatch ? lines.slice(1) : lines.slice(2);
    return (
      <div className="bg-white p-5 text-[15px] leading-relaxed text-slate-900">
        <p className="pb-1.5 text-center font-display text-lg font-extrabold text-slate-950">
          {highlightClues(artTitle, revealedClues)}
        </p>
        <div className="border-t-2 border-slate-900 pt-1.5">
          <p className="pb-3 italic text-slate-800">{highlightClues(artAuthor, revealedClues)}</p>
          <div className="space-y-3">{renderDocumentBody(artBody, revealedClues, isVi)}</div>
        </div>
        <div className="mt-4 border-t-2 border-slate-900" aria-hidden="true" />
      </div>
    );
  }

  // 4-column Receipt table (e.g. "Printer paper — $8.00/500 sheets — Quantity 10 — $80.00")
  const has4ColReceipt = lines.some((l) => /^.+?\s+—\s+.+?\s+—\s+(?:Quantity|SL)\s+\d+\s+—\s+.+$/i.test(l.trim()));
  if (has4ColReceipt) {
    const headerLine = lines[0] ?? "";
    const hdrMatch = headerLine.match(/^(.+?)\s+—\s+(.+)$/);
    const company = hdrMatch ? hdrMatch[1]!.trim() : headerLine;
    const metaParts = hdrMatch ? hdrMatch[2]!.split("|").map((s) => s.trim()) : [];
    const receiptRows: { item: string; price: string; qty: string; total: string }[] = [];
    let grandTotal: { label: string; amount: string } | null = null;
    const footerLines: string[] = [];

    for (const line of lines.slice(1)) {
      const trimmed = line.trim();
      const row4 = trimmed.match(/^(.+?)\s+—\s+(.+?)\s+—\s+(?:Quantity|SL)\s+(\d+)\s+—\s+(.+)$/i);
      const gt = trimmed.match(/^(GRAND TOTAL|TỔNG CỘNG)\s+—\s+(.+)$/i);
      if (row4) {
        receiptRows.push({ item: row4[1]!.trim(), price: row4[2]!.trim(), qty: row4[3]!.trim(), total: row4[4]!.trim() });
      } else if (gt) {
        grandTotal = { label: gt[1]!.trim(), amount: gt[2]!.trim() };
      } else {
        footerLines.push(line);
      }
    }

    return (
      <div className="space-y-3 border border-slate-500 bg-white p-5 text-[15px] leading-relaxed text-slate-900 shadow-xs">
        <div>
          <p className="font-display text-lg font-extrabold text-slate-950">{highlightClues(company, revealedClues)}</p>
          {metaParts.map((m, mIdx) => {
            const kv = m.match(/^([^:]+:)\s*(.+)$/);
            return (
              <p key={mIdx} className="text-sm text-slate-900">
                {kv ? (
                  <>
                    <strong className="font-bold">{kv[1]}</strong> {highlightClues(kv[2]!, revealedClues)}
                  </>
                ) : (
                  highlightClues(m, revealedClues)
                )}
              </p>
            );
          })}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-500 text-sm">
            <thead>
              <tr className="bg-slate-50">
                <th className="border border-slate-500 px-2.5 py-1.5 text-left font-bold text-slate-950">
                  {isVi ? "Mặt hàng" : "Item"}
                </th>
                <th className="border border-slate-500 px-2.5 py-1.5 text-left font-bold text-slate-950">
                  {isVi ? "Đơn giá" : "Price"}
                </th>
                <th className="border border-slate-500 px-2.5 py-1.5 text-center font-bold text-slate-950">
                  {isVi ? "SL" : "Quantity"}
                </th>
                <th className="border border-slate-500 px-2.5 py-1.5 text-right font-bold text-slate-950">
                  {isVi ? "Thành tiền" : "Total"}
                </th>
              </tr>
            </thead>
            <tbody>
              {receiptRows.map((r, rIdx) => (
                <tr key={rIdx}>
                  <td className="border border-slate-500 px-2.5 py-1 text-slate-900">{highlightClues(r.item, revealedClues)}</td>
                  <td className="border border-slate-500 px-2.5 py-1 text-slate-900">{highlightClues(r.price, revealedClues)}</td>
                  <td className="border border-slate-500 px-2.5 py-1 text-center tabular-nums text-slate-900">{r.qty}</td>
                  <td className="border border-slate-500 px-2.5 py-1 text-right tabular-nums text-slate-900">{highlightClues(r.total, revealedClues)}</td>
                </tr>
              ))}
              {grandTotal ? (
                <tr className="font-bold text-slate-950">
                  <td colSpan={3} className="border border-slate-500 px-2.5 py-1.5">
                    {grandTotal.label}
                  </td>
                  <td className="border border-slate-500 px-2.5 py-1.5 text-right tabular-nums">
                    {highlightClues(grandTotal.amount, revealedClues)}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        {footerLines.length > 0 ? <div className="space-y-2">{renderDocumentBody(footerLines, revealedClues, isVi)}</div> : null}
      </div>
    );
  }

  // Invoice frame
  const hasInvoiceSummary = lines.some(
    (l) => /\b(Sub\s*Total|Grand Total|TOTAL)\s+—/i.test(l) || /(Tạm tính|Tổng cộng|TỔNG)\s+[\d.,]+/i.test(l),
  );
  if (hasInvoiceSummary) {
    const headerLine = lines[0] ?? "";
    const hdrMatch = headerLine.match(/^(.+?)\s+—\s+(.+)$/);
    const company = hdrMatch ? hdrMatch[1]!.trim() : headerLine;
    const metaParts = hdrMatch ? hdrMatch[2]!.split("|").map((s) => s.trim()) : [];

    const preTableLines: string[] = [];
    const itemRows: { item: string; price: string }[] = [];
    const summaryRows: { label: string; amount: string }[] = [];
    const footerLines: string[] = [];
    let seenTableRow = false;

    for (const line of lines.slice(1)) {
      const trimmed = line.trim();
      if (/\b(Sub\s*Total|Grand Total|TOTAL)\s+—/i.test(trimmed) || /(Tạm tính|Tổng cộng|TỔNG)\s+[\d.,]+/i.test(trimmed)) {
        seenTableRow = true;
        for (const part of trimmed.split("|").map((s) => s.trim())) {
          const m =
            part.match(PAIR_ROW_RE) ??
            part.match(/^(Tạm tính|Giảm giá(?:\s*\([^)]+\)|:\s*\d+%?)?|Phí giao hàng|Tổng cộng|TỔNG)\s*:?\s+(.+)$/i);
          if (m) summaryRows.push({ label: m[1]!.trim(), amount: m[2]!.trim() });
        }
      } else if (PAIR_ROW_RE.test(trimmed) && !/^Payment Method:/i.test(trimmed) && !/^Phương thức thanh toán:/i.test(trimmed)) {
        seenTableRow = true;
        const m = trimmed.match(PAIR_ROW_RE)!;
        itemRows.push({ item: m[1]!.trim(), price: m[2]!.trim() });
      } else if (!seenTableRow) {
        preTableLines.push(line);
      } else {
        footerLines.push(line);
      }
    }

    return (
      <div className="overflow-hidden border border-slate-400 bg-white shadow-xs">
        <div className="border-b-4 border-slate-300 p-5 text-[15px] text-slate-900">
          <p className={`font-display text-lg font-extrabold text-slate-950 ${!hdrMatch ? "text-center" : ""}`}>
            {highlightClues(company, revealedClues)}
          </p>
          {metaParts.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              {metaParts.map((part, idx) => {
                const kv = part.match(/^([^:]+:)\s*(.+)$/);
                if (!kv) return <span key={idx}>{highlightClues(part, revealedClues)}</span>;
                return (
                  <span key={idx}>
                    <strong className="font-bold">{kv[1]}</strong> {highlightClues(kv[2]!, revealedClues)}
                  </span>
                );
              })}
            </div>
          ) : null}
          {preTableLines.length > 0 ? (
            <div className="mt-3 space-y-1 text-sm">{renderDocumentBody(preTableLines, revealedClues, isVi)}</div>
          ) : null}

          <div className="mt-4 w-full max-w-md text-[15px]">
            <div className="grid grid-cols-[1fr_auto] gap-x-6 pb-1 font-bold text-slate-950">
              <span>{isVi ? "Mặt hàng" : "Item"}</span>
              <span className="text-right">{isVi ? "Giá" : "Price"}</span>
            </div>
            <div className="space-y-1">
              {itemRows.map((r, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_auto] gap-x-6">
                  <span>{highlightClues(r.item, revealedClues)}</span>
                  <span className="text-right tabular-nums">{highlightClues(r.price, revealedClues)}</span>
                </div>
              ))}
            </div>

            {summaryRows.length > 0 ? (
              <div className="mt-1.5 space-y-1 border-t border-slate-300 pt-1.5">
                {summaryRows.map((s, idx) => {
                const isGrand = /^(grand total|total|tổng cộng|tổng)$/i.test(s.label);
                const isDiscount = /^(discount|less\s+\d+%|giảm giá)/i.test(s.label);
                  return (
                    <div
                      key={idx}
                      className={`grid grid-cols-[1fr_auto] gap-x-6 ${
                        isGrand ? "border-t border-slate-300 pt-1 font-semibold" : ""
                      } ${isDiscount ? "pt-2" : ""}`}
                    >
                      <span
                        className={
                          isDiscount || /^(delivery|phí giao hàng)/i.test(s.label) || isGrand ? "pl-10" : ""
                        }
                      >
                        {highlightClues(s.label, revealedClues)}
                      </span>
                      <span className="text-right tabular-nums">{highlightClues(s.amount, revealedClues)}</span>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>

        {footerLines.length > 0 ? (
          <div className="bg-slate-50 px-5 py-2.5 text-sm text-slate-900">
            {footerLines.map((f, idx) => (
              <p key={idx} className="border-b border-slate-300 pb-0.5 last:border-b-0 last:pb-0">
                {highlightClues(f, revealedClues)}
              </p>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  // Invitation frame (centered bold title + full-width divider + body + grouped metadata lines)
  const isInvitation =
    /\binvitation\b/i.test(header) &&
    lines.length >= 2 &&
    lines[0]!.trim().length <= 80 &&
    !/[.,;]$/.test(lines[0]!.trim()) &&
    !EMAIL_HEADER_RE.test(lines[0]!.trim());
  if (isInvitation) {
    const titleLine = lines[0]!.trim();
    const rest = lines.slice(1);
    const metaStart = rest.findIndex((l) => /^[^•:]{2,40}:\s+\S/.test(l.trim()) && !/^https?:/i.test(l.trim()));
    const hasTrailingMeta =
      metaStart >= 0 && rest.slice(metaStart).every((l) => /^[^•:]{2,40}:\s+\S/.test(l.trim()) && !/^https?:/i.test(l.trim()));
    const bodyLines = hasTrailingMeta ? rest.slice(0, metaStart) : rest;
    const metaLines = hasTrailingMeta ? rest.slice(metaStart) : [];

    return (
      <div className="overflow-hidden border border-slate-500 bg-white text-[15px] leading-relaxed text-slate-900 shadow-xs">
        <div className="border-b border-slate-500 px-5 py-2.5 text-center font-bold text-slate-950">
          {renderPassageText(titleLine, revealedClues, isVi)}
        </div>
        <div className="space-y-3.5 p-5">
          {renderDocumentBody(bodyLines, revealedClues, isVi)}
          {metaLines.length > 0 ? (
            <div className="space-y-0.5 pt-0.5">{renderDocumentBody(metaLines, revealedClues, isVi)}</div>
          ) : null}
        </div>
      </div>
    );
  }

  // Advertisement with "Brand — Slogan" header, or centered title + optional address/contact lines
  const isAdHeader = /\badvertisement\b/i.test(header) && lines.length >= 2;
  const adTitleMatch = isAdHeader ? lines[0]!.trim().match(/^(.+?)\s+—\s+(.+)$/) : null;
  if (adTitleMatch) {
    return (
      <div className="space-y-3 border border-slate-500 bg-white p-5 text-[15px] leading-relaxed text-slate-900 shadow-xs">
        <div className="pb-1 text-center">
          <p className="font-display text-2xl font-extrabold tracking-tight text-slate-950">
            {highlightClues(adTitleMatch[1]!, revealedClues)}
          </p>
          <p className="mt-0.5 text-sm text-slate-800">{highlightClues(adTitleMatch[2]!, revealedClues)}</p>
        </div>
        {renderDocumentBody(lines.slice(1), revealedClues, isVi)}
      </div>
    );
  }
  if (isAdHeader && lines[0]!.trim().length <= 80 && !/[.]$/.test(lines[0]!.trim())) {
    let metaEnd = 1;
    while (metaEnd < lines.length && metaEnd <= 3) {
      const t = lines[metaEnd]!.trim();
      if (t.length <= 65 && !/[.!?]$/.test(t) && (/\|/.test(t) || /\d/.test(t) || /www\./i.test(t))) {
        metaEnd++;
      } else {
        break;
      }
    }
    return (
      <div className="space-y-3 border border-slate-500 bg-white p-5 text-[15px] leading-relaxed text-slate-900 shadow-xs">
        <div className="text-center">
          <p className="font-bold text-slate-950">{renderPassageText(lines[0]!, revealedClues, isVi)}</p>
          {lines.slice(1, metaEnd).map((m, mIdx) => (
            <p key={mIdx} className="text-sm text-slate-800">
              {renderPassageText(m, revealedClues, isVi)}
            </p>
          ))}
        </div>
        {renderDocumentBody(lines.slice(metaEnd), revealedClues, isVi)}
      </div>
    );
  }

  // Bank / Application Form frame (gray header banner with centered white pill title + subtitle + bold field labels)
  if (
    /\bform\b/i.test(header) &&
    lines.length >= 4 &&
    lines[0]!.trim().length <= 50 &&
    !/^PURCHASE ORDER$/i.test(lines[0]!.trim()) &&
    !lines[0]!.includes("|") &&
    lines.slice(2).some((l) => /:|____|\bX\b/.test(l))
  ) {
    return (
      <div className="overflow-hidden border border-slate-500 bg-white text-[15px] leading-relaxed text-slate-900 shadow-xs">
        <div className="border-b border-slate-400 bg-slate-200/80 px-4 py-2 text-center">
          <span className="inline-block rounded-full bg-white px-5 py-0.5 font-display text-base font-extrabold text-slate-950 shadow-2xs">
            {highlightClues(lines[0]!.trim(), revealedClues)}
          </span>
        </div>
        <div className="border-b border-slate-500 bg-white px-4 py-2 text-center text-sm text-slate-900">
          {renderPassageText(lines[1]!.trim(), revealedClues, isVi)}
        </div>
        <div className="space-y-2.5 p-5">
          {lines.slice(2).map((line, idx) => {
            const trimmed = line.trim();
            const qMatch = trimmed.match(/^(.+?\?)\s+(.+)$/);
            const kvMatch = !qMatch ? trimmed.match(/^([^:]{2,55}:)\s*(.*)$/) : null;
            if (qMatch) {
              return (
                <p key={idx}>
                  <strong className="font-bold text-slate-950">{highlightClues(qMatch[1]!, revealedClues)}</strong>{" "}
                  <span>{highlightClues(qMatch[2]!, revealedClues)}</span>
                </p>
              );
            }
            if (kvMatch) {
              return (
                <p key={idx}>
                  <strong className="font-bold text-slate-950">{highlightClues(kvMatch[1]!, revealedClues)}</strong>{" "}
                  <span className="underline decoration-slate-500 underline-offset-4">
                    {highlightClues(kvMatch[2]!, revealedClues)}
                  </span>
                </p>
              );
            }
            return <p key={idx}>{renderPassageText(line, revealedClues, isVi)}</p>;
          })}
        </div>
      </div>
    );
  }

  const isLetterSegment = lines.some((l) => /^Dear\s+/i.test(l.trim()) || /^Kính gửi\s+/i.test(l.trim()));
  const datelineLine0 = /^[A-ZÀ-Ỹ\s]+\([^)]+\)\s*[—-]/.test(lines[0]?.trim() ?? "");
  const datelineLine1 =
    lines.length >= 2 &&
    lines[0]!.trim().length <= 80 &&
    !/[.,;]$/.test(lines[0]!.trim()) &&
    /^[A-ZÀ-Ỹ\s]+\([^)]+\)\s*[—-]/.test(lines[1]?.trim() ?? "");
  const isDatelineArticle = /\barticle\b/i.test(header) && (datelineLine0 || datelineLine1);
  if (isDatelineArticle) {
    const headline = datelineLine1 ? lines[0]!.trim() : null;
    const articleBody = datelineLine1 ? lines.slice(1) : lines;
    return (
      <div className="bg-white p-4 text-[15px] leading-relaxed text-slate-900">
        {headline ? (
          <p className="pb-2 text-center font-display text-lg font-extrabold text-slate-950">
            {renderPassageText(headline, revealedClues, isVi)}
          </p>
        ) : null}
        <div className="space-y-3 border-y-2 border-slate-900 px-1 py-3">
          {renderDocumentBody(articleBody, revealedClues, isVi)}
        </div>
      </div>
    );
  }

  // Coupon frame (dashed border + centered brand title)
  if (/\bcoupon\b/i.test(header) && lines.length >= 2) {
    const hasSub = lines[0]!.trim().length <= 50 && !/[.,;]$/.test(lines[0]!.trim());
    return (
      <div className="space-y-3 border-2 border-dashed border-slate-700 bg-white p-5 text-[15px] leading-relaxed text-slate-900 shadow-xs">
        {hasSub ? (
          <p className="text-center font-display text-xl font-extrabold text-slate-950">
            {renderPassageText(lines[0]!.trim(), revealedClues, isVi)}
          </p>
        ) : null}
        {renderDocumentBody(hasSub ? lines.slice(1) : lines, revealedClues, isVi)}
      </div>
    );
  }

  // Brochure / Policy / Flyer with centered title + subtitle/URL + optional "Page N" footer
  const isCenteredDoc =
    /\b(brochure|policy|flyer)\b/i.test(header) &&
    lines.length >= 3 &&
    lines[0]!.trim().length <= 60 &&
    !/[.,;]$/.test(lines[0]!.trim()) &&
    !isLetterSegment;
  if (isCenteredDoc) {
    const hasSub =
      lines[1]!.trim().length <= 60 &&
      (!/[.,;]$/.test(lines[1]!.trim()) || /^www\./i.test(lines[1]!.trim()));
    const hasPageFooter = /^(?:Page|Trang)\s+\d+$/i.test(lines[lines.length - 1]!.trim());
    const bodyStart = hasSub ? 2 : 1;
    const bodyEnd = hasPageFooter ? lines.length - 1 : lines.length;
    return (
      <div className="space-y-3 border border-slate-500 bg-white p-5 text-[15px] leading-relaxed text-slate-900 shadow-xs">
        <div className="text-center">
          <p className="font-display text-lg font-extrabold text-slate-950">
            {renderPassageText(lines[0]!.trim(), revealedClues, isVi)}
          </p>
          {hasSub ? (
            <p className="text-sm font-bold text-slate-900">
              {renderPassageText(lines[1]!.trim(), revealedClues, isVi)}
            </p>
          ) : null}
        </div>
        {renderDocumentBody(lines.slice(bodyStart, bodyEnd), revealedClues, isVi)}
        {hasPageFooter ? (
          <p className="pt-1 text-right text-sm text-slate-700">{lines[lines.length - 1]!.trim()}</p>
        ) : null}
      </div>
    );
  }

  const isUnboxed =
    (passageType === "single" && /\b(notice|product\s+review|review|article|letter|memo)\b/i.test(header)) ||
    (passageType !== "part6" && (isLetterSegment || (/\barticle\b/i.test(header) && lines.length >= 2 && /—/.test(lines[1] ?? ""))));
  const centerFirstTitle = /\b(article|report|announcement)\b/i.test(header) || (!isUnboxed && /\bnotice\b/i.test(header));

  return (
    <div
      className={
        isUnboxed
          ? "space-y-3 bg-white p-5 text-[15px] leading-relaxed text-slate-900"
          : "space-y-3 border border-slate-400 bg-white p-5 text-[15px] leading-relaxed text-slate-900 shadow-xs"
      }
    >
      {renderDocumentBody(lines, revealedClues, isVi, { centerFirstTitle })}
    </div>
  );
}

/** Hiển thị đoạn văn: giữ highlight manh mối, đồng thời format ô trống Part 6 `---(131)---` (hoặc `(131: ...)` trong bản dịch). */
export function renderPassageText(text: string, clues: ClueMark[], isVi = false): ReactNode {
  if (isVi) {
    const parts = text.split(/(\(\d+:\s+[^)]+\))/g);
    if (parts.length === 1) return text;
    return parts.map((part, idx) =>
      /^\(\d+:\s+[^)]+\)$/.test(part) ? (
        <span
          key={idx}
          className="rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 font-medium text-teal-800 dark:border-teal-700/60 dark:bg-teal-950/60 dark:text-teal-200"
        >
          {part}
        </span>
      ) : (
        <span key={idx}>{part}</span>
      ),
    );
  }

  const parts = text.split(/(---\(\d+\)---)/g);
  if (parts.length === 1) return highlightClues(text, clues);
  return parts.map((part, idx) => {
    const m = part.match(/^---\((\d+)\)---$/);
    if (!m) return <span key={idx}>{highlightClues(part, clues)}</span>;
    return (
      <span
        key={idx}
        data-blank={m[1]}
        className="mx-1 inline-flex scroll-my-32 flex-col items-center rounded align-text-top leading-none transition-shadow"
      >
        <span className="tracking-tight text-slate-900">-------</span>
        <span className="mt-0.5 text-[11px] font-bold text-slate-900">{m[1]}.</span>
      </span>
    );
  });
}

/** Tô vàng các đoạn manh mối (khớp nguyên văn, không phân biệt hoa thường) trong một đoạn văn. */
export function highlightClues(text: string, clues: ClueMark[]): ReactNode {
  if (clues.length === 0) return text;
  const lower = text.toLowerCase();
  const ranges: { start: number; end: number; label: string }[] = [];
  for (const c of clues) {
    const needle = c.text.toLowerCase();
    if (!needle) continue;
    let from = 0;
    for (;;) {
      const i = lower.indexOf(needle, from);
      if (i < 0) break;
      ranges.push({ start: i, end: i + needle.length, label: c.label });
      from = i + needle.length;
    }
  }
  if (ranges.length === 0) return text;
  ranges.sort((a, b) => a.start - b.start);
  const out: ReactNode[] = [];
  let pos = 0;
  ranges.forEach((r, i) => {
    if (r.start < pos) return;
    if (r.start > pos) out.push(text.slice(pos, r.start));
    out.push(
      <mark
        key={i}
        title={`Manh mối câu ${r.label}`}
        className="rounded bg-amber-200/80 px-0.5 text-slate-900"
      >
        {text.slice(r.start, r.end)}
        {r.label ? <sup className="ml-0.5 text-[9px] font-bold text-amber-800">{r.label}</sup> : null}
      </mark>,
    );
    pos = r.end;
  });
  if (pos < text.length) out.push(text.slice(pos));
  return out;
}
