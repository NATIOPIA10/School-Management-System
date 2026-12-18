import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCalendar } from '../lib/calendarContext';
import {
  daysInEthiopianMonth,
  ETHIOPIAN_MONTHS_META,
  ETHIOPIAN_WEEKDAYS,
  ethiopianToIso,
  formatEthiopianDate,
  formatGregorianDate,
  getFirstWeekdayOfEthiopianMonth,
  getTodayIso,
  isEthiopianLeapYear,
  isValidIsoDate,
  isoToEthiopian,
} from '../lib/ethiopianCalendar';

interface EthiopianDatePickerProps {
  value: string; // canonical ISO YYYY-MM-DD
  onChange: (isoDate: string) => void;
  minDate?: string; // canonical ISO YYYY-MM-DD
  maxDate?: string; // canonical ISO YYYY-MM-DD
  required?: boolean;
  ariaLabel?: string;
  placeholder?: string;
  className?: string;
  holidayDates?: Set<string>;
}

export const EthiopianDatePicker: React.FC<EthiopianDatePickerProps> = ({
  value,
  onChange,
  minDate,
  maxDate,
  required = false,
  ariaLabel = 'Select date',
  placeholder = 'Select date',
  className = '',
  holidayDates,
}) => {
  const { mode, toggleMode } = useCalendar();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const todayIso = useMemo(() => getTodayIso(), []);
  const initialRefIso = isValidIsoDate(value)
    ? value
    : minDate && isValidIsoDate(minDate)
    ? minDate
    : todayIso;

  const initialEc = useMemo(
    () => isoToEthiopian(initialRefIso) ?? { year: 2019, month: 4, day: 9 },
    [initialRefIso]
  );

  const [viewYear, setViewYear] = useState(initialEc.year);
  const [viewMonth, setViewMonth] = useState(initialEc.month);

  // Sync viewed month when picker opens or value changes externally
  useEffect(() => {
    if (open) {
      const refIso = isValidIsoDate(value)
        ? value
        : minDate && isValidIsoDate(minDate)
        ? minDate
        : todayIso;
      const ec = isoToEthiopian(refIso);
      if (ec) {
        setViewYear(ec.year);
        setViewMonth(ec.month);
      }
    }
  }, [open, value, minDate, todayIso]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  if (mode === 'GC') {
    return (
      <div className={`relative flex items-center gap-1.5 ${className}`}>
        <input
          type="date"
          required={required}
          aria-label={ariaLabel}
          min={minDate}
          max={maxDate}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
        />
      </div>
    );
  }

  const monthMeta = ETHIOPIAN_MONTHS_META[viewMonth - 1];
  const daysCount = daysInEthiopianMonth(viewYear, viewMonth);
  const firstWeekday = getFirstWeekdayOfEthiopianMonth(viewYear, viewMonth);

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(13);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 13) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const displayLabel = isValidIsoDate(value) ? formatEthiopianDate(value) : placeholder;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {/* Hidden input keeps native form required validation honest */}
      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          value={value}
          onChange={() => {}}
          required
          className="pointer-events-none absolute inset-0 h-0 w-0 opacity-0"
        />
      )}

      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm text-slate-900 transition-colors hover:border-emerald-400 focus:border-emerald-500 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
      >
        <span className={`truncate font-medium ${!value ? 'text-slate-400' : ''}`}>
          {displayLabel}
        </span>
        <CalendarIcon className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
      </button>

      {open && (
        <div className="absolute left-0 z-50 mt-2 w-72 rounded-xl border border-emerald-200 bg-white p-3 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
          {/* Header */}
          <div className="flex items-center justify-between gap-1 pb-2.5">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous Ethiopian month"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-emerald-50 dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex flex-col items-center leading-tight">
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Ethiopian month"
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                  className="rounded bg-transparent text-xs font-semibold text-slate-900 focus:outline-none dark:text-[#E6ECE9]"
                >
                  {ETHIOPIAN_MONTHS_META.map((m) => (
                    <option
                      key={m.number}
                      value={m.number}
                      className="bg-white text-slate-900 dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                    >
                      {m.name} ({m.amharic})
                    </option>
                  ))}
                </select>
                <span className="font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {viewYear}
                </span>
              </div>
              <span className="mt-0.5 text-[10px] text-slate-500 dark:text-[#8FA49C]">
                Ethiopian Calendar · {monthMeta.amharic}
                {viewMonth === 13 ? (isEthiopianLeapYear(viewYear) ? ' (6 days)' : ' (5 days)') : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next Ethiopian month"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-emerald-50 dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Weekday headings */}
          <div className="grid grid-cols-7 gap-0.5 border-y border-slate-100 py-1.5 text-center text-[10px] font-medium text-slate-500 dark:border-[#2B3B36] dark:text-[#8FA49C]">
            {ETHIOPIAN_WEEKDAYS.map((wd) => (
              <div key={wd.short} title={wd.amharic}>
                {wd.short}
              </div>
            ))}
          </div>

          {/* Day cells */}
          <div className="mt-1.5 grid grid-cols-7 gap-0.5">
            {Array.from({ length: firstWeekday }).map((_, idx) => (
              <div key={`pad-${idx}`} />
            ))}
            {Array.from({ length: daysCount }).map((_, idx) => {
              const dayNum = idx + 1;
              const iso = ethiopianToIso(viewYear, viewMonth, dayNum);
              const isSelected = iso === value;
              const isToday = iso === todayIso;
              const isDisabled =
                Boolean(minDate && iso < minDate) || Boolean(maxDate && iso > maxDate);
              const isHoliday = Boolean(holidayDates?.has(iso));

              return (
                <button
                  key={dayNum}
                  type="button"
                  disabled={isDisabled}
                  title={formatGregorianDate(iso)}
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  className={`relative flex h-8 w-full flex-col items-center justify-center rounded-lg font-mono text-xs tabular-nums transition-colors ${
                    isSelected
                      ? 'bg-emerald-600 font-semibold text-white'
                      : isDisabled
                      ? 'cursor-not-allowed text-slate-300 dark:text-[#3E524C]'
                      : isToday
                      ? 'border border-emerald-500 font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-[#23302C]'
                      : 'text-slate-700 hover:bg-emerald-50 dark:text-[#D5E0DC] dark:hover:bg-[#23302C]'
                  }`}
                >
                  <span>{dayNum}</span>
                  {isHoliday && (
                    <span
                      className={`absolute bottom-0.5 h-1 w-1 rounded-full ${
                        isSelected ? 'bg-amber-200' : 'bg-amber-500'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Footer */}
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] dark:border-[#2B3B36]">
            <span className="truncate font-mono text-slate-500 dark:text-[#8FA49C]">
              {isValidIsoDate(value) ? `G.C. ${formatGregorianDate(value)}` : 'E.C. (13 mos)'}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleMode}
                className="font-medium text-slate-500 hover:text-slate-800 dark:text-[#8FA49C] dark:hover:text-[#E6ECE9]"
              >
                G.C.
              </button>
              <button
                type="button"
                disabled={Boolean(minDate && todayIso < minDate)}
                onClick={() => {
                  onChange(todayIso);
                  setOpen(false);
                }}
                className="font-semibold text-emerald-700 hover:text-emerald-800 disabled:opacity-40 dark:text-emerald-400"
              >
                Today
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
