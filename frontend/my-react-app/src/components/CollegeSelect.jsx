import { useEffect, useMemo, useRef, useState } from 'react';
import { FaCheck, FaChevronDown, FaSearch, FaTimes } from 'react-icons/fa';

function CollegeSelect({
  colleges = [],
  value = '',
  onChange,
  label = 'Choose College',
  placeholder = 'Search and choose college...',
  required = true,
  id = 'college-select-input',
}) {
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const selectedCollege = useMemo(
    () => colleges.find((c) => String(c.college_id) === String(value)) || null,
    [colleges, value]
  );

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);

  const filteredColleges = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return colleges;
    return colleges.filter((college) =>
      String(college.college_name || '').toLowerCase().includes(q)
    );
  }, [colleges, query]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
        setQuery('');
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!isOpen || activeIndex < 0 || !listRef.current) return;
    const item = listRef.current.children[activeIndex];
    if (item && typeof item.scrollIntoView === 'function') {
      item.scrollIntoView({ block: 'nearest' });
    }
  }, [isOpen, activeIndex]);

  const handleSelect = (college) => {
    const nextId = college ? String(college.college_id) : '';
    onChange?.(nextId, college || null);
    setIsOpen(false);
    setQuery('');
    setActiveIndex(-1);
  };

  const handleClear = (event) => {
    event.stopPropagation();
    setQuery('');
    if (value) {
      onChange?.('', null);
    }
    setActiveIndex(-1);
    setIsOpen(true);
    inputRef.current?.focus();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      setIsOpen(false);
      setQuery('');
      setActiveIndex(-1);
      return;
    }

    if (!isOpen && (event.key === 'ArrowDown' || event.key === 'Enter')) {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex(filteredColleges.length > 0 ? 0 : -1);
      return;
    }

    if (!isOpen) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) =>
        filteredColleges.length === 0 ? -1 : (prev + 1) % filteredColleges.length
      );
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) =>
        filteredColleges.length === 0
          ? -1
          : prev <= 0
            ? filteredColleges.length - 1
            : prev - 1
      );
    } else if (event.key === 'Enter' && activeIndex >= 0 && filteredColleges[activeIndex]) {
      event.preventDefault();
      handleSelect(filteredColleges[activeIndex]);
    }
  };

  const displayValue = isOpen ? query : selectedCollege?.college_name || '';

  return (
    <div ref={containerRef} className="sm:col-span-2 space-y-1.5">
      <label htmlFor={id} className="block text-xs font-bold text-[#081b2f]">
        {label} {required && <span className="text-rose-500">*</span>}
      </label>

      <div className="relative">
        <FaSearch
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={`${id}-listbox`}
          aria-autocomplete="list"
          autoComplete="off"
          value={displayValue}
          placeholder={selectedCollege ? selectedCollege.college_name : placeholder}
          onFocus={() => {
            setIsOpen(true);
            setQuery('');
            setActiveIndex(-1);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            if (!isOpen) setIsOpen(true);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          className={`w-full h-11 pl-9 pr-16 rounded-xl border text-sm text-[#081b2f] transition-colors outline-none ${
            isOpen
              ? 'bg-white border-[#0e3447] ring-2 ring-[#0e3447]/10'
              : 'bg-slate-50 border-slate-200 hover:border-slate-300'
          } ${selectedCollege && !isOpen ? 'font-medium' : ''}`}
        />

        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {(value || query) && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear selected college"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
            >
              <FaTimes className="text-xs" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const next = !isOpen;
              setIsOpen(next);
              setQuery('');
              setActiveIndex(-1);
              if (next) inputRef.current?.focus();
            }}
            aria-label={isOpen ? 'Close college list' : 'Open college list'}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#081b2f] hover:bg-slate-200/70 transition-colors"
          >
            <FaChevronDown
              className={`text-xs transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {isOpen && (
          <ul
            ref={listRef}
            id={`${id}-listbox`}
            role="listbox"
            className="absolute z-30 mt-1.5 w-full max-h-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-[0_18px_38px_-12px_rgba(8,27,47,0.22)] py-1.5"
          >
            {filteredColleges.length === 0 ? (
              <li className="px-4 py-3 text-xs font-medium text-slate-500 text-center">
                No colleges found matching &ldquo;{query.trim()}&rdquo;
              </li>
            ) : (
              filteredColleges.map((college, index) => {
                const isSelected = String(college.college_id) === String(value);
                const isActive = index === activeIndex;
                return (
                  <li
                    key={`col-${college.college_id}-${index}`}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      handleSelect(college);
                    }}
                    className={`px-3.5 py-2.5 text-sm cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? 'bg-[#eef3ff] text-[#0e3447] font-bold'
                        : isActive
                          ? 'bg-slate-100 text-[#081b2f]'
                          : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">{college.college_name}</span>
                    {isSelected && (
                      <FaCheck className="text-[#2459dc] text-xs shrink-0" aria-hidden="true" />
                    )}
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>
    </div>
  );
}

export default CollegeSelect;
