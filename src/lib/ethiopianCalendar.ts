export interface EthiopianMonthMeta {
  number: number; // 1..13
  name: string;
  amharic: string;
  short: string;
}

export const ETHIOPIAN_MONTHS_META: readonly EthiopianMonthMeta[] = [
  { number: 1, name: 'Meskerem', amharic: 'መስከረም', short: 'Mes' },
  { number: 2, name: 'Tikimt', amharic: 'ጥቅምት', short: 'Tik' },
  { number: 3, name: 'Hidar', amharic: 'ኅዳር', short: 'Hid' },
  { number: 4, name: 'Tahsas', amharic: 'ታኅሣሥ', short: 'Tah' },
  { number: 5, name: 'Tir', amharic: 'ጥር', short: 'Tir' },
  { number: 6, name: 'Yekatit', amharic: 'የካቲት', short: 'Yek' },
  { number: 7, name: 'Megabit', amharic: 'መጋቢት', short: 'Meg' },
  { number: 8, name: 'Miyazya', amharic: 'ሚያዝያ', short: 'Miy' },
  { number: 9, name: 'Ginbot', amharic: 'ግንቦት', short: 'Gin' },
  { number: 10, name: 'Sene', amharic: 'ሰኔ', short: 'Sen' },
  { number: 11, name: 'Hamle', amharic: 'ሐምሌ', short: 'Ham' },
  { number: 12, name: 'Nehase', amharic: 'ነሐሴ', short: 'Neh' },
  { number: 13, name: 'Pagume', amharic: 'ጳጉሜ', short: 'Pag' },
] as const;

export const ETHIOPIAN_WEEKDAYS = [
  { short: 'Sun', amharic: 'እሁድ' },
  { short: 'Mon', amharic: 'ሰኞ' },
  { short: 'Tue', amharic: 'ማክ' },
  { short: 'Wed', amharic: 'ረቡ' },
  { short: 'Thu', amharic: 'ሐሙ' },
  { short: 'Fri', amharic: 'ዓር' },
  { short: 'Sat', amharic: 'ቅዳ' },
] as const;

export type CalendarMode = 'EC' | 'GC';

export interface EthiopianDateParts {
  year: number;
  month: number; // 1..13
  day: number; // 1..30 (or 5/6 for Pagume)
  monthName: string;
  monthAmharic: string;
  monthShort: string;
  weekdayIndex: number; // 0 = Sunday .. 6 = Saturday
}

const JD_EPOCH_OFFSET_AMETE_MIHRET = 1723856;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidIsoDate(value: string): boolean {
  return ISO_DATE_RE.test(value);
}

/** Ethiopian leap year rule: Pagume has 6 days when EC year mod 4 === 3 (e.g., 2019 E.C.) */
export function isEthiopianLeapYear(ecYear: number): boolean {
  return ((ecYear % 4) + 4) % 4 === 3;
}

export function daysInEthiopianMonth(ecYear: number, ecMonth: number): number {
  if (ecMonth >= 1 && ecMonth <= 12) return 30;
  return isEthiopianLeapYear(ecYear) ? 6 : 5;
}

export function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export function jdnToGregorian(jdn: number): { year: number; month: number; day: number } {
  const l = jdn + 68569;
  const n = Math.floor((4 * l) / 146097);
  const l2 = l - Math.floor((146097 * n + 3) / 4);
  const i = Math.floor((4000 * (l2 + 1)) / 1461001);
  const l3 = l2 - Math.floor((1461 * i) / 4) + 31;
  const j = Math.floor((80 * l3) / 2447);
  const day = l3 - Math.floor((2447 * j) / 80);
  const l4 = Math.floor(j / 11);
  const month = j + 2 - 12 * l4;
  const year = 100 * (n - 49) + i + l4;
  return { year, month, day };
}

export function ethiopianToJdn(ecYear: number, ecMonth: number, ecDay: number): number {
  return (
    JD_EPOCH_OFFSET_AMETE_MIHRET +
    365 * ecYear +
    Math.floor(ecYear / 4) +
    30 * (ecMonth - 1) +
    ecDay -
    1
  );
}

export function jdnToEthiopian(jdn: number): EthiopianDateParts {
  const r = (((jdn - JD_EPOCH_OFFSET_AMETE_MIHRET) % 1461) + 1461) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const year =
    4 * Math.floor((jdn - JD_EPOCH_OFFSET_AMETE_MIHRET) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;
  const meta = ETHIOPIAN_MONTHS_META[Math.min(12, Math.max(0, month - 1))];
  // JDN 0 = Monday; (jdn + 1) % 7 gives 0 = Sunday .. 6 = Saturday
  const weekdayIndex = ((jdn + 1) % 7 + 7) % 7;

  return {
    year,
    month,
    day,
    monthName: meta.name,
    monthAmharic: meta.amharic,
    monthShort: meta.short,
    weekdayIndex,
  };
}

export function isoToEthiopian(isoDate: string): EthiopianDateParts | null {
  const match = ISO_DATE_RE.exec(isoDate);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const jdn = gregorianToJdn(y, m, d);
  return jdnToEthiopian(jdn);
}

export function ethiopianToIso(ecYear: number, ecMonth: number, ecDay: number): string {
  const maxDay = daysInEthiopianMonth(ecYear, ecMonth);
  const clampedDay = Math.min(maxDay, Math.max(1, ecDay));
  const jdn = ethiopianToJdn(ecYear, ecMonth, clampedDay);
  const g = jdnToGregorian(jdn);
  return `${String(g.year).padStart(4, '0')}-${String(g.month).padStart(2, '0')}-${String(g.day).padStart(2, '0')}`;
}

export function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function formatEthiopianDate(
  isoDate: string,
  options?: { short?: boolean; includeAmharic?: boolean }
): string {
  const parts = isoToEthiopian(isoDate);
  if (!parts) return isoDate;
  if (options?.short) {
    return `${parts.monthShort} ${parts.day}, ${parts.year}`;
  }
  if (options?.includeAmharic) {
    return `${parts.monthName} (${parts.monthAmharic}) ${parts.day}, ${parts.year} E.C.`;
  }
  return `${parts.monthName} ${parts.day}, ${parts.year} E.C.`;
}

export function formatGregorianDate(isoDate: string): string {
  const match = ISO_DATE_RE.exec(isoDate);
  if (!match) return isoDate;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDateByMode(isoDate: string, mode: CalendarMode): string {
  if (!isoDate) return '—';
  return mode === 'EC' ? formatEthiopianDate(isoDate) : formatGregorianDate(isoDate);
}

export function getFirstWeekdayOfEthiopianMonth(ecYear: number, ecMonth: number): number {
  const jdn = ethiopianToJdn(ecYear, ecMonth, 1);
  return ((jdn + 1) % 7 + 7) % 7;
}

/**
 * Counts whole months inclusively between two ISO dates in the active calendar.
 * In E.C. each standard month is 30 days (so Meskerem 1 -> Tir 30 = 150 days = 5 months).
 */
export function countCalendarMonthsBetween(
  startIso: string,
  endIso: string,
  mode: CalendarMode
): number {
  const sMatch = ISO_DATE_RE.exec(startIso);
  const eMatch = ISO_DATE_RE.exec(endIso);
  if (!sMatch || !eMatch) return 0;

  const sJdn = gregorianToJdn(Number(sMatch[1]), Number(sMatch[2]), Number(sMatch[3]));
  const eJdn = gregorianToJdn(Number(eMatch[1]), Number(eMatch[2]), Number(eMatch[3]));
  if (eJdn <= sJdn) return 0;

  if (mode === 'EC') {
    const inclusiveDays = eJdn - sJdn + 1;
    return Math.min(12, Math.max(1, Math.round(inclusiveDays / 30)));
  }

  const sy = Number(sMatch[1]);
  const sm = Number(sMatch[2]);
  const sd = Number(sMatch[3]);
  const ey = Number(eMatch[1]);
  const em = Number(eMatch[2]);
  const ed = Number(eMatch[3]);
  const raw = (ey - sy) * 12 + (em - sm) + (ed - sd >= 14 ? 1 : 0);
  return Math.min(12, Math.max(1, raw));
}

/**
 * Computes an inclusive semester end date ISO string from a start date and month count.
 * In E.C. adds (months * 30 - 1) days so 5 months from Meskerem 1 lands on Tir 30.
 */
export function computeEndDateForMonths(
  startIso: string,
  monthsCount: number,
  mode: CalendarMode
): string {
  const sMatch = ISO_DATE_RE.exec(startIso);
  if (!sMatch || !Number.isFinite(monthsCount) || monthsCount < 1) return '';
  const months = Math.min(12, Math.max(1, Math.round(monthsCount)));

  if (mode === 'EC') {
    const sJdn = gregorianToJdn(Number(sMatch[1]), Number(sMatch[2]), Number(sMatch[3]));
    const eJdn = sJdn + months * 30 - 1;
    const g = jdnToGregorian(eJdn);
    return `${String(g.year).padStart(4, '0')}-${String(g.month).padStart(2, '0')}-${String(g.day).padStart(2, '0')}`;
  }

  const sy = Number(sMatch[1]);
  const sm = Number(sMatch[2]) - 1;
  const sd = Number(sMatch[3]);
  const totalMonths = sy * 12 + sm + months;
  const ty = Math.floor(totalMonths / 12);
  const tm = totalMonths % 12;
  const lastDay = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
  const clampedDay = Math.min(sd, lastDay);
  const endUtc = Date.UTC(ty, tm, clampedDay) - 86400000;
  const endDt = new Date(endUtc);
  return `${endDt.getUTCFullYear()}-${String(endDt.getUTCMonth() + 1).padStart(2, '0')}-${String(endDt.getUTCDate()).padStart(2, '0')}`;
}

export interface AcademicYearOption {
  ecYear: number;
  gcStartYear: number;
  gcEndYear: number;
  /** Canonical label stored in DB, fitting within 32 chars */
  value: string;
  ecLabel: string;
  gcLabel: string;
  /** Dual-calendar label ordered by the active calendar mode */
  label: string;
  defaultYearStartDate: string;
  defaultYearEndDate: string;
  defaultSem1StartDate: string;
  defaultSem1EndDate: string;
  defaultSem2StartDate: string;
  defaultSem2EndDate: string;
}

export function buildAcademicYearOption(
  ecYear: number,
  mode: CalendarMode
): AcademicYearOption {
  const newYearIso = ethiopianToIso(ecYear, 1, 1);
  const yearEndEthIso = ethiopianToIso(ecYear, 13, 1);
  const gcStartYear = Number(newYearIso.slice(0, 4));
  const gcEndYear = Number(yearEndEthIso.slice(0, 4));
  const gcShortEnd = String(gcEndYear).slice(-2);
  const ecLabel = `${ecYear} E.C.`;
  const gcLabel = `${gcStartYear}/${gcShortEnd} G.C.`;
  const value = `${ecLabel} (${gcLabel})`;
  const label =
    mode === 'EC' ? `${ecLabel} (${gcLabel})` : `${gcLabel} (${ecLabel})`;

  return {
    ecYear,
    gcStartYear,
    gcEndYear,
    value,
    ecLabel,
    gcLabel,
    label,
    defaultYearStartDate: ethiopianToIso(ecYear, 1, 4),
    defaultYearEndDate: ethiopianToIso(ecYear, 10, 23),
    defaultSem1StartDate: ethiopianToIso(ecYear, 1, 4),
    defaultSem1EndDate: ethiopianToIso(ecYear, 5, 22),
    defaultSem2StartDate: ethiopianToIso(ecYear, 6, 1),
    defaultSem2EndDate: ethiopianToIso(ecYear, 10, 18),
  };
}

export function buildAcademicYearOptions(
  mode: CalendarMode,
  options?: { pastYears?: number; futureYears?: number; anchorEcYear?: number }
): AcademicYearOption[] {
  const todayEc = isoToEthiopian(getTodayIso());
  const baseEcYear = options?.anchorEcYear ?? todayEc?.year ?? 2019;
  const past = options?.pastYears ?? 2;
  const future = options?.futureYears ?? 5;
  const list: AcademicYearOption[] = [];
  for (let y = baseEcYear - past; y <= baseEcYear + future; y += 1) {
    list.push(buildAcademicYearOption(y, mode));
  }
  return list;
}

/**
 * Formats an existing stored academic year label (e.g. "2019 E.C." or
 * "2019 E.C. (2026/27 G.C.)") using both calendars ordered by active mode.
 */
export function formatAcademicYearByMode(raw: string, mode: CalendarMode): string {
  const ecMatch = /\b(20\d{2})\s*E\.?C\.?/i.exec(raw);
  if (ecMatch) {
    return buildAcademicYearOption(Number(ecMatch[1]), mode).label;
  }
  const gcMatch = /\b(20\d{2})(?:\s*[/–-]\s*(\d{2,4}))?\s*G\.?C\.?/i.exec(raw);
  if (gcMatch) {
    const startYear = Number(gcMatch[1]);
    return buildAcademicYearOption(startYear - 7, mode).label;
  }
  return raw;
}

