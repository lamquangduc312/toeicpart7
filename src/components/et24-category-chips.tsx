import { useEffect, useRef } from "react";
import { ET24_CATEGORIES, type Et24CategoryId } from "@/lib/et24";

/**
 * Thanh chọn chủ điểm dùng chung (trong đề ở chế độ "Chủ điểm" và trang luyện chủ điểm /et24/chu-de/…).
 * - Điện thoại: 1 hàng vuốt ngang, tên ngắn ("Từ loại 10"), chip đang chọn tự cuộn vào giữa.
 * - Từ sm trở lên: vẫn 1 dòng (kéo chuột / lăn chuột để xem thêm), tên đầy đủ.
 * - Chấm màu theo nhóm: xanh = Part 5–6, cam = Part 7. Có màu cho nền sáng và nền tối.
 */
export function Et24CategoryChips({
  selected,
  counts,
  onPick,
  label = "Chủ điểm",
}: {
  selected: Et24CategoryId | null;
  /** Số câu từng chủ điểm; chủ điểm có 0 câu (hoặc không có trong bảng) bị ẩn. */
  counts: Partial<Record<Et24CategoryId, number>>;
  onPick: (id: Et24CategoryId) => void;
  label?: string;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = rowRef.current;
    const el = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !el || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({ left: el.offsetLeft - row.clientWidth / 2 + el.offsetWidth / 2, behavior: "smooth" });
  }, [selected]);

  const ids = (Object.keys(ET24_CATEGORIES) as Et24CategoryId[]).filter((id) => (counts[id] ?? 0) > 0);

  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="hidden shrink-0 text-xs font-bold text-slate-600 dark:text-slate-300 sm:inline">{label}:</span>
      <div
        ref={rowRef}
        role="group"
        aria-label={label}
        data-hscroll
        className="-mx-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-1 py-0.5"
      >
        {ids.map((id) => {
          const meta = ET24_CATEGORIES[id];
          const on = selected === id;
          const p7 = meta.partGroup === "Part 7";
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              title={`${meta.name} · ${meta.partGroup}`}
              onClick={() => onPick(id)}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                on
                  ? "border-teal-700 bg-teal-600 text-white shadow-sm dark:border-teal-400 dark:bg-teal-600"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  on ? "bg-white" : p7 ? "bg-amber-500 dark:bg-amber-400" : "bg-sky-500 dark:bg-sky-400"
                }`}
              />
              <span className="sm:hidden">{meta.shortName}</span>
              <span className="hidden sm:inline">{meta.name}</span>
              <span
                className={`rounded-full px-1.5 text-[10px] font-bold ${
                  on ? "bg-white/25 text-white" : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200"
                }`}
              >
                {counts[id]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
