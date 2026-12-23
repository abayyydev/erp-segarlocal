'use client';

interface TablePaginationProps {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPageChange: (nextPage: number) => void;
  itemLabel?: string;
}

export default function TablePagination({
  page,
  totalPages,
  total,
  limit,
  onPageChange,
  itemLabel = 'data',
}: TablePaginationProps) {
  if (total <= 0) return null;

  const safeTotalPages = Math.max(1, totalPages);
  const start = (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);

  // Build compact page numbers (max 5 visible around current)
  const pages: Array<number | '...'> = [];
  if (safeTotalPages <= 5) {
    for (let i = 1; i <= safeTotalPages; i += 1) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push('...');
    const from = Math.max(2, page - 1);
    const to = Math.min(safeTotalPages - 1, page + 1);
    for (let i = from; i <= to; i += 1) pages.push(i);
    if (page < safeTotalPages - 2) pages.push('...');
    pages.push(safeTotalPages);
  }

  return (
    <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-[#E3ECE4] bg-white px-4 py-3 text-xs shadow-xs sm:flex-row">
      <p className="text-[#5A6D5E]">
        Menampilkan <strong className="text-[#18261B]">{start}–{end}</strong> dari{' '}
        <strong className="text-[#18261B]">{total}</strong> {itemLabel}
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className="min-h-[36px] rounded-xl border border-[#E3ECE4] bg-white px-3 font-semibold text-[#18261B] transition-colors hover:bg-[#EDF7EE] hover:text-[#2E7D32] disabled:cursor-not-allowed disabled:opacity-40"
        >
          ‹ Sebelumnya
        </button>

        <div className="hidden items-center gap-1 sm:flex">
          {pages.map((p, idx) =>
            p === '...' ? (
              <span key={`dots-${idx}`} className="px-1.5 text-[#5A6D5E]">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                className={`min-h-[36px] min-w-[36px] rounded-xl px-2 font-bold transition-colors ${
                  p === page
                    ? 'bg-[#2E7D32] text-white'
                    : 'border border-[#E3ECE4] bg-white text-[#5A6D5E] hover:bg-[#EDF7EE] hover:text-[#2E7D32]'
                }`}
              >
                {p}
              </button>
            )
          )}
        </div>

        <span className="px-2 font-semibold text-[#18261B] sm:hidden">
          {page} / {safeTotalPages}
        </span>

        <button
          type="button"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
          className="min-h-[36px] rounded-xl bg-[#2E7D32] px-3 font-semibold text-white transition-colors hover:bg-[#246628] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Berikutnya ›
        </button>
      </div>
    </div>
  );
}
