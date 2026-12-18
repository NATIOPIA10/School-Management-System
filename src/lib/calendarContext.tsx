import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  CalendarMode,
  formatDateByMode,
  formatEthiopianDate,
  formatGregorianDate,
} from './ethiopianCalendar';

interface CalendarContextValue {
  mode: CalendarMode;
  setMode: (mode: CalendarMode) => void;
  toggleMode: () => void;
  formatDate: (isoDate: string) => string;
  formatSecondaryDate: (isoDate: string) => string;
}

const STORAGE_KEY = 'donbosco_calendar_mode';

const CalendarContext = createContext<CalendarContextValue>({
  mode: 'EC',
  setMode: () => {},
  toggleMode: () => {},
  formatDate: (iso) => formatEthiopianDate(iso),
  formatSecondaryDate: (iso) => formatGregorianDate(iso),
});

export const CalendarProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setModeState] = useState<CalendarMode>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved === 'GC' ? 'GC' : 'EC';
    } catch {
      return 'EC';
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Ignore storage failures in restricted browsing modes
    }
  }, [mode]);

  const value = useMemo<CalendarContextValue>(
    () => ({
      mode,
      setMode: setModeState,
      toggleMode: () => setModeState((prev) => (prev === 'EC' ? 'GC' : 'EC')),
      formatDate: (isoDate: string) => formatDateByMode(isoDate, mode),
      formatSecondaryDate: (isoDate: string) =>
        mode === 'EC' ? formatGregorianDate(isoDate) : formatEthiopianDate(isoDate),
    }),
    [mode]
  );

  return <CalendarContext.Provider value={value}>{children}</CalendarContext.Provider>;
};

export function useCalendar(): CalendarContextValue {
  return useContext(CalendarContext);
}
