import { EthiopianHoliday } from '../types/school';
import {
  ETHIOPIAN_MONTHS_META,
  formatEthiopianDate,
} from '../lib/ethiopianCalendar';

export const ETHIOPIAN_MONTHS = ETHIOPIAN_MONTHS_META.map((m) => m.name);

export const SCHOOL_TODAY_ISO = '2026-12-18';

export function toEthiopianDateLabel(isoDate: string): string {
  return formatEthiopianDate(isoDate);
}

export function formatGregorianShort(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatRelativeDays(
  targetIso: string,
  referenceIso: string = SCHOOL_TODAY_ISO
): string {
  const tMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(targetIso);
  const rMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(referenceIso);
  if (!tMatch || !rMatch) return targetIso;

  const tUtc = Date.UTC(Number(tMatch[1]), Number(tMatch[2]) - 1, Number(tMatch[3]));
  const rUtc = Date.UTC(Number(rMatch[1]), Number(rMatch[2]) - 1, Number(rMatch[3]));
  const diff = Math.round((tUtc - rUtc) / 86400000);

  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff > 1) return `In ${diff} days`;
  if (diff === -1) return 'Yesterday';
  return `${Math.abs(diff)} days ago`;
}

export const ETHIOPIAN_HOLIDAYS_2019_EC: EthiopianHoliday[] = [
  {
    id: 'hol-enkutatash-2019',
    name: 'Enkutatash (Ethiopian New Year)',
    localName: 'እንቁጣጣሽ',
    date: '2026-09-11',
    ethiopianDate: 'Meskerem 1, 2019 E.C.',
    category: 'National',
    tradition: 'National',
    schoolClosed: true,
    enabled: true,
    description: 'First day of the Ethiopian year 2019 E.C. Classes closed nationwide.',
  },
  {
    id: 'hol-meskel-2019',
    name: 'Meskel (Finding of the True Cross)',
    localName: 'መስቀል',
    date: '2026-09-27',
    ethiopianDate: 'Meskerem 17, 2019 E.C.',
    category: 'Religious',
    tradition: 'Orthodox Christian',
    schoolClosed: true,
    enabled: true,
    description: 'Annual celebration with Demera bonfires across Addis Ababa and Ethiopia.',
  },
  {
    id: 'hol-genna-2019',
    name: 'Genna (Ethiopian Christmas)',
    localName: 'ገና (ልደት)',
    date: '2027-01-07',
    ethiopianDate: 'Tahsas 29, 2019 E.C.',
    category: 'Religious',
    tradition: 'Orthodox Christian',
    schoolClosed: true,
    enabled: true,
    description: 'Ethiopian Christmas observance. Don Bosco campus closed for all grades.',
  },
  {
    id: 'hol-timket-2019',
    name: 'Timket (Ethiopian Epiphany)',
    localName: 'ጥምቀት',
    date: '2027-01-19',
    ethiopianDate: 'Tir 11, 2019 E.C.',
    category: 'Religious',
    tradition: 'Orthodox Christian',
    schoolClosed: true,
    enabled: true,
    description: 'Epiphany celebration across Ethiopia. No High School or Preparatory classes.',
  },
  {
    id: 'hol-adwa-2019',
    name: 'Adwa Victory Day',
    localName: 'የአድዋ ድል በዓል',
    date: '2027-03-02',
    ethiopianDate: 'Yekatit 23, 2019 E.C.',
    category: 'National',
    tradition: 'National',
    schoolClosed: true,
    enabled: true,
    description: 'National commemoration of the 1896 Victory of Adwa.',
  },
  {
    id: 'hol-eid-fitr-2019',
    name: 'Eid al-Fitr (End of Ramadan)',
    localName: 'ኢድ አል-ፈጥር',
    date: '2027-03-10',
    ethiopianDate: 'Megabit 1, 2019 E.C.',
    category: 'Religious',
    tradition: 'Islamic',
    isLunarEstimated: true,
    schoolClosed: true,
    enabled: true,
    description: 'Marks the end of Ramadan (date adjusts according to official moon sighting).',
  },
  {
    id: 'hol-siklet-2019',
    name: 'Siklet (Ethiopian Good Friday)',
    localName: 'ስቅለት',
    date: '2027-04-30',
    ethiopianDate: 'Miyazya 22, 2019 E.C.',
    category: 'Religious',
    tradition: 'Orthodox Christian',
    schoolClosed: true,
    enabled: true,
    description: 'Good Friday observance ahead of Fasika.',
  },
  {
    id: 'hol-labour-2019',
    name: 'International Labour Day',
    localName: 'የሠራተኞች ቀን',
    date: '2027-05-01',
    ethiopianDate: 'Miyazya 23, 2019 E.C.',
    category: 'National',
    tradition: 'National',
    schoolClosed: true,
    enabled: true,
    description: 'Public holiday recognizing workers across Ethiopia.',
  },
  {
    id: 'hol-fasika-2019',
    name: 'Fasika (Ethiopian Easter)',
    localName: 'ፋሲካ (ትንሣኤ)',
    date: '2027-05-02',
    ethiopianDate: 'Miyazya 24, 2019 E.C.',
    category: 'Religious',
    tradition: 'Orthodox Christian',
    schoolClosed: true,
    enabled: true,
    description: 'Ethiopian Easter Sunday celebration following the Great Lent fast.',
  },
  {
    id: 'hol-patriots-2019',
    name: "Patriots' Victory Day",
    localName: 'የአርበኞች ቀን',
    date: '2027-05-05',
    ethiopianDate: 'Miyazya 27, 2019 E.C.',
    category: 'National',
    tradition: 'National',
    schoolClosed: true,
    enabled: true,
    description: 'Honors Ethiopian patriots and the 1941 liberation.',
  },
  {
    id: 'hol-eid-adha-2019',
    name: 'Eid al-Adha (Arafa)',
    localName: 'ኢድ አል-አድሐ (አረፋ)',
    date: '2027-05-17',
    ethiopianDate: 'Ginbot 9, 2019 E.C.',
    category: 'Religious',
    tradition: 'Islamic',
    isLunarEstimated: true,
    schoolClosed: true,
    enabled: true,
    description: 'Feast of the Sacrifice (date subject to official lunar confirmation).',
  },
  {
    id: 'hol-ginbot20-2019',
    name: 'Downfall of the Derg (Ginbot 20)',
    localName: 'ግንቦት 20',
    date: '2027-05-28',
    ethiopianDate: 'Ginbot 20, 2019 E.C.',
    category: 'National',
    tradition: 'National',
    schoolClosed: true,
    enabled: true,
    description: 'National public holiday observed across all schools.',
  },
  {
    id: 'hol-mawlid-2019',
    name: "Mawlid (Prophet's Birthday)",
    localName: 'መውሊድ',
    date: '2027-08-15',
    ethiopianDate: 'Nehase 9, 2019 E.C.',
    category: 'Religious',
    tradition: 'Islamic',
    isLunarEstimated: true,
    schoolClosed: true,
    enabled: true,
    description: 'Observance of the birthday of Prophet Muhammad (lunar-estimated date).',
  },
];

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function addOneDayIso(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const next = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1)
  );
  return next.toISOString().slice(0, 10);
}

export function generateHolidaysIcs(holidays: EthiopianHoliday[]): string {
  const active = holidays.filter((h) => h.enabled);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Don Bosco High School & Preparatory//Ethiopian Holidays Sync//EN',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:Don Bosco Ethiopian Holidays (2019 E.C.)',
    'X-WR-TIMEZONE:Africa/Addis_Ababa',
  ];

  for (const h of active) {
    const dtStart = h.date.replace(/-/g, '');
    const dtEnd = addOneDayIso(h.date).replace(/-/g, '');
    const summary = `${h.name} (${h.ethiopianDate})`;
    const description = `${h.category} Holiday (${h.tradition}) — ${h.description}`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:${h.id}@donbosco.edu.et`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      `CATEGORIES:${escapeIcsText(h.category)}`,
      'TRANSP:OPAQUE',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadHolidaysIcs(holidays: EthiopianHoliday[]): void {
  const ics = generateHolidaysIcs(holidays);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'don-bosco-ethiopian-holidays-2019ec.ics';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
