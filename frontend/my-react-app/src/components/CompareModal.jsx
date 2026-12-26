import { Link } from 'react-router-dom';
import { FaTimes, FaExternalLinkAlt, FaTrash } from 'react-icons/fa';
import { safeHttpUrl } from '../utils/shortlist';

function CompareModal({ isOpen, onClose, colleges = [], onRemove, onClear, onApply }) {
  if (!isOpen) return null;

  const rows = [
    {
      label: 'District',
      render: (c) => `${c.location_city || '—'}, ${c.location_state || 'Tamil Nadu'}`,
    },
    {
      label: 'Institution Type',
      render: (c) => c.institution_type || '—',
    },
    {
      label: 'University',
      render: (c) => c.university || '—',
    },
    {
      label: 'Fee Range',
      render: (c) => c.fees_range || 'Contact advisor',
    },
    {
      label: 'Total Programmes',
      render: (c) => `${c.courses_count || 0}`,
    },
    {
      label: 'Total Annual Intake',
      render: (c) => (c.total_intake ? c.total_intake.toLocaleString() : '—'),
    },
    {
      label: 'Levels Offered',
      render: (c) => (Array.isArray(c.levels_offered) && c.levels_offered.length ? c.levels_offered.join(', ') : '—'),
    },
    {
      label: 'Streams',
      render: (c) =>
        Array.isArray(c.courses_offered_display) && c.courses_offered_display.length
          ? c.courses_offered_display.join(', ')
          : '—',
    },
    {
      label: 'Website',
      render: (c) => {
        const href = safeHttpUrl(c.website);
        return href ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#2459dc] hover:underline font-semibold inline-flex items-center gap-1"
          >
            Official site <FaExternalLinkAlt className="text-[10px]" aria-hidden="true" />
          </a>
        ) : (
          '—'
        );
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#081b2f]/65 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[88vh] bg-white rounded-3xl border border-slate-200 shadow-[0_28px_60px_-14px_rgba(8,27,47,0.45)] flex flex-col overflow-hidden"
      >
        <div className="bg-[#081b2f] text-white px-5 sm:px-6 py-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Side-by-Side Comparison
            </p>
            <h2 id="compare-modal-title" className="text-lg font-extrabold text-white">
              Compare Shortlisted Colleges ({colleges.length})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {colleges.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="min-h-[36px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5"
              >
                <FaTrash className="text-[10px]" aria-hidden="true" /> Clear all
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparison modal"
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
            >
              <FaTimes />
            </button>
          </div>
        </div>

        <div className="overflow-auto p-4 sm:p-6">
          {colleges.length === 0 ? (
            <p className="text-sm text-slate-600 text-center py-10">
              Bookmark colleges using the heart/bookmark icon to compare them here side by side.
            </p>
          ) : (
            <table className="w-full min-w-[600px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="py-3 pr-4 w-40 text-xs font-bold uppercase tracking-wider text-slate-500 align-top">
                    Attribute
                  </th>
                  {colleges.map((c) => {
                    const id = c.college_id || c.id;
                    return (
                      <th key={id} className="py-3 px-3 align-top min-w-[200px]">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/colleges/${encodeURIComponent(id)}`}
                            onClick={onClose}
                            className="font-extrabold text-[#081b2f] hover:text-[#2459dc] leading-snug"
                          >
                            {c.college_name}
                          </Link>
                          <button
                            type="button"
                            onClick={() => onRemove(id)}
                            aria-label={`Remove ${c.college_name} from shortlist`}
                            className="text-slate-400 hover:text-rose-600 shrink-0 p-1"
                          >
                            <FaTimes className="text-xs" />
                          </button>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr key={row.label} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-bold text-[#081b2f] align-top">{row.label}</td>
                    {colleges.map((c) => (
                      <td
                        key={c.college_id || c.id}
                        className="py-3 px-3 text-slate-700 align-top tabular-nums"
                      >
                        {row.render(c)}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <td className="py-4 pr-4 font-bold text-[#081b2f]">Action</td>
                  {colleges.map((c) => (
                    <td key={c.college_id || c.id} className="py-4 px-3">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onApply(c);
                        }}
                        className="w-full min-h-[40px] px-3 rounded-xl bg-[#0e3447] hover:bg-[#2459dc] text-white text-xs font-bold transition-colors"
                      >
                        Apply Now
                      </button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

export default CompareModal;
