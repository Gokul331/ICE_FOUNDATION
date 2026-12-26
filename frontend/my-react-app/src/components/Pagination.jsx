import { FaChevronLeft, FaChevronRight } from 'react-icons/fa';

function buildPageNumbers(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push('ellipsis-start');
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push('ellipsis-end');
  pages.push(total);
  return pages;
}

function Pagination({ currentPage, totalPages, onPageChange, ariaLabel = 'Pagination' }) {
  if (totalPages <= 1) return null;
  const pages = buildPageNumbers(currentPage, totalPages);

  return (
    <nav
      aria-label={ariaLabel}
      className="flex flex-wrap items-center justify-between gap-3 pt-2 no-print"
    >
      <button
        type="button"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
        className="min-h-[42px] px-4 rounded-xl bg-white border border-slate-200 hover:border-[#0e3447] text-xs sm:text-sm font-semibold text-[#081b2f] disabled:opacity-45 inline-flex items-center gap-1.5 shadow-sm transition-colors"
      >
        <FaChevronLeft className="text-[11px]" aria-hidden="true" /> Previous
      </button>

      <div className="flex items-center gap-1.5 flex-wrap justify-center">
        {pages.map((item) => {
          if (typeof item === 'string') {
            return (
              <span
                key={item}
                aria-hidden="true"
                className="px-1.5 text-slate-400 font-bold text-xs select-none"
              >
                &hellip;
              </span>
            );
          }
          const active = item === currentPage;
          return (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-label={`Go to page ${item}`}
              aria-current={active ? 'page' : undefined}
              className={`min-w-[38px] h-[38px] px-2.5 rounded-xl text-xs sm:text-sm font-bold tabular-nums transition-colors ${
                active
                  ? 'bg-[#0e3447] text-amber-300 shadow-sm'
                  : 'bg-white border border-slate-200 text-[#081b2f] hover:border-[#2459dc] hover:text-[#2459dc]'
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        disabled={currentPage >= totalPages}
        onClick={() => onPageChange(currentPage + 1)}
        className="min-h-[42px] px-4 rounded-xl bg-[#0e3447] hover:bg-[#2459dc] text-white text-xs sm:text-sm font-semibold disabled:opacity-45 inline-flex items-center gap-1.5 shadow-sm transition-colors"
      >
        Next <FaChevronRight className="text-[11px]" aria-hidden="true" />
      </button>
    </nav>
  );
}

export default Pagination;
