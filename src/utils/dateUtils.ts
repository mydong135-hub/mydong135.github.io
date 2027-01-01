export const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];
export const WEEKDAYS_FULL_KO = [
  '일요일',
  '월요일',
  '화요일',
  '수요일',
  '목요일',
  '금요일',
  '토요일',
];

export function formatDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function getTodayKey(): string {
  const now = new Date();
  return formatDateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

export function getNowTimeString(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function addDays(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return formatDateKey(d.getFullYear(), d.getMonth(), d.getDate());
}

export function getWeekStartKey(dateKey: string, weekStartsOn: 0 | 1 = 0): string {
  const d = parseDateKey(dateKey);
  const day = d.getDay();
  const diff = (day - weekStartsOn + 7) % 7;
  d.setDate(d.getDate() - diff);
  return formatDateKey(d.getFullYear(), d.getMonth(), d.getDate());
}

export interface MonthCell {
  dateKey: string;
  year: number;
  month: number; // 0-indexed
  day: number;
  isOutside: boolean;
  dayOfWeek: number;
}

export function buildMonthCells(
  year: number,
  monthIndex: number,
  weekStartsOn: 0 | 1 = 0
): MonthCell[] {
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const leading = (firstDay - weekStartsOn + 7) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalSlots = leading + daysInMonth;
  const cellCount = totalSlots > 35 ? 42 : 35;

  const cells: MonthCell[] = [];
  const startDate = new Date(year, monthIndex, 1 - leading);

  for (let i = 0; i < cellCount; i++) {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
    cells.push({
      dateKey: formatDateKey(d.getFullYear(), d.getMonth(), d.getDate()),
      year: d.getFullYear(),
      month: d.getMonth(),
      day: d.getDate(),
      isOutside: d.getMonth() !== monthIndex,
      dayOfWeek: d.getDay(),
    });
  }
  return cells;
}

export function formatKoreanDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS_KO[d.getDay()]})`;
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
