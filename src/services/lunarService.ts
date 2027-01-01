import KoreanLunarCalendar from 'korean-lunar-calendar';
import { CalendarEvent } from '../types';

export interface LunarInfo {
  year: number;
  month: number;
  day: number;
  isLeap: boolean;
  ganjiYear: string; // e.g. '병오년'
}

export function getLunarInfo(dateKey: string): LunarInfo {
  const [y, m, d] = dateKey.split('-').map(Number);
  const cal = new KoreanLunarCalendar();
  cal.setSolarDate(y, m, d);
  const lunar = cal.getLunarCalendar();
  const gapja = cal.getKoreanGapja();
  return {
    year: lunar.year,
    month: lunar.month,
    day: lunar.day,
    isLeap: Boolean(lunar.intercalation),
    ganjiYear: gapja.year,
  };
}

export function lunarToSolarDateKey(
  lunarYear: number,
  lunarMonth: number,
  lunarDay: number,
  isLeapMonth: boolean
): string | null {
  const cal = new KoreanLunarCalendar();
  const ok = cal.setLunarDate(lunarYear, lunarMonth, lunarDay, isLeapMonth);
  if (!ok) {
    // 윤달이 없는 해에 윤달 기념일이 설정된 경우 평달로 fallback
    if (isLeapMonth && cal.setLunarDate(lunarYear, lunarMonth, lunarDay, false)) {
      const solar = cal.getSolarCalendar();
      return formatYMD(solar.year, solar.month, solar.day);
    }
    return null;
  }
  const solar = cal.getSolarCalendar();
  return formatYMD(solar.year, solar.month, solar.day);
}

function formatYMD(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export interface ResolvedEvent extends CalendarEvent {
  /** 실제 달력에 표시되는 양력 날짜 YYYY-MM-DD */
  resolvedDate: string;
  /** 반복 기념일인 경우 원본과 구분되는 인스턴스 키 */
  instanceKey: string;
}

/**
 * 특정 양력 연도 범위(또는 단일 연도)에 대해 일반 일정 + 매년 반복 양력/음력 기념일을 해석한다.
 */
export function resolveEventsForYears(
  events: CalendarEvent[],
  years: number[]
): ResolvedEvent[] {
  const resolved: ResolvedEvent[] = [];
  const uniqueYears = Array.from(new Set(years));

  for (const ev of events) {
    if (!ev.repeatYearly) {
      resolved.push({
        ...ev,
        resolvedDate: ev.date,
        instanceKey: `${ev.id}_${ev.date}`,
      });
      continue;
    }

    // 매년 반복 일정/기념일
    if (ev.calendarType === 'lunar' && ev.lunarMonth && ev.lunarDay) {
      // 음력 연도는 양력 연도와 1년 차이 날 수 있으므로 targetYear - 1, targetYear 모두 확인
      const seenDates = new Set<string>();
      for (const solarYear of uniqueYears) {
        for (const candidateLunarYear of [solarYear - 1, solarYear]) {
          const solarKey = lunarToSolarDateKey(
            candidateLunarYear,
            ev.lunarMonth,
            ev.lunarDay,
            Boolean(ev.isLeapMonth)
          );
          if (solarKey && solarKey.startsWith(`${solarYear}-`) && !seenDates.has(solarKey)) {
            seenDates.add(solarKey);
            resolved.push({
              ...ev,
              resolvedDate: solarKey,
              instanceKey: `${ev.id}_${solarKey}`,
            });
          }
        }
      }
    } else {
      const [, mStr, dStr] = ev.date.split('-');
      for (const year of uniqueYears) {
        const targetKey = `${year}-${mStr}-${dStr}`;
        resolved.push({
          ...ev,
          resolvedDate: targetKey,
          instanceKey: `${ev.id}_${targetKey}`,
        });
      }
    }
  }

  return resolved;
}
